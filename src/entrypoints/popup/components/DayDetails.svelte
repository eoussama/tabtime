<script lang="ts">
  import type { TDayKey, TDays, TSite, TTimeline } from "@/lib/types/activity.type";

  import ChevronLeftIcon from "@lucide/svelte/icons/chevron-left";
  import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";

  import { Button } from "@/lib/components/ui/button";
  import * as Tabs from "@/lib/components/ui/tabs";
  import * as Tooltip from "@/lib/components/ui/tooltip";
  import { addDays, fromDayKey, toDayKey } from "@/lib/helpers/date.helper";
  import { hueOf, layoutStrip, summarizeDay } from "@/lib/helpers/insights.helper";
  import { getDateFormat } from "@/lib/i18n/format";
  import { fmt, i18n, settings } from "@/lib/state/settings.svelte";

  import { tooltip } from "../tooltip";
  import Favicon from "./Favicon.svelte";



  type TProps = {
    day: TDayKey;
    days: TDays;
    sites: ReadonlyArray<TSite>;
    timeline: TTimeline;
    favicons: Readonly<Record<string, string>>;
    now: number;
    onselect: (day: TDayKey) => void;
  };

  const { day, days, sites, timeline, favicons, now, onselect }: TProps = $props();

  let view = $state<"sites" | "order">("sites");

  const t = $derived(i18n.t);
  const today = $derived(toDayKey(now));
  const summary = $derived(summarizeDay(day, days, sites));
  const strip = $derived(layoutStrip(timeline, day));
  const maxTime = $derived(Math.max(1, ...summary.sites.map(site => site.time)));
  const title = $derived(getDateFormat(i18n.locale, { weekday: "long", month: "long", day: "numeric", year: "numeric" }).format(fromDayKey(day)));
  const clock = $derived(getDateFormat(i18n.locale, { hour: "numeric", minute: "2-digit" }));
  const hourFormat = $derived(getDateFormat(i18n.locale, { hour: "numeric" }));
  const kept = $derived(day >= toDayKey(addDays(fromDayKey(today), 1 - settings.current.timelineDays)));

  // Hour marks under the strip, thinned out so their labels fit.
  const marks = $derived.by(() => {
    if (!strip) {
      return [];
    }

    const step = Math.ceil(strip.hours.length / 7);

    const first = strip.hours[0]!;
    const last = strip.hours.at(-1)!;

    // The marks at both ends line up with the strip's edges instead of spilling past them.
    return strip.hours.filter((hour, index) => index % step === 0 || hour === last).map(hour => ({
      hour,
      left: ((hour - first) / (last - first)) * 100,
      align: hour === first ? "" : hour === last ? "-translate-x-full rtl:translate-x-full" : "-translate-x-1/2 rtl:translate-x-1/2",
      label: hourFormat.format(new Date(2026, 0, 1, hour)),
    }));
  });

  function shift(by: number): void {
    onselect(toDayKey(addDays(fromDayKey(day), by)));
  }

  function range(start: number, end: number): string {
    return `${clock.format(start)} – ${clock.format(end)}`;
  }
</script>

