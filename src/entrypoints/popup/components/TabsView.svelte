<script lang="ts">
  import type { TTabFilter } from "@/lib/helpers/filter.helper";
  import type { TSnapshot, TSortMode, TTabView } from "@/lib/types/view.type";

  import { tryCatch } from "@eoussama/core";
  import LockIcon from "@lucide/svelte/icons/lock";
  import LockOpenIcon from "@lucide/svelte/icons/lock-open";
  import MoonIcon from "@lucide/svelte/icons/moon";
  import XIcon from "@lucide/svelte/icons/x";
  import { onMount, tick } from "svelte";

  import { Button } from "@/lib/components/ui/button";
  import * as DropdownMenu from "@/lib/components/ui/dropdown-menu";
  import * as Select from "@/lib/components/ui/select";
  import { DAY, MINUTE } from "@/lib/constants/time.constant";
  import { SORT_MODES, TAB_FILTERS } from "@/lib/constants/ui.constant";
  import { countTabFilters, filterTabs, findDuplicates, getExtraCopies, isClosable } from "@/lib/helpers/filter.helper";
  import { isSearchShortcut } from "@/lib/helpers/keyboard.helper";
  import { readPreference, writePreference } from "@/lib/helpers/preference.helper";
  import { matchesTerms, searchTabs, toTerms } from "@/lib/helpers/search.helper";
  import { getTitle } from "@/lib/helpers/url.helper";
  import { findClosedTab, restoreSession } from "@/lib/services/sessions.service";
  import { closeTab, closeTabs, keepTab, reopenTabs, sleepTab, switchToTab } from "@/lib/services/snapshot.service";
  import { i18n, settings } from "@/lib/state/settings.svelte";

  import { toast } from "../toast.svelte";
  import FilterChips from "./FilterChips.svelte";
  import SearchBox from "./SearchBox.svelte";
  import TabCard from "./TabCard.svelte";
  import TabRow from "./TabRow.svelte";



  type TProps = {
    snapshot: TSnapshot;
    now: number;
  };

  const { snapshot, now }: TProps = $props();

  let query = $state("");
  let sort = $state<TSortMode>(readPreference("sort", SORT_MODES, SORT_MODES[0]));
  let filter = $state<TTabFilter>("all");
  let selected = $state(0);
  // Tab shown in the card while hovering or moving through the list, the current tab otherwise.
  let previewId = $state<number | null>(null);
  // Tab whose menu is open, which keeps its buttons out while the pointer is in the menu.
  let menuId = $state<number | null>(null);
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
    menuId = open ? tab.id : null;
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
    list?.scrollTo({ top: 0 });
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

    return () => clearTimeout(confirmTimer);
  });
</script>

<svelte:window onkeydown={onwindowkeydown} />

{#snippet menu(tab: TTabView)}
  <DropdownMenu.Item onSelect={() => keep(tab)}>
    {#if tab.kept}<LockOpenIcon />{t.unkeepTab}{:else}<LockIcon />{t.keepTab}{/if}
  </DropdownMenu.Item>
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
  <TabCard tab={shown} current={shown.id === snapshot.currentTabId} {rank} count={tabs.length} {now} />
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
        {onmenu}
        {menu}
      />
    {/each}
  </ul>

  <p class="flex flex-none flex-wrap items-center gap-x-3 gap-y-0.5 border-t px-4 py-2 text-[11px] text-muted-foreground">
    <span><span class="font-medium text-foreground">{t.hints.click}</span> {t.hints.switch}</span>
    <span><span class="font-medium text-foreground">{t.hints.middleClick}</span> {t.hints.close}</span>
    <span><kbd class="me-0.5 rounded border bg-muted px-1 font-sans">/</kbd> {t.hints.search}</span>
    <span><kbd class="me-0.5 rounded border bg-muted px-1 font-sans">↑</kbd><kbd class="me-0.5 rounded border bg-muted px-1 font-sans">↓</kbd> {t.hints.move}</span>
  </p>
{/if}
