<script lang="ts">
  import type { TNullable } from "@eoussama/core";

  import type { THeatLevel, THeatmapCell } from "@/lib/helpers/heatmap.helper";
  import type { TDayKey, TDays } from "@/lib/types/activity.type";

  import ChevronLeftIcon from "@lucide/svelte/icons/chevron-left";
  import ChevronRightIcon from "@lucide/svelte/icons/chevron-right";

  import { Button } from "@/lib/components/ui/button";
  import * as Tooltip from "@/lib/components/ui/tooltip";
  import { HEATMAP_WEEKS } from "@/lib/constants/tracking.constant";
  import { addDays, fromDayKey, toDayKey } from "@/lib/helpers/date.helper";
  import { buildHeatmap } from "@/lib/helpers/heatmap.helper";
  import { getDateFormat } from "@/lib/i18n/format";
  import { fmt, i18n, settings } from "@/lib/state/settings.svelte";
  import { cn } from "@/lib/utils";

  import { tooltip } from "../tooltip";



  type TProps = {
    days: TDays;
    now: number;
    selected: TDayKey;
    onselect: (day: TDayKey) => void;
  };

  const { days, now, selected, onselect }: TProps = $props();

  // About four months fit with cells big enough to point at; earlier weeks are a page away.
  const WEEKS = 20;
  const PAGES = Math.ceil(HEATMAP_WEEKS / WEEKS);

  const LEVELS: Record<THeatLevel, string> = {
    0: "bg-heat-0",
    1: "bg-heat-1",
    2: "bg-heat-2",
    3: "bg-heat-3",
    4: "bg-heat-4",
  };

  const LEGEND: ReadonlyArray<THeatLevel> = [0, 1, 2, 3, 4];

  let page = $state(0);
  let hovered = $state<TNullable<THeatmapCell>>(null);
  let grid = $state<HTMLDivElement>();

  // Only rebuild when the day changes, not on every clock tick.
  const today = $derived(toDayKey(now));
  const heatmap = $derived.by(() => {
    const date = fromDayKey(today);

    return buildHeatmap(days, {
      end: addDays(date, -page * WEEKS * 7),
      today: date,
      weekCount: WEEKS,
      locale: i18n.locale,
      weekStart: settings.weekStart,
      // A column is about 16 pixels wide, and a character of the labels about 6.
      labelColumns: label => Math.ceil((label.length * 6) / 16) + 1,
    });
  });

  const cells = $derived(heatmap.weeks.flat());
  const past = $derived(cells.filter(cell => !cell.future));
  const time = $derived(past.reduce((sum, cell) => sum + (cell.counts.time ?? 0), 0));
  const t = $derived(i18n.t);
  const dayFormat = $derived(getDateFormat(i18n.locale, { weekday: "short", month: "short", day: "numeric", year: "numeric" }));
  const rangeFormat = $derived(getDateFormat(i18n.locale, { month: "short", day: "numeric", year: "numeric" }));
  const range = $derived(past.length > 0 ? `${rangeFormat.format(past[0]!.date)} – ${rangeFormat.format(past.at(-1)!.date)}` : "");
  const totals = $derived([
    [t.totalTime, fmt.compact(time)],
    [t.totalVisits, fmt.number(heatmap.counts.visits)],
    [t.totalOpened, fmt.number(heatmap.counts.opened)],
    [t.totalDays, fmt.number(heatmap.activeDays)],
  ] as const);

  // Three weekdays of the week as it is laid out: the second, fourth and sixth rows.
  const weekdays = $derived([1, 3, 5].map(row => getDateFormat(i18n.locale, { weekday: "short" }).format(heatmap.weeks[0]![row]!.date)));

  function describe(cell: THeatmapCell): string {
    if (cell.total === 0 && !cell.counts.time) {
      return t.noActivity;
    }

    const counts = t.dayActivity(cell.counts.visits, cell.counts.opened);

    return cell.counts.time ? `${fmt.duration(cell.counts.time)} · ${counts}` : counts;
  }

  // Arrow keys move by a day up and down, and by a week sideways, following the reading direction.
  function onkeydown(event: KeyboardEvent): void {
    const rtl = document.documentElement.dir === "rtl";
    const moves: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: rtl ? 7 : -7, ArrowRight: rtl ? -7 : 7 };
    const move = moves[event.key];

    if (move === undefined) {
      return;
    }

    event.preventDefault();

    const next = toDayKey(addDays(fromDayKey(selected), move));

    if (next > today) {
      return;
    }

    onselect(next);

    if (!cells.some(cell => cell.key === next)) {
      page = Math.max(0, Math.min(PAGES - 1, page + (move > 0 ? -1 : 1)));
    }

    queueMicrotask(() => grid?.querySelector<HTMLElement>(`[data-key="${next}"]`)?.focus());
  }
</script>

