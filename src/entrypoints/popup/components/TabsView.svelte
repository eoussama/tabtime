<script lang="ts">
  import type { TSnapshot, TSortMode, TTabView } from "@/lib/types/view.type";

  import { tryCatch } from "@eoussama/core";
  import SearchIcon from "@lucide/svelte/icons/search";
  import { onMount, tick } from "svelte";

  import { Input } from "@/lib/components/ui/input";
  import * as Select from "@/lib/components/ui/select";
  import { SORT_MODES } from "@/lib/constants/ui.constant";
  import { isSearchShortcut } from "@/lib/helpers/keyboard.helper";
  import { readPreference, writePreference } from "@/lib/helpers/preference.helper";
  import { searchTabs } from "@/lib/helpers/search.helper";
  import { getTitle } from "@/lib/helpers/url.helper";
  import { findClosedTab, restoreSession } from "@/lib/services/sessions.service";
  import { closeTab, switchToTab } from "@/lib/services/snapshot.service";
  import { i18n } from "@/lib/state/settings.svelte";

  import { toast } from "../toast.svelte";
  import TabCard from "./TabCard.svelte";
  import TabRow from "./TabRow.svelte";



  type TProps = {
    snapshot: TSnapshot;
    now: number;
  };

  const { snapshot, now }: TProps = $props();

  let query = $state("");
  let sort = $state<TSortMode>(readPreference("sort", SORT_MODES, SORT_MODES[0]));
  let selected = $state(0);
  // Tab shown in the card while hovering or moving through the list, the current tab otherwise.
  let previewId = $state<number | null>(null);
  let closed = $state<ReadonlySet<number>>(new Set());
  let input = $state<HTMLInputElement | null>(null);
  let list = $state<HTMLUListElement>();

  const tabs = $derived(snapshot.tabs.filter(tab => !closed.has(tab.id)));
  const results = $derived(searchTabs(tabs, query, sort));
  const byAge = $derived(searchTabs(tabs, "", "oldest"));
  const shown = $derived(tabs.find(tab => tab.id === previewId) ?? tabs.find(tab => tab.id === snapshot.currentTabId));
  const rank = $derived(shown ? byAge.findIndex(tab => tab.id === shown.id) + 1 : 0);
  const t = $derived(i18n.t);
  const sortLabels = $derived<Record<TSortMode, string>>({ recent: t.sortRecent, oldest: t.sortOldest, newest: t.sortNewest, visits: t.sortVisits });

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
      console.error("[Tab Time] switching tabs failed:", error);

      return;
    }

    window.close();
  }

  async function close(tab: TTabView): Promise<void> {
    closed = new Set([...closed, tab.id]);
    // Closing the last row would leave the selection past the end of the list.
    selected = Math.max(0, Math.min(selected, results.length - 1));
    const [error] = await tryCatch(closeTab(tab.id));

    if (error) {
      console.error("[Tab Time] closing the tab failed:", error);
      closed = new Set([...closed].filter(id => id !== tab.id));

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
  });
</script>

<svelte:window onkeydown={onwindowkeydown} />

{#if shown}
  <TabCard tab={shown} current={shown.id === snapshot.currentTabId} {rank} count={tabs.length} {now} />
{/if}

<div class="flex flex-none gap-2 px-4 pt-3 pb-2">
  <div class="relative min-w-0 flex-1">
    <SearchIcon class="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
    <Input
      bind:ref={input}
      bind:value={query}
      type="search"
      class="peer h-9 ps-8 pe-8 text-sm [&::-webkit-search-cancel-button]:hidden"
      placeholder={t.searchPlaceholder(tabs.length)}
      aria-label={t.searchLabel}
      spellcheck="false"
      autocomplete="off"
      oninput={onsearch}
      {onkeydown}
    />
    {#if !query}
      <kbd class="pointer-events-none absolute end-2 top-1/2 -translate-y-1/2 rounded border bg-muted px-1.5 font-sans text-[11px] leading-4 text-muted-foreground peer-focus:hidden">/</kbd>
    {/if}
  </div>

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

{#if results.length === 0}
  <p class="p-8 text-center text-muted-foreground">{query ? t.noMatch(query) : t.noTabs}</p>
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
        active={tab.id === previewId}
        current={tab.id === snapshot.currentTabId}
        onopen={open}
        onclose={close}
        onhover={preview}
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
