<script lang="ts">
  import type { TClosedView } from "@/lib/types/view.type";

  import { tryCatch } from "@eoussama/core";
  import AppWindowIcon from "@lucide/svelte/icons/app-window";
  import { onMount } from "svelte";

  import { getTitle } from "@/lib/helpers/url.helper";
  import { loadClosed, restoreSession, watchClosed } from "@/lib/services/sessions.service";
  import { fmt, i18n } from "@/lib/state/settings.svelte";

  import { toast } from "../toast.svelte";
  import PageLine, { CHIP, TAG } from "./PageLine.svelte";



  type TProps = {
    now: number;
  };

  const { now }: TProps = $props();

  let items = $state.raw<Array<TClosedView>>([]);
  let loaded = $state(false);
  let failed = $state(false);

  const t = $derived(i18n.t);

  async function refresh(): Promise<void> {
    const [error, next] = await tryCatch(loadClosed());

    if (error) {
      console.error("[Tab Time] loading closed tabs failed:", error);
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

  onMount(() => {
    void refresh();

    return watchClosed(() => void refresh());
  });
</script>

{#if failed}
  <p class="p-8 text-center text-muted-foreground">{t.closedFailed}</p>
{:else if loaded && items.length === 0}
  <p class="p-8 text-center text-muted-foreground">{t.closedEmpty}</p>
{:else}
  <ul class="m-0 list-none scroll-pane pt-3 pb-2" aria-label={t.closedTitle}>
    {#each items as item (item.sessionId)}
      <li>
        <button
          type="button"
          class="flex w-full items-center gap-3 rounded-lg py-2 ps-2.5 pe-1.5 text-start outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50"
          aria-label={label(item)}
          onclick={() => reopen(item)}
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