<div class="mb-3 flex h-7 items-center justify-between gap-2">
  <span class="truncate text-xs text-muted-foreground">{range}</span>
  <div class="flex flex-none items-center">
    <Tooltip.Trigger tether={tooltip} payload={t.heatmapEarlier} disabled={page >= PAGES - 1} onclick={() => (page += 1)}>
      {#snippet child({ props })}
        <Button {...props} variant="ghost" size="icon-sm" aria-label={t.heatmapEarlier}>
          <ChevronLeftIcon class="rtl:-scale-x-100" />
        </Button>
      {/snippet}
    </Tooltip.Trigger>
    <Tooltip.Trigger tether={tooltip} payload={t.heatmapLater} disabled={page === 0} onclick={() => (page -= 1)}>
      {#snippet child({ props })}
        <Button {...props} variant="ghost" size="icon-sm" aria-label={t.heatmapLater}>
          <ChevronRightIcon class="rtl:-scale-x-100" />
        </Button>
      {/snippet}
    </Tooltip.Trigger>
  </div>
</div>

<dl class="mb-3 grid grid-cols-4 gap-1.5">
  {#each totals as [label, value] (label)}
    <div class="min-w-0 rounded-lg bg-muted px-2 py-1.5">
      <dt class="truncate text-[11px] text-muted-foreground">{label}</dt>
      <dd class="font-semibold tabular-nums">{value}</dd>
    </div>
  {/each}
</dl>

<!-- In right-to-left languages the whole grid mirrors, so time flows the way the text reads. -->
<div class="heat-map" style:--weeks={WEEKS}>
  <div class="heat-months text-muted-foreground" aria-hidden="true">
    {#each heatmap.months as month (month.column)}
      <span style:grid-column={month.column + 1}>{month.label}</span>
    {/each}
  </div>

  <div class="heat-weekdays text-muted-foreground" aria-hidden="true">
    <span style:grid-row="2">{weekdays[0]}</span>
    <span style:grid-row="4">{weekdays[1]}</span>
    <span style:grid-row="6">{weekdays[2]}</span>
  </div>

  <div class="heat-grid" role="group" aria-label={t.heatmapLabel(heatmap.counts.visits, heatmap.counts.opened, heatmap.activeDays)} bind:this={grid}>
    {#each cells as cell (cell.key)}
      {#if cell.future}
        <i class="heat-cell invisible"></i>
      {:else}
        <button
          type="button"
          class={cn("heat-cell cursor-pointer outline-none", LEVELS[cell.level], cell.key === today && "today", cell.key === selected && "selected")}
          data-key={cell.key}
          tabindex={cell.key === selected ? 0 : -1}
          aria-label={`${dayFormat.format(cell.date)}: ${describe(cell)}`}
          aria-pressed={cell.key === selected}
          onclick={() => onselect(cell.key)}
          onpointerenter={() => (hovered = cell)}
          onpointerleave={() => (hovered = null)}
          {onkeydown}
        ></button>
      {/if}
    {/each}
  </div>
</div>

<p class="mt-2 flex h-5 items-center justify-between gap-2 text-xs text-muted-foreground">
  {#if hovered}
    <span class="truncate"><strong class="font-medium text-foreground">{dayFormat.format(hovered.date)}</strong> · {describe(hovered)}</span>
  {:else if heatmap.total > 0 || time > 0}
    <span class="truncate">{t.heatmapHint}</span>
    <span class="flex flex-none items-center gap-0.5 text-[11px]" aria-hidden="true">
      {t.less}
      {#each LEGEND as level (level)}<i class="heat-cell ms-0.5 w-2.5 {LEVELS[level]}"></i>{/each}
      <span class="ms-1">{t.more}</span>
    </span>
  {:else}
    <span class="truncate">{t.heatmapEmpty}</span>
  {/if}
</p>

<style>
  .heat-map {
    display: grid;
    grid-template-columns: 28px minmax(0, 1fr);
    grid-template-rows: auto auto;
    gap: 4px;
  }

  /* minmax(0, 1fr) keeps the month labels from widening their columns. */
  .heat-months,
  .heat-grid {
    display: grid;
    grid-template-columns: repeat(var(--weeks), minmax(0, 1fr));
    column-gap: 3px;
  }

  .heat-months {
    grid-column: 2;
    font-size: 10px;
    line-height: 1;
    white-space: nowrap;
  }

  .heat-weekdays {
    grid-column: 1;
    display: grid;
    grid-template-rows: repeat(7, 1fr);
    row-gap: 3px;
    font-size: 10px;
    line-height: 1;
  }

  .heat-weekdays span {
    display: flex;
    align-items: center;
  }

  .heat-grid {
    grid-column: 2;
    grid-template-rows: repeat(7, auto);
    grid-auto-flow: column;
    row-gap: 3px;
  }

  .heat-cell {
    display: block;
    aspect-ratio: 1;
    border-radius: 3px;
  }

  .heat-grid .heat-cell:hover,
  .heat-grid .heat-cell:focus-visible {
    outline: 1.5px solid var(--color-foreground);
    outline-offset: 1px;
  }

  .today {
    box-shadow: inset 0 0 0 1.5px var(--color-brand);
  }

  .heat-grid .selected {
    outline: 2px solid var(--color-foreground);
    outline-offset: 1px;
  }
</style>
