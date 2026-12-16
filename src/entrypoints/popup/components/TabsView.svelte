<script lang="ts">
  import type { TTabFilter } from "@/lib/helpers/filter.helper";
  import type { TLimits } from "@/lib/types/settings.type";

  import type { TSnapshot, TSortMode, TTabView } from "@/lib/types/view.type";

  import { tryCatch } from "@eoussama/core";
  import BellIcon from "@lucide/svelte/icons/bell";
  import CheckIcon from "@lucide/svelte/icons/check";
  import HourglassIcon from "@lucide/svelte/icons/hourglass";
  import LockIcon from "@lucide/svelte/icons/lock";
  import LockOpenIcon from "@lucide/svelte/icons/lock-open";
  import MoonIcon from "@lucide/svelte/icons/moon";
  import XIcon from "@lucide/svelte/icons/x";
  import { onMount, tick } from "svelte";
  import { slide } from "svelte/transition";

  import { Button } from "@/lib/components/ui/button";
  import * as DropdownMenu from "@/lib/components/ui/dropdown-menu";
  import * as Select from "@/lib/components/ui/select";
  import { LIMIT_CHOICES, REMINDER_CHOICES } from "@/lib/constants/settings.constant";
  import { DAY, MINUTE } from "@/lib/constants/time.constant";
  import { STORAGE_KEYS } from "@/lib/constants/tracking.constant";
  import { SORT_MODES, TAB_FILTERS } from "@/lib/constants/ui.constant";
  import { countTabFilters, filterTabs, findDuplicates, getExtraCopies, isClosable } from "@/lib/helpers/filter.helper";
  import { isSearchShortcut } from "@/lib/helpers/keyboard.helper";
  import { readPreference, writePreference } from "@/lib/helpers/preference.helper";
  import { matchesTerms, searchTabs, toTerms } from "@/lib/helpers/search.helper";
  import { getTitle } from "@/lib/helpers/url.helper";
  import { findClosedTab, restoreSession } from "@/lib/services/sessions.service";
  import { readLimits, writeLimit } from "@/lib/services/settings.service";
  import { cancelReminder, closeTab, closeTabs, keepTab, reopenTabs, setReminder, sleepTab, switchToTab, watchStorage } from "@/lib/services/snapshot.service";
  import { fmt, i18n, settings } from "@/lib/state/settings.svelte";

  import { toast } from "../toast.svelte";
  import FilterChips from "./FilterChips.svelte";
  import SearchBox from "./SearchBox.svelte";
  import SpanDialog from "./SpanDialog.svelte";
  import TabCard from "./TabCard.svelte";
  import TabRow from "./TabRow.svelte";



  type TProps = {
    snapshot: TSnapshot;
    now: number;
    onrefresh: () => void;
  };

  const { snapshot, now, onrefresh }: TProps = $props();

  let limits = $state.raw<TLimits>({});
  // The custom span being asked for: a reminder for a tab, or a daily limit for a site.
  let custom = $state<{ kind: "reminder"; tab: TTabView } | { kind: "limit"; host: string } | null>(null);
  let customOpen = $state(false);

  let query = $state("");
  let sort = $state<TSortMode>(readPreference("sort", SORT_MODES, SORT_MODES[0]));
  let filter = $state<TTabFilter>("all");
  let selected = $state(0);
  // Tab shown in the card while hovering or moving through the list, the current tab otherwise.
  let previewId = $state<number | null>(null);
  // Tab whose menu is open, which keeps its buttons out while the pointer is in the menu.
  let menuId = $state<number | null>(null);
  // True while the list is scrolled: the card shrinks to one line and the hints step aside, so the list gets the room.
  let compact = $state(false);
  let closed = $state<ReadonlySet<number>>(new Set());
  let confirming = $state(false);
  let confirmTimer: ReturnType<typeof setTimeout> | undefined;
  let input = $state<HTMLInputElement | null>(null);
  let list = $state<HTMLUListElement>();

  const t = $derived(i18n.t);
  const tabs = $derived(snapshot.tabs.filter(tab => !closed.has(tab.id)));

  // Filters follow the clock by the minute, so the ticking clock does not recount them every second.
  const minute = $derived(Math.floor(now / MINUTE) * MINUTE);
  const context = $derived({
    now: minute,
    forgottenAfter: settings.current.forgottenAfter,
    ignoreHash: settings.current.ignoreHash,
    currentTabId: snapshot.currentTabId,
  });

  const counts = $derived(countTabFilters(tabs, context));
  const filtered = $derived(filterTabs(tabs, filter, context));
  // Duplicates stay grouped by page; every other filter follows the chosen order.
  const results = $derived(filter === "duplicates" ? filtered.filter(tab => matchesTerms(tab, toTerms(query))) : searchTabs(filtered, query, sort));
  const byAge = $derived(searchTabs(tabs, "", "oldest"));
  const shown = $derived(tabs.find(tab => tab.id === previewId) ?? tabs.find(tab => tab.id === snapshot.currentTabId));
  const rank = $derived(shown ? byAge.findIndex(tab => tab.id === shown.id) + 1 : 0);
  const sortLabels = $derived<Record<TSortMode, string>>({ recent: t.sortRecent, oldest: t.sortOldest, newest: t.sortNewest, visits: t.sortVisits });

  const filterItems = $derived(TAB_FILTERS.map(value => ({ value, count: counts[value], label: filterLabel(value) })));

  // What the bulk action of the filter closes, when it has one.
  const bulk = $derived.by(() => {
    if (filter === "forgotten") {
      const closable = filtered.filter(tab => isClosable(tab, snapshot.currentTabId));

      return { tabs: closable, label: t.closeForgotten(closable.length), hint: closable.length < filtered.length ? t.bulkKeepsSome : t.bulkUndoHint };
    }

    if (filter === "duplicates") {
      const copies = getExtraCopies(findDuplicates(tabs, context.ignoreHash), snapshot.currentTabId);

      return { tabs: copies, label: t.closeCopies(copies.length), hint: t.bulkCopiesHint };
    }

    return null;
  });

  function filterLabel(value: TTabFilter): string {
    const labels: Record<TTabFilter, string> = {
      all: t.filterAll,
      forgotten: t.filterForgotten(Math.round(settings.current.forgottenAfter / DAY)),
      duplicates: t.filterDuplicates,
      kept: t.filterKept,
      pinned: t.filterPinned,
      audible: t.filterAudible,
      sleeping: t.filterSleeping,
      reminders: t.filterReminders,
    };

    return labels[value];
  }

  function preview(index: number): void {
    selected = index;
    previewId = results[index]?.id ?? null;
  }

  async function reveal(index: number): Promise<void> {
    preview(Math.max(0, Math.min(index, results.length - 1)));
    await tick();
    list?.querySelector(`[data-index="${selected}"]`)?.scrollIntoView({ block: "nearest" });
  }

  async function open(tab: TTabView): Promise<void> {
    const [error] = await tryCatch(switchToTab(tab));

    if (error) {
      console.error("[TabTime] switching tabs failed:", error);

      return;
    }

    window.close();
  }

  function hide(ids: ReadonlyArray<number>): void {
    closed = new Set([...closed, ...ids]);
    // Closing the last rows would leave the selection past the end of the list.
    selected = Math.max(0, Math.min(selected, results.length - 1));
  }

  function unhide(ids: ReadonlyArray<number>): void {
    closed = new Set([...closed].filter(id => !ids.includes(id)));
  }

  async function close(tab: TTabView): Promise<void> {
    if (tab.kept) {
      toast.show(t.keptNoClose);

      return;
    }

    hide([tab.id]);
    const [error] = await tryCatch(closeTab(tab.id));

    if (error) {
      console.error("[TabTime] closing the tab failed:", error);
      unhide([tab.id]);

      return;
    }

    toast.show(t.closedNamed(getTitle(tab.title, tab.url, t.newTab)), { label: t.undo, run: () => void undo(tab) });
  }

  // Reopening activates the tab, which closes the popup; the background hands the tab its age back first.
  async function undo(tab: TTabView): Promise<void> {
    const [, sessionId] = await tryCatch(findClosedTab(tab.url));
    const restored = sessionId ? await restoreSession(sessionId) : false;

    if (!restored) {
      toast.show(t.undoFailed);
    }
  }

  async function keep(tab: TTabView): Promise<void> {
    if (!(await keepTab(tab.id, !tab.kept))) {
      toast.show(t.keepFailed);
    }
  }

  async function sleep(tab: TTabView): Promise<void> {
    const [error] = await tryCatch(sleepTab(tab.id));

    if (error) {
      console.error("[TabTime] putting the tab to sleep failed:", error);
      toast.show(t.sleepFailed);
    }
  }

  function onmenu(tab: TTabView, open: boolean): void {
    // A menu closing because another row's opened must not close that one.
    if (open) {
      menuId = tab.id;
    }
    else if (menuId === tab.id) {
      menuId = null;
    }
  }

  // Right-click opens the menu of the row under the pointer, also while a menu is open. An open menu
  // turns off pointer events on the page, so the event lands on the page itself and the row is found by position.
  function oncontextmenu(event: MouseEvent): void {
    const target = event.target as Element;

    if (target.closest("[data-slot^='dropdown-menu']")) {
      return;
    }

    const rows = [...(list?.querySelectorAll<HTMLElement>("li[data-index]") ?? [])];
    const row = target.closest<HTMLElement>("li[data-index]") ?? rows.find((item) => {
      const box = item.getBoundingClientRect();

      return event.clientX >= box.left && event.clientX < box.right && event.clientY >= box.top && event.clientY < box.bottom;
    });
    const index = Number(row?.dataset.index ?? -1);
    const tab = results[index];

    if (tab) {
      preview(index);
      menuId = tab.id;
    }
  }

  async function remindIn(tab: TTabView, delay: number): Promise<void> {
    // A reminder shows as a notification, so it would never show with them off.
    if (!settings.current.notifications) {
      toast.show(t.reminderNeedsNotifications);

      return;
    }

    await setReminder(tab.id, delay);
    toast.show(t.reminderSet(fmt.span(delay)));
    onrefresh();
  }

  async function cancelRemind(tab: TTabView): Promise<void> {
    await cancelReminder(tab.id);
    onrefresh();
  }

  async function limitTo(host: string, limit: number | null): Promise<void> {
    await writeLimit(host, limit);

    if (limit !== null) {
      toast.show(t.limitSaved(host, fmt.span(limit)));
    }
  }

  function askCustom(next: NonNullable<typeof custom>): void {
    custom = next;
    customOpen = true;
  }

  function onCustom(ms: number): void {
    if (custom?.kind === "reminder") {
      void remindIn(custom.tab, ms);
    }
    else if (custom?.kind === "limit") {
      void limitTo(custom.host, ms);
    }
  }

  async function closeMany(): Promise<void> {
    if (!bulk || bulk.tabs.length === 0) {
      return;
    }

    if (!confirming) {
      confirming = true;
      clearTimeout(confirmTimer);
      confirmTimer = setTimeout(() => (confirming = false), 4000);

      return;
    }

    clearTimeout(confirmTimer);
    confirming = false;

    const targets = bulk.tabs;
    const ids = targets.map(tab => tab.id);

    hide(ids);
    const [error] = await tryCatch(closeTabs(targets));

    if (error) {
      console.error("[TabTime] closing tabs failed:", error);
      unhide(ids);

      return;
    }

    toast.show(t.closedCount(targets.length), {
      label: t.undo,
      run: () => void reopenTabs(targets).then(reopened => !reopened && toast.show(t.reopenFailed)),
    });
  }

  function onsearch(): void {
    selected = 0;
    previewId = null;
    compact = false;
    list?.scrollTo({ top: 0 });
  }

  // About how much taller the list gets when the card shrinks and the hints step aside, in pixels.
  const COLLAPSE_GAIN = 180;

  // The list only collapses the card when it would still scroll afterwards; a list that barely overflows
  // would otherwise grow, fit, scroll back to the top and bring the card back, over and over.
  function onlistscroll(): void {
    if (!list) {
      return;
    }

    if (!compact && list.scrollTop > 8 && list.scrollHeight - list.clientHeight > COLLAPSE_GAIN) {
      compact = true;
    }
    else if (compact && list.scrollTop === 0) {
      compact = false;
    }
  }

  function onsort(next: string): void {
    writePreference("sort", next);
    onsearch();
    input?.focus();
  }

  function onfilter(next: TTabFilter): void {
    filter = next;
    confirming = false;
    onsearch();
    input?.focus();
  }

  function onkeydown(event: KeyboardEvent): void {
    const target = results[selected];

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        void reveal(selected + 1);
        break;

      case "ArrowUp":
        event.preventDefault();
        void reveal(selected - 1);
        break;

      case "PageDown":
        event.preventDefault();
        void reveal(selected + 8);
        break;

      case "PageUp":
        event.preventDefault();
        void reveal(selected - 8);
        break;

      case "Enter":
        if (target) {
          event.preventDefault();
          void open(target);
        }
        break;

      case "Delete":
        if (target && event.shiftKey) {
          event.preventDefault();
          void close(target);
        }
        break;

      case "Escape":
        if (query) {
          event.preventDefault();
          query = "";
          onsearch();
        }
        break;
    }
  }

  function onwindowkeydown(event: KeyboardEvent): void {
    if (isSearchShortcut(event) && document.activeElement !== input) {
      event.preventDefault();
      input?.focus();
    }
  }

  onMount(() => {
    input?.focus();

    const loadLimits = async (): Promise<void> => {
      const [, next] = await tryCatch(readLimits());

      limits = next ?? {};
    };

    void loadLimits();

    const stop = watchStorage((keys) => {
      if (keys.includes(STORAGE_KEYS.limits)) {
        void loadLimits();
      }
    });

    return () => {
      clearTimeout(confirmTimer);
      stop();
    };
  });
