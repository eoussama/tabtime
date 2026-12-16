<script lang="ts">
  import type { TClosedFilter } from "@/lib/helpers/filter.helper";
  import type { TClosedView } from "@/lib/types/view.type";

  import { tryCatch } from "@eoussama/core";
  import AppWindowIcon from "@lucide/svelte/icons/app-window";
  import { onMount, tick } from "svelte";

  import { STORAGE_KEYS } from "@/lib/constants/tracking.constant";
  import { CLOSED_FILTERS } from "@/lib/constants/ui.constant";
  import { filterClosed } from "@/lib/helpers/filter.helper";
  import { isSearchShortcut } from "@/lib/helpers/keyboard.helper";
  import { getTitle } from "@/lib/helpers/url.helper";
  import { loadClosed, restoreSession, watchClosed } from "@/lib/services/sessions.service";
  import { watchStorage } from "@/lib/services/snapshot.service";
  import { fmt, i18n } from "@/lib/state/settings.svelte";

  import { toast } from "../toast.svelte";
  import FilterChips from "./FilterChips.svelte";
  import Footer from "./Footer.svelte";
  import PageLine, { CHIP, TAG } from "./PageLine.svelte";
  import SearchBox from "./SearchBox.svelte";



  type TProps = {
    now: number;
  };

  const { now }: TProps = $props();

  let items = $state.raw<Array<TClosedView>>([]);
  let loaded = $state(false);
  let failed = $state(false);
  let query = $state("");
  let filter = $state<TClosedFilter>("all");
  let selected = $state(0);
  let input = $state<HTMLInputElement | null>(null);
  let list = $state<HTMLUListElement>();

  const t = $derived(i18n.t);
  const results = $derived(filterClosed(items, filter, query));
  const filterItems = $derived(CLOSED_FILTERS.map(value => ({
    value,
    label: { all: t.filterAll, tabs: t.closedFilterTabs, windows: t.closedFilterWindows }[value],
    count: filterClosed(items, value, "").length,
  })));

  async function refresh(): Promise<void> {
    const [error, next] = await tryCatch(loadClosed());

    if (error) {
      console.error("[TabTime] loading closed tabs failed:", error);
    }

    failed = Boolean(error);

    items = next ?? [];
    loaded = true;
  }

  // What a screen reader announces for an item, as one sentence.
  function label(item: TClosedView): string {
    return t.reopenNamed(item.kind === "tab" ? getTitle(item.tab.title, item.tab.url, t.newTab) : t.closedWindow(item.tabs.length));
  }

  async function reopen(item: TClosedView): Promise<void> {
    // Reopening activates the tab or window, which closes the popup when it succeeds.
    if (!(await restoreSession(item.sessionId))) {
      toast.show(t.undoFailed);
    }
  }

  async function reveal(index: number): Promise<void> {
    selected = Math.max(0, Math.min(index, results.length - 1));
    await tick();
    list?.querySelector(`[data-index="${selected}"]`)?.scrollIntoView({ block: "nearest" });
  }

  function onsearch(): void {
    selected = 0;
    list?.scrollTo({ top: 0 });
  }

  function onfilter(next: TClosedFilter): void {
    filter = next;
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

      case "Enter":
        if (target) {
          event.preventDefault();
          void reopen(target);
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
    void refresh();
    input?.focus();

    const stopClosed = watchClosed(() => void refresh());

    // How long a tab was open comes from its record, which TabTime may write just after the browser lists the tab.
    const stopStorage = watchStorage((keys) => {
      if (keys.includes(STORAGE_KEYS.closed)) {
        void refresh();
      }
    });

    return () => {
      stopClosed();
      stopStorage();
    };
  });
</script>

<svelte:window onkeydown={onwindowkeydown} />

<div class="flex flex-none px-4 pt-3 pb-2">
  <SearchBox bind:value={query} bind:ref={input} placeholder={t.closedSearchPlaceholder} label={t.closedSearchLabel} oninput={onsearch} {onkeydown} />
</div>

<FilterChips value={filter} items={filterItems} label={t.closedFilterLabel} onchange={onfilter} />

{#if failed}
  <p class="p-8 text-center text-muted-foreground">{t.closedFailed}</p>
{:else if loaded && items.length === 0}
  <p class="p-8 text-center text-muted-foreground">{t.closedEmpty}</p>
{:else if loaded && results.length === 0}
  <p class="p-8 text-center text-muted-foreground">{query ? t.closedNoMatch(query) : t.noFiltered}</p>
{:else}
  <ul class="m-0 list-none scroll-pane pt-0 pb-2" bind:this={list} aria-label={t.closedTitle}>
    {#each results as item, index (item.sessionId)}
      <li data-index={index}>
        <button
          type="button"
          class="flex w-full items-center gap-3 rounded-lg py-2 ps-2.5 pe-1.5 text-start outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50 data-[selected=true]:bg-accent"
          data-selected={index === selected}
          aria-label={label(item)}
          onclick={() => reopen(item)}
          onpointermove={() => (selected = index)}
        >
          {#if item.kind === "tab"}
            <PageLine title={item.tab.title} url={item.tab.url} host={item.tab.host} favicon={item.tab.favicon}>
              {#snippet tags()}
                {#if item.openFor !== null}
                  <span class="{TAG} bg-muted">{t.closedWasOpen(fmt.duration(item.openFor))}</span>
                {/if}
              {/snippet}
            </PageLine>
          {:else}
            <AppWindowIcon class="size-4 flex-none text-muted-foreground" />

            <span class="flex min-w-0 flex-1 flex-col gap-0.5">
              <span class="truncate leading-5 font-medium">{t.closedWindow(item.tabs.length)}</span>
              <span class="truncate text-xs text-muted-foreground" dir="auto">{item.tabs.map(tab => getTitle(tab.title, tab.url, t.newTab)).join(" · ")}</span>
            </span>
          {/if}

          <span class="{CHIP} bg-muted text-muted-foreground">{t.ago(fmt.duration(now - item.closedAt))}</span>
        </button>
      </li>
    {/each}
  </ul>

{/if}

<Footer>
  {#snippet hints()}
    <span><span class="font-medium">{t.hints.click}</span> <span class="text-muted-foreground">{t.hints.reopen}</span></span>
    <span><kbd class="me-0.5 rounded border bg-muted px-1 font-sans">/</kbd> <span class="text-muted-foreground">{t.hints.search}</span></span>
    <span><kbd class="me-0.5 rounded border bg-muted px-1 font-sans">↑</kbd><kbd class="me-0.5 rounded border bg-muted px-1 font-sans">↓</kbd> <span class="text-muted-foreground">{t.hints.move}</span></span>
  {/snippet}
</Footer>