<section class="flex-none rounded-xl border bg-card p-3.5 shadow-xs" aria-labelledby="day-title">
  <div class="mb-2 flex items-center justify-between gap-2">
    <h2 id="day-title" class="min-w-0 truncate text-sm font-medium">{title}</h2>
    <div class="flex flex-none items-center">
      {#if day !== today}
        <Button variant="ghost" size="xs" onclick={() => onselect(today)}>{t.dayToday}</Button>
      {/if}
      <Tooltip.Trigger tether={tooltip} payload={t.dayPrevious} onclick={() => shift(-1)}>
        {#snippet child({ props })}
          <Button {...props} variant="ghost" size="icon-sm" aria-label={t.dayPrevious}>
            <ChevronLeftIcon class="rtl:-scale-x-100" />
          </Button>
        {/snippet}
      </Tooltip.Trigger>
      <Tooltip.Trigger tether={tooltip} payload={t.dayNext} disabled={day >= today} onclick={() => shift(1)}>
        {#snippet child({ props })}
          <Button {...props} variant="ghost" size="icon-sm" aria-label={t.dayNext}>
            <ChevronRightIcon class="rtl:-scale-x-100" />
          </Button>
        {/snippet}
      </Tooltip.Trigger>
    </div>
  </div>

  <p class="mb-3 text-xs text-muted-foreground">
    {t.daySummary(fmt.duration(summary.counts.time ?? 0), summary.counts.visits, summary.counts.opened)}
  </p>

  {#if strip}
    <!-- The day from its first to its last hour, each stretch colored by its site. -->
    <div class="relative h-6 overflow-hidden rounded-md bg-muted" role="img" aria-label={t.timelineLabel(timeline.length)}>
      {#each strip.blocks as block (block.start)}
        <Tooltip.Trigger
          tether={tooltip}
          payload={`${block.host} · ${range(block.start, block.end)} · ${fmt.duration(block.end - block.start)}`}
          class="absolute inset-y-0 min-w-px cursor-default"
          style="inset-inline-start: {block.left}%; width: {block.width}%; background: hsl({hueOf(block.host)} 65% 55%)"
          aria-hidden="true"
          tabindex={-1}
        />
      {/each}
    </div>
    <div class="relative mt-1 h-4 text-[10px] text-muted-foreground" aria-hidden="true">
      {#each marks as mark (mark.hour)}
        <span class="absolute whitespace-nowrap {mark.align}" style:inset-inline-start="{mark.left}%">{mark.label}</span>
      {/each}
    </div>
  {:else if summary.sites.length > 0}
    <p class="text-xs text-muted-foreground">{kept ? t.timelineNone : t.timelineGone(settings.current.timelineDays)}</p>
  {/if}

  {#if summary.sites.length === 0 && !strip}
    <p class="py-2 text-muted-foreground">{t.dayEmpty}</p>
  {:else}
    <Tabs.Root bind:value={view} class="mt-3 gap-2">
      <Tabs.List class="p-1 group-data-horizontal/tabs:h-8">
        <Tabs.Trigger value="sites" class="px-2.5 text-xs">{t.daySites}</Tabs.Trigger>
        <Tabs.Trigger value="order" class="px-2.5 text-xs" disabled={!strip}>{t.dayOrder}</Tabs.Trigger>
      </Tabs.List>

      <Tabs.Content value="sites">
        <ol class="m-0 list-none p-0">
          {#each summary.sites as site (site.host)}
            <li class="grid grid-cols-[16px_minmax(0,1fr)_64px_auto] items-center gap-3 px-2 py-1.5">
              <Favicon src={site.favicon ?? favicons[site.host] ?? null} label={site.host} />
              <span class="flex min-w-0 flex-col">
                <span class="truncate" dir="ltr">{site.host}</span>
                <span class="truncate text-[11px] text-muted-foreground">{t.dayActivity(site.visits, site.opened)}</span>
              </span>
              <span class="h-1.5 overflow-hidden rounded-full bg-muted">
                <span class="block h-full rounded-full" style:width="{(site.time / maxTime) * 100}%" style:background="hsl({hueOf(site.host)} 65% 55%)"></span>
              </span>
              <span class="text-end text-xs text-muted-foreground tabular-nums">{fmt.duration(site.time)}</span>
            </li>
          {/each}
        </ol>
      </Tabs.Content>

      <Tabs.Content value="order">
        <ol class="m-0 list-none p-0">
          {#each timeline as [host, start, end] (start)}
            <li class="flex items-center gap-3 px-2 py-1 text-xs">
              <span class="size-2 flex-none rounded-full" style:background="hsl({hueOf(host)} 65% 55%)"></span>
              <span class="w-28 flex-none text-muted-foreground tabular-nums">{range(start, end)}</span>
              <span class="min-w-0 flex-1 truncate" dir="ltr">{host}</span>
              <span class="flex-none text-muted-foreground tabular-nums">{fmt.duration(end - start)}</span>
            </li>
          {/each}
        </ol>
      </Tabs.Content>
    </Tabs.Root>
  {/if}
</section>
