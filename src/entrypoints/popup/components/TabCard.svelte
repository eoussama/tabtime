<script lang="ts">
  import type { TNullable } from "@eoussama/core";

  import type { TFocus, TSite } from "@/lib/types/activity.type";
  import type { TTabView } from "@/lib/types/view.type";

  import { tryCatch } from "@eoussama/core";
  import { slide } from "svelte/transition";

  import { STORAGE_KEYS } from "@/lib/constants/tracking.constant";
  import { getTimeToday } from "@/lib/helpers/focus.helper";
  import { getTitle } from "@/lib/helpers/url.helper";
  import { watchStorage } from "@/lib/services/snapshot.service";
  import { readFocus, readSite, siteKey } from "@/lib/services/storage.service";
  import { fmt, i18n } from "@/lib/state/settings.svelte";
  import { cn } from "@/lib/utils";

  import Favicon from "./Favicon.svelte";



  type TProps = {
    tab: TTabView;
    current: boolean;
    rank: number;
    count: number;
    now: number;
    limit: TNullable<number>;

    /**
     * @description
     * True while the list is scrolled: the card shrinks to one line, so the list gets the room
     */
    compact: boolean;
  };

  const { tab, current, rank, count, now, limit, compact }: TProps = $props();

  let site = $state.raw<TNullable<TSite>>(null);
  let focus = $state.raw<TNullable<TFocus>>(null);

  // The site read for the previous tab is ignored until this tab's is in.
  const today = $derived(tab.host ? getTimeToday(tab.host, site?.host === tab.host ? site : null, focus, now) : 0);
  const over = $derived(limit !== null && today >= limit);

  // The time on the tab's site today, read again when the site or the site in front changes.
  $effect(() => {
    const host = tab.host;

    if (!host) {
      return;
    }

    const load = async (): Promise<void> => {
      const [error, data] = await tryCatch(Promise.all([readSite(host), readFocus()]));

      if (!error) {
        [site, focus] = data;
      }
    };

    void load();

    return watchStorage((keys) => {
      if (keys.includes(siteKey(host)) || keys.includes(STORAGE_KEYS.focus)) {
        void load();
      }
    });
  });

  const t = $derived(i18n.t);
  const position = $derived(fmt.rank(rank, count));

  // An estimated open time is the latest the tab can have been opened, since it was already open then.
  const opened = $derived(tab.estimated ? t.openedBefore(fmt.moment(tab.openedAt, now)) : t.opened(fmt.moment(tab.openedAt, now)));

  const visited = $derived.by(() => {
    if (tab.visits === 0) {
      return t.notVisited;
    }

    return tab.lastVisitedAt ? t.visitedLast(tab.visits, fmt.moment(tab.lastVisitedAt, now)) : t.visited(tab.visits);
  });
</script>

<!--
  Every line has a fixed height, so the list below never moves while hovering through it.
  While the list is scrolled, only the first line stays, with the age and rank on it; the rest slides away.
-->
<section
  class={cn("mx-4 mt-2 flex-none rounded-xl border transition-[padding] duration-150 motion-reduce:transition-none", compact ? "px-3 py-2" : "p-3.5", current ? "border-hero-border bg-hero" : "bg-hero-neutral")}
  aria-label={current ? t.currentTab : t.hoveredTab}
>
  <div class="flex h-5 items-center gap-2">
    <Favicon src={tab.favicon} label={tab.host ?? getTitle(tab.title, tab.url, t.newTab)} />
    <span class="min-w-0 flex-1 truncate font-medium" dir="auto">{getTitle(tab.title, tab.url, t.newTab)}</span>
    {#if compact}
      <span class="flex-none font-semibold tabular-nums">{fmt.duration(now - tab.openedAt)}{tab.estimated ? "+" : ""}</span>
      <span class="flex-none text-xs text-muted-foreground">{position.rank}</span>
    {/if}
    {#if current}
      <span class="flex-none rounded-md bg-brand-soft px-1.5 text-xs leading-5 font-medium text-brand-text">{t.currentTab}</span>
    {/if}
  </div>

  {#if !compact}
    <div transition:slide={{ duration: 150 }}>
      <div class="mt-3 flex items-end justify-between gap-4">
        <div class="min-w-0">
          <p class="truncate text-xs text-muted-foreground">{tab.estimated ? t.openForAtLeast : t.openFor}</p>
          <p class="text-2xl leading-8 font-semibold tracking-tight tabular-nums">{fmt.duration(now - tab.openedAt)}</p>
        </div>

        <div class="flex flex-none flex-col items-end pb-0.5 leading-tight">
          <span class="text-sm font-medium">{position.rank}</span>
          <span class="text-xs text-muted-foreground">{position.among}</span>
        </div>
      </div>

      <div class="mt-2 border-t border-foreground/10 pt-2 text-xs text-muted-foreground">
        <p class="h-4 truncate leading-4">{opened}</p>
        <p class="mt-1 h-4 truncate leading-4">{visited}</p>
        <p class={cn("mt-1 h-4 truncate leading-4", over && "font-medium text-amber-700 dark:text-amber-300")}>
          {#if !tab.host}
            {t.timeNotCounted}
          {:else if limit === null}
            {t.toolbarToday(tab.host, fmt.duration(today))}
          {:else}
            {t.toolbarTodayLimit(tab.host, fmt.duration(today), fmt.duration(limit))}
          {/if}
        </p>
      </div>
    </div>
  {/if}
</section>
