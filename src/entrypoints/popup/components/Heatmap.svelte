<script lang="ts">
  import type { TNullable } from "@eoussama/core";

  import type { THeatLevel, THeatmapCell } from "@/lib/helpers/heatmap.helper";
  import type { TDays } from "@/lib/types/activity.type";

  import { HEATMAP_WEEKS } from "@/lib/constants/tracking.constant";
  import { toDayKey } from "@/lib/helpers/date.helper";
  import { buildHeatmap } from "@/lib/helpers/heatmap.helper";
  import { fmt, i18n } from "@/lib/state/settings.svelte";



  type TProps = {
    days: TDays;
    now: number;
  };

  const { days, now }: TProps = $props();

  const LEVELS: Record<THeatLevel, string> = {
    0: "bg-heat-0",
    1: "bg-heat-1",
    2: "bg-heat-2",
    3: "bg-heat-3",
    4: "bg-heat-4",
  };

  const LEGEND: ReadonlyArray<THeatLevel> = [0, 1, 2, 3, 4];

  // Only rebuild when the day changes, not on every clock tick.
  const today = $derived(toDayKey(now));
  const heatmap = $derived.by(() => {
    const [year = 0, month = 1, day = 1] = today.split("-").map(Number);

    // About one week column per character, so longer month names (French, Arabic…) get more room and never overlap.
    const format = new Intl.DateTimeFormat(i18n.locale, { month: "short" });
    const longest = Math.max(...Array.from({ length: 12 }, (_, index) => format.format(new Date(2026, index, 15)).length));

    return buildHeatmap(days, new Date(year, month - 1, day), HEATMAP_WEEKS, i18n.locale, Math.max(4, longest + 1));
  });

  const cells = $derived(heatmap.weeks.flat());
  const t = $derived(i18n.t);
  const dayFormat = $derived(new Intl.DateTimeFormat(i18n.locale, { weekday: "short", month: "short", day: "numeric", year: "numeric" }));

  // Monday, Wednesday and Friday, named in the user's language. December 14, 2026 is a Monday.
  const weekdays = $derived([14, 16, 18].map(day => new Intl.DateTimeFormat(i18n.locale, { weekday: "short" }).format(new Date(2026, 11, day))));

  let hovered = $state<TNullable<THeatmapCell>>(null);

  function onpointerover(event: PointerEvent): void {
    const index = (event.target as HTMLElement).dataset.index;
    const cell = index === undefined ? null : cells[Number(index)];

    hovered = cell && !cell.future ? cell : null;
  }

  function describe(cell: THeatmapCell): string {
    return cell.total === 0 ? t.noActivity : t.dayActivity(cell.counts.visits, cell.counts.opened);
  }
</script>

<dl class="mb-3 grid grid-cols-3 gap-2">
  <div class="min-w-0 rounded-lg bg-muted px-2.5 py-1.5">
    <dt class="truncate text-xs text-muted-foreground">{t.totalVisits}</dt>
    <dd class="font-semibold tabular-nums">{fmt.number(heatmap.counts.visits)}</dd>
  </div>
  <div class="min-w-0 rounded-lg bg-muted px-2.5 py-1.5">
    <dt class="truncate text-xs text-muted-foreground">{t.totalOpened}</dt>
    <dd class="font-semibold tabular-nums">{fmt.number(heatmap.counts.opened)}</dd>
  </div>
  <div class="min-w-0 rounded-lg bg-muted px-2.5 py-1.5">
    <dt class="truncate text-xs text-muted-foreground">{t.totalDays}</dt>
    <dd class="font-semibold tabular-nums">{fmt.number(heatmap.activeDays)}</dd>
  </div>
</dl>

<!-- In right-to-left languages the whole grid mirrors, so time flows the way the text reads. -->
<div class="heat-map" style:--weeks={HEATMAP_WEEKS}>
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

  <div class="heat-grid" role="img" aria-label={t.heatmapLabel(heatmap.counts.visits, heatmap.counts.opened, heatmap.activeDays)} {onpointerover} onpointerleave={() => (hovered = null)}>
    {#each cells as cell, index (cell.key)}
      <i class="heat-cell {LEVELS[cell.level]}" class:future={cell.future} class:hovered={hovered?.key === cell.key} data-index={index}></i>
    {/each}
  </div>
</div>

<p class="mt-2 flex h-5 items-center justify-between gap-2 text-xs text-muted-foreground">
  {#if hovered}
    <span class="truncate"><strong class="font-medium text-foreground">{dayFormat.format(hovered.date)}:</strong> {describe(hovered)}</span>
  {:else if heatmap.total > 0}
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
    column-gap: 2px;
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
    row-gap: 2px;
    font-size: 9px;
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
    row-gap: 2px;
  }

  .heat-cell {
    display: block;
    aspect-ratio: 1;
    border-radius: 2px;
  }

  .future {
    visibility: hidden;
  }

  .hovered {
    outline: 1.5px solid var(--color-foreground);
    outline-offset: 0.5px;
  }
</style>
