<script lang="ts">
  import type { TClosedView } from "@/lib/types/view.type";

  import { tryCatch } from "@eoussama/core";
  import AppWindowIcon from "@lucide/svelte/icons/app-window";
  import { onMount } from "svelte";

  import { getDisplayUrl } from "@/lib/helpers/url.helper";
  import { loadClosed, restoreSession, watchClosed } from "@/lib/services/sessions.service";
  import { fmt, i18n } from "@/lib/state/settings.svelte";

  import { toast } from "../toast.svelte";
  import Favicon from "./Favicon.svelte";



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
  <ul class="m-0 min-h-0 flex-1 list-none overflow-y-auto overscroll-contain ps-4 pe-2 pt-3 pb-2 [scrollbar-gutter:stable]" aria-label={t.closedTitle}>
    {#each items as item (item.sessionId)}
      <li>
        <button
          type="button"
          class="flex w-full items-center gap-3 rounded-lg py-2 ps-2.5 pe-1.5 text-start outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50"
          aria-label="{item.kind === "tab" ? item.tab.title || item.tab.url : t.closedWindow(item.tabs.length)}. {t.reopen}"
          onclick={() => reopen(item)}
        >
          {#if item.kind === "tab"}
            <Favicon src={item.tab.favicon} label={item.tab.host ?? item.tab.title} />

            <span class="flex min-w-0 flex-1 flex-col gap-0.5">
              <span class="truncate leading-5 font-medium rtl:text-right" dir="auto">{item.tab.title || t.newTab}</span>
              <span class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                <span class="truncate" dir="ltr">{getDisplayUrl(item.tab.url)}</span>
                {#if item.openFor !== null}
                  <span class="flex-none rounded-md bg-muted px-1.5 text-[11px] leading-4 font-medium">{t.closedWasOpen(fmt.duration(item.openFor))}</span>
                {/if}
              </span>
            </span>
          {:else}
            <AppWindowIcon class="size-4 flex-none text-muted-foreground" />

            <span class="flex min-w-0 flex-1 flex-col gap-0.5">
              <span class="truncate leading-5 font-medium">{t.closedWindow(item.tabs.length)}</span>
              <span class="truncate text-xs text-muted-foreground rtl:text-right" dir="auto">{item.tabs.map(tab => tab.title || tab.url).join(" · ")}</span>
            </span>
          {/if}

          <span class="inline-flex h-7 flex-none items-center rounded-md bg-muted px-2 text-xs font-medium whitespace-nowrap text-muted-foreground tabular-nums">
            {t.ago(fmt.duration(now - item.closedAt))}
          </span>
        </button>
      </li>
    {/each}
  </ul>
{/if}
