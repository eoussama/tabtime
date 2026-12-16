<script lang="ts">
  import type { TNullable } from "@eoussama/core";

  import type { TActivityData, TRanking, TSnapshot } from "@/lib/types/view.type";

  import { tryCatch } from "@eoussama/core";
  import XIcon from "@lucide/svelte/icons/x";
  import { onMount } from "svelte";

  import { Button } from "@/lib/components/ui/button";
  import * as Tabs from "@/lib/components/ui/tabs";
  import { RANKINGS } from "@/lib/constants/ui.constant";
  import { toDayKey } from "@/lib/helpers/date.helper";
  import { withRunning } from "@/lib/helpers/focus.helper";
  import { readPreference, writePreference } from "@/lib/helpers/preference.helper";
  import { median } from "@/lib/helpers/search.helper";
  import { clearActivity, loadActivity, watchStorage } from "@/lib/services/snapshot.service";
  import { fmt, i18n } from "@/lib/state/settings.svelte";

  import { toast } from "../toast.svelte";
  import DayDetails from "./DayDetails.svelte";
  import Heatmap from "./Heatmap.svelte";
  import PunchCard from "./PunchCard.svelte";
  import SiteRanking from "./SiteRanking.svelte";
  import TabCountChart from "./TabCountChart.svelte";
  import WeekRecap from "./WeekRecap.svelte";



  type TProps = {
    snapshot: TSnapshot;
    now: number;
  };

  const { snapshot, now }: TProps = $props();

  let ranking = $state<TRanking>(readPreference("ranking", RANKINGS, RANKINGS[0]));
  let data = $state.raw<TNullable<TActivityData>>(null);
  let site = $state<TNullable<string>>(null);
  // The day shown in detail under the heatmap, today until another one is picked.
  let day = $state(toDayKey(Date.now()));
  let confirming = $state(false);
  let clearing = $state(false);
  let confirmTimer: ReturnType<typeof setTimeout> | undefined;

  // Ages only move with the clock, so the oldest and median open times are found once per refresh, not every second.
  const openedTimes = $derived(snapshot.tabs.map(tab => tab.openedAt));
  const earliest = $derived(openedTimes.length > 0 ? Math.min(...openedTimes) : now);
  const middleOpenedAt = $derived(openedTimes.length > 0 ? median(openedTimes) : now);
  const windows = $derived(new Set(snapshot.tabs.map(tab => tab.windowId)).size);
  const t = $derived(i18n.t);
  const rankingLabels = $derived<Record<TRanking, string>>({ time: t.rankTime, visits: t.rankVisits, opened: t.rankOpened });

  const stats = $derived([
    { label: t.statOpenTabs, value: fmt.number(snapshot.tabs.length), hint: t.statWindows(windows) },
    { label: t.statOldest, value: fmt.duration(now - earliest), hint: t.statOldestHint },
    { label: t.statMedian, value: fmt.duration(now - middleOpenedAt), hint: t.statMedianHint },
  ]);

  // The stretch still running counts as it goes, so the time on sites moves while the popup is open.
  const live = $derived(data ? withRunning(data, data.focus ?? null, now) : null);
  const selectedSite = $derived(site ? live?.sites.find(entry => entry.host === site) : undefined);
  const days = $derived(selectedSite?.days ?? live?.activity ?? {});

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

  async function load(): Promise<void> {
    const [error, next] = await tryCatch(loadActivity());

    if (error) {
      console.error("[TabTime] loading activity failed:", error);

      return;
    }

    data = next;
  }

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
    const cleared = await clearActivity();

    clearing = false;

    if (!cleared) {
      toast.show(i18n.t.clearFailed);

      return;
    }

    site = null;
  }

  onMount(() => {
    void load();

    let pending: ReturnType<typeof setTimeout> | undefined;

    // Only the activity, the sites, the timelines and the site in front matter here; tab records change far more often.
    const stop = watchStorage((keys) => {
      if (keys.some(key => key === "activity" || key === "focus" || key.startsWith("site:") || key.startsWith("timeline:"))) {
        clearTimeout(pending);
        pending = setTimeout(load, 120);
      }
    });

    return () => {
      clearTimeout(pending);
      stop();
    };
  });
</script>

<div class="flex flex-col gap-3 scroll-pane pt-3 pb-4">
  <section class="grid flex-none grid-cols-3 divide-x rounded-xl border bg-card shadow-xs rtl:divide-x-reverse" aria-label={t.statOpenTabs}>
    {#each stats as stat (stat.label)}
      <div class="flex min-w-0 flex-col px-3 py-2.5">
        <span class="truncate text-xs text-muted-foreground">{stat.label}</span>
        <span class="text-lg font-semibold whitespace-nowrap tabular-nums">{stat.value}</span>
        <span class="truncate text-xs text-muted-foreground">{stat.hint}</span>
      </div>
    {/each}
  </section>

  <WeekRecap days={live?.activity ?? {}} sites={live?.sites ?? []} {now} />

  <section class="flex-none rounded-xl border bg-card p-3.5 shadow-xs" aria-labelledby="heatmap-title">
    <div class="mb-1 flex h-6 items-center justify-between gap-2">
      <h2 id="heatmap-title" class="truncate text-sm font-medium">{t.activityTitle}</h2>
      {#if site}
        <Button variant="secondary" size="xs" onclick={() => (site = null)}>
          <span dir="ltr">{site}</span>
          <XIcon />
        </Button>
      {/if}
    </div>
    <Heatmap {days} {now} selected={day} onselect={next => (day = next)} />
  </section>

  <DayDetails {day} days={live?.activity ?? {}} sites={live?.sites ?? []} timeline={live?.timelines[day] ?? []} {favicons} {now} onselect={next => (day = next)} />

  <PunchCard timelines={live?.timelines ?? {}} />

  <TabCountChart days={live?.activity ?? {}} {now} />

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
      <SiteRanking sites={live?.sites ?? []} {ranking} selected={site} {favicons} onselect={toggleSite} />
    </section>
  </Tabs.Root>

  <footer class="flex flex-none items-center justify-between gap-3 text-xs text-muted-foreground">
    <span>{t.privacyNote(live?.sites.length ?? 0)}</span>
    <Button class="flex-none" variant={confirming ? "destructive" : "outline"} size="sm" disabled={clearing} onclick={clear}>
      {confirming ? t.clearConfirm : t.clearActivity}
    </Button>
  </footer>
</div>