</script>

<svelte:window onkeydown={onwindowkeydown} {oncontextmenu} />

{#snippet menu(tab: TTabView)}
  <DropdownMenu.Item onSelect={() => keep(tab)}>
    {#if tab.kept}<LockOpenIcon />{t.unkeepTab}{:else}<LockIcon />{t.keepTab}{/if}
  </DropdownMenu.Item>
  <DropdownMenu.Sub>
    <DropdownMenu.SubTrigger><BellIcon />{t.remindMe}</DropdownMenu.SubTrigger>
    <DropdownMenu.SubContent class="min-w-36" collisionPadding={8}>
      {#each REMINDER_CHOICES as delay (delay)}
        <DropdownMenu.Item onSelect={() => remindIn(tab, delay)}>{fmt.span(delay)}</DropdownMenu.Item>
      {/each}
      <DropdownMenu.Item onSelect={() => askCustom({ kind: "reminder", tab })}>{t.custom}</DropdownMenu.Item>
      {#if tab.reminderAt !== null}
        <DropdownMenu.Separator />
        <DropdownMenu.Item onSelect={() => cancelRemind(tab)}>{t.reminderCancel}</DropdownMenu.Item>
      {/if}
    </DropdownMenu.SubContent>
  </DropdownMenu.Sub>
  {#if tab.host}
    {@const host = tab.host}
    {@const limit = limits[host]}
    <DropdownMenu.Sub>
      <DropdownMenu.SubTrigger><HourglassIcon /><span class="truncate">{t.dailyLimitFor(host)}</span></DropdownMenu.SubTrigger>
      <DropdownMenu.SubContent class="min-w-36" collisionPadding={8}>
        {#each LIMIT_CHOICES as choice (choice)}
          <DropdownMenu.Item onSelect={() => limitTo(host, choice)}>
            {fmt.span(choice)}
            {#if limit === choice}<CheckIcon class="ms-auto" />{/if}
          </DropdownMenu.Item>
        {/each}
        <DropdownMenu.Item onSelect={() => askCustom({ kind: "limit", host })}>
          {limit !== undefined && !(LIMIT_CHOICES as ReadonlyArray<number>).includes(limit) ? `${t.custom} ${fmt.span(limit)}` : t.custom}
          {#if limit !== undefined && !(LIMIT_CHOICES as ReadonlyArray<number>).includes(limit)}<CheckIcon class="ms-auto" />{/if}
        </DropdownMenu.Item>
        {#if limit !== undefined}
          <DropdownMenu.Separator />
          <DropdownMenu.Item onSelect={() => limitTo(host, null)}>{t.limitRemove}</DropdownMenu.Item>
        {/if}
      </DropdownMenu.SubContent>
    </DropdownMenu.Sub>
  {/if}
  {#if !tab.discarded && tab.id !== snapshot.currentTabId && !tab.kept}
    <DropdownMenu.Item onSelect={() => sleep(tab)}>
      <MoonIcon />{t.sleepTab}
    </DropdownMenu.Item>
  {/if}
  {#if !tab.kept}
    <DropdownMenu.Separator />
    <DropdownMenu.Item variant="destructive" onSelect={() => close(tab)}>
      <XIcon />{t.closeTab}
    </DropdownMenu.Item>
  {/if}
{/snippet}

{#if shown}
  <TabCard tab={shown} current={shown.id === snapshot.currentTabId} {rank} count={tabs.length} {now} limit={shown.host ? (limits[shown.host] ?? null) : null} {compact} />
{/if}

<div class="flex flex-none gap-2 px-4 pt-3 pb-2">
  <SearchBox bind:value={query} bind:ref={input} placeholder={t.searchPlaceholder(tabs.length)} label={t.searchLabel} oninput={onsearch} {onkeydown} />

  <Select.Root type="single" bind:value={sort} onValueChange={onsort}>
    <Select.Trigger class="w-36 data-[size=default]:h-9" aria-label={t.sortLabel}>
      <span class="truncate">{sortLabels[sort]}</span>
    </Select.Trigger>
    <Select.Content align="end">
      {#each SORT_MODES as mode (mode)}
        <Select.Item value={mode} label={sortLabels[mode]} />
      {/each}
    </Select.Content>
  </Select.Root>
</div>

<FilterChips value={filter} items={filterItems} label={t.filterLabel} onchange={onfilter} />

{#if bulk && bulk.tabs.length > 0}
  <div class="mx-4 mb-2 flex flex-none items-center justify-between gap-3 rounded-lg bg-muted px-3 py-1.5 text-xs text-muted-foreground">
    <span class="min-w-0">{bulk.hint}</span>
    <Button class="flex-none" variant={confirming ? "destructive" : "outline"} size="xs" onclick={closeMany}>
      {confirming ? t.bulkConfirm : bulk.label}
    </Button>
  </div>
{/if}

{#if results.length === 0}
  <p class="p-8 text-center text-muted-foreground">{query ? t.noMatch(query) : filter === "all" ? t.noTabs : t.noFiltered}</p>
{:else}
  <ul
    class="m-0 list-none scroll-pane pt-0 pb-2"
    bind:this={list}
    onscroll={onlistscroll}
    aria-label={t.openTabs}
    onpointerleave={() => (previewId = null)}
  >
    {#each results as tab, index (tab.id)}
      <TabRow
        {tab}
        {index}
        {now}
        selected={index === selected}
        active={tab.id === previewId || tab.id === menuId}
        current={tab.id === snapshot.currentTabId}
        onopen={open}
        onclose={close}
        onhover={preview}
        menuOpen={tab.id === menuId}
        {onmenu}
        {menu}
      />
    {/each}
  </ul>

  {#if !compact}
    <div class="flex-none" transition:slide={{ duration: 150 }}>
      <p class="flex flex-none flex-wrap items-center gap-x-3 gap-y-0.5 border-t px-4 py-2 text-[11px] text-muted-foreground">
        <span><span class="font-medium text-foreground">{t.hints.click}</span> {t.hints.switch}</span>
        <span><span class="font-medium text-foreground">{t.hints.middleClick}</span> {t.hints.close}</span>
        <span><span class="font-medium text-foreground">{t.hints.rightClick}</span> {t.hints.more}</span>
        <span><kbd class="me-0.5 rounded border bg-muted px-1 font-sans">/</kbd> {t.hints.search}</span>
        <span><kbd class="me-0.5 rounded border bg-muted px-1 font-sans">↑</kbd><kbd class="me-0.5 rounded border bg-muted px-1 font-sans">↓</kbd> {t.hints.move}</span>
      </p>
    </div>
  {/if}
{/if}

<SpanDialog
  bind:open={customOpen}
  title={custom?.kind === "limit" ? t.dailyLimitFor(custom.host) : t.remindMe}
  initial={custom?.kind === "limit" ? (limits[custom.host] ?? 30 * MINUTE) : 30 * MINUTE}
  onsave={onCustom}
/>
