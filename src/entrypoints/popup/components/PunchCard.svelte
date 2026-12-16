<script lang="ts">
  import type { TDayKey, TTimeline } from "@/lib/types/activity.type";

  import { buildPunchCard } from "@/lib/helpers/insights.helper";
  import { getDateFormat } from "@/lib/i18n/format";
  import { fmt, i18n, settings } from "@/lib/state/settings.svelte";



  type TProps = {
    timelines: Readonly<Record<TDayKey, TTimeline>>;
  };

  const { timelines }: TProps = $props();

  const LEVELS = ["bg-heat-0", "bg-heat-1", "bg-heat-2", "bg-heat-3", "bg-heat-4"];

  let hovered = $state<{ row: number; hour: number; value: number } | null>(null);

  const t = $derived(i18n.t);
  const grid = $derived(buildPunchCard(timelines, settings.weekStart));
  const max = $derived(Math.max(0, ...grid.flat()));
  const dayCount = $derived(Object.keys(timelines).length);

  // Weekday names in the order of the rows. January 4, 2026 is a Sunday.
  const weekdays = $derived(Array.from({ length: 7 }, (_, row) => getDateFormat(i18n.locale, { weekday: "short" }).format(new Date(2026, 0, 4 + ((row + settings.weekStart) % 7)))));
  const hourFormat = $derived(getDateFormat(i18n.locale, { hour: "numeric" }));
  const hours = $derived([0, 6, 12, 18].map(hour => ({ hour, label: hourFormat.format(new Date(2026, 0, 1, hour)) })));

  // Four levels between nothing and the busiest hour.
  function levelOf(value: number): string {
    return LEVELS[value === 0 ? 0 : Math.min(4, Math.ceil((value / max) * 4))] as string;
  }
</script>

<section class="flex-none rounded-xl border bg-card p-3.5 shadow-xs" aria-labelledby="punch-title">
  <h2 id="punch-title" class="text-sm font-medium">{t.punchTitle}</h2>
  <p class="mb-3 text-xs text-muted-foreground">{t.punchHint(dayCount)}</p>

  {#if max === 0}
    <p class="text-xs text-muted-foreground">{t.punchEmpty}</p>
  {:else}
    <div class="grid grid-cols-[28px_minmax(0,1fr)] gap-x-1 gap-y-0.5 text-[10px] text-muted-foreground">
      {#each grid as row, index (index)}
        <span class="flex items-center">{weekdays[index]}</span>
        <div class="grid grid-cols-24 gap-0.5">
          {#each row as value, hour (hour)}
            <i role="presentation" class="block aspect-square rounded-[2px] {levelOf(value)}" onpointerenter={() => (hovered = { row: index, hour, value })} onpointerleave={() => (hovered = null)}></i>
          {/each}
        </div>
      {/each}
      <span></span>
      <div class="relative h-3">
        {#each hours as entry (entry.hour)}
          <span class="absolute whitespace-nowrap" style:inset-inline-start="{(entry.hour / 24) * 100}%">{entry.label}</span>
        {/each}
      </div>
    </div>

    <p class="mt-2 h-4 truncate text-xs text-muted-foreground">
      {#if hovered}
        <strong class="font-medium text-foreground">{weekdays[hovered.row]} {hourFormat.format(new Date(2026, 0, 1, hovered.hour))}</strong> · {hovered.value > 0 ? fmt.duration(hovered.value) : t.noActivity}
      {:else}
        {t.punchHover}
      {/if}
    </p>
  {/if}
</section>
