<script lang="ts">
  import type { TNullable } from "@eoussama/core";

  import type { TRanking, TSnapshot } from "@/lib/types/view.type";

  import XIcon from "@lucide/svelte/icons/x";

  import { Button } from "@/lib/components/ui/button";
  import * as Tabs from "@/lib/components/ui/tabs";
  import { readPreference, writePreference } from "@/lib/helpers/preference.helper";
  import { median } from "@/lib/helpers/search.helper";
  import { clearActivity } from "@/lib/services/snapshot.service";
  import { fmt, i18n } from "@/lib/state/settings.svelte";

  import Heatmap from "./Heatmap.svelte";
  import SiteRanking from "./SiteRanking.svelte";



  type TProps = {
    snapshot: TSnapshot;
    now: number;
    onchange: () => void;
  };

  const { snapshot, now, onchange }: TProps = $props();

  const RANKINGS = ["visits", "opened"] as const;

  let ranking = $state<TRanking>(readPreference("ranking", RANKINGS, "visits"));
  let site = $state<TNullable<string>>(null);
  let confirming = $state(false);
  let clearing = $state(false);
  let confirmTimer: ReturnType<typeof setTimeout> | undefined;

  const ages = $derived(snapshot.tabs.map(tab => now - tab.openedAt));
  const oldest = $derived(ages.length > 0 ? Math.max(...ages) : 0);
  const middle = $derived(median(ages));
  const windows = $derived(new Set(snapshot.tabs.map(tab => tab.windowId)).size);
  const t = $derived(i18n.t);
  const rankingLabels = $derived<Record<TRanking, string>>({ visits: t.rankVisits, opened: t.rankOpened });

  const selectedSite = $derived(site ? snapshot.sites.find(entry => entry.host === site) : undefined);
  const days = $derived(selectedSite?.days ?? snapshot.activity);

  // Favicons of open tabs, a fallback for sites that have none stored.
  const favicons = $derived.by(() => {
    const byHost: Record<string, string> = {};

    for (const tab of snapshot.tabs) {
      if (tab.host && tab.favicon && !(tab.host in byHost)) {
        byHost[tab.host] = tab.favicon;
      }
    }

    return byHost;
  });

  function onRankingChange(next: string): void {
    writePreference("ranking", next);
  }

  function toggleSite(host: string): void {
    site = site === host ? null : host;
  }

  async function clear(): Promise<void> {
    if (!confirming) {
      confirming = true;
      clearTimeout(confirmTimer);
      confirmTimer = setTimeout(() => (confirming = false), 4000);

      return;
    }

    clearTimeout(confirmTimer);
    confirming = false;
    clearing = true;
    await clearActivity();
    clearing = false;
    site = null;
    onchange();
  }
</script>

<div class="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain ps-4 pe-2 pt-3 pb-4 [scrollbar-gutter:stable]">
  <section class="grid flex-none grid-cols-3 divide-x rounded-xl border bg-card shadow-xs rtl:divide-x-reverse" aria-label={t.statOpenTabs}>
    <div class="flex min-w-0 flex-col px-3 py-2.5">
      <span class="truncate text-xs text-muted-foreground">{t.statOpenTabs}</span>
      <span class="text-lg font-semibold tabular-nums">{fmt.number(snapshot.tabs.length)}</span>
      <span class="truncate text-xs text-muted-foreground">{t.statWindows(windows)}</span>
    </div>
    <div class="flex min-w-0 flex-col px-3 py-2.5">
      <span class="truncate text-xs text-muted-foreground">{t.statOldest}</span>
      <span class="text-lg font-semibold whitespace-nowrap tabular-nums">{fmt.duration(oldest)}</span>
      <span class="truncate text-xs text-muted-foreground">{t.statOldestHint}</span>
    </div>
    <div class="flex min-w-0 flex-col px-3 py-2.5">
      <span class="truncate text-xs text-muted-foreground">{t.statMedian}</span>
      <span class="text-lg font-semibold whitespace-nowrap tabular-nums">{fmt.duration(middle)}</span>
      <span class="truncate text-xs text-muted-foreground">{t.statMedianHint}</span>
    </div>
  </section>

  <section class="flex-none rounded-xl border bg-card p-3.5 shadow-xs" aria-labelledby="heatmap-title">
    <div class="mb-3 flex h-6 items-center justify-between gap-2">
      <h2 id="heatmap-title" class="truncate text-sm font-medium">{t.activityTitle}</h2>
      {#if site}
        <Button variant="secondary" size="xs" onclick={() => (site = null)}>
          <span dir="ltr">{site}</span>
          <XIcon />
        </Button>
      {/if}
    </div>
    <Heatmap {days} {now} />
  </section>

  <Tabs.Root bind:value={ranking} onValueChange={onRankingChange} class="flex-none gap-0">
    <section class="rounded-xl border bg-card p-3.5 shadow-xs" aria-labelledby="sites-title">
      <div class="mb-2 flex items-center justify-between gap-2">
        <h2 id="sites-title" class="text-sm font-medium">{t.sitesTitle}</h2>
        <Tabs.List class="p-1 group-data-horizontal/tabs:h-8">
          {#each RANKINGS as item (item)}
            <Tabs.Trigger value={item} class="px-2.5 text-xs">{rankingLabels[item]}</Tabs.Trigger>
          {/each}
        </Tabs.List>
      </div>
      <SiteRanking sites={snapshot.sites} {ranking} selected={site} {favicons} onselect={toggleSite} />
    </section>
  </Tabs.Root>

  <footer class="flex flex-none items-center justify-between gap-3 text-xs text-muted-foreground">
    <span>{t.privacyNote(snapshot.sites.length)}</span>
    <Button class="flex-none" variant={confirming ? "destructive" : "outline"} size="sm" disabled={clearing} onclick={clear}>
      {confirming ? t.clearConfirm : t.clearActivity}
    </Button>
  </footer>
</div>
