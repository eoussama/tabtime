<script lang="ts">
  import type { TDays } from "@/lib/types/activity.type";

  import { fromDayKey, toDayKey } from "@/lib/helpers/date.helper";
  import { peakSeries } from "@/lib/helpers/insights.helper";
  import { getDateFormat } from "@/lib/i18n/format";
  import { i18n, settings } from "@/lib/state/settings.svelte";
  import { cn } from "@/lib/utils";



  type TProps = {
    days: TDays;
    now: number;
  };

  const { days, now }: TProps = $props();

  const DAYS = 30;

  let hovered = $state<{ day: string; peak: number | null } | null>(null);

  const t = $derived(i18n.t);
  const series = $derived(peakSeries(days, fromDayKey(toDayKey(now)), DAYS));
  const known = $derived(series.filter(entry => entry.peak !== null).map(entry => entry.peak as number));
  const max = $derived(Math.max(1, ...known));
  const dayFormat = $derived(getDateFormat(i18n.locale, { month: "short", day: "numeric" }));
  const cap = $derived(settings.current.tabCap);
</script>

<section class="flex-none rounded-xl border bg-card p-3.5 shadow-xs" aria-labelledby="peak-title">
  <div class="mb-3 flex items-baseline justify-between gap-2">
    <h2 id="peak-title" class="text-sm font-medium">{t.peakTitle}</h2>
    {#if known.length > 0}
      <span class="text-xs text-muted-foreground">{t.peakMost(max)}</span>
    {/if}
  </div>

  {#if known.length === 0}
    <p class="text-xs text-muted-foreground">{t.peakEmpty}</p>
  {:else}
    <div class="relative flex h-16 items-end gap-0.5" role="img" aria-label={t.peakLabel(DAYS, max)}>
      {#if cap > 0 && cap < max}
        <span class="absolute inset-x-0 border-t border-dashed border-amber-500" style:bottom="{(cap / max) * 100}%"></span>
      {/if}
      {#each series as entry (entry.day)}
        <span
          role="presentation"
          class={cn("min-w-0 flex-1 rounded-t-[2px]", entry.peak === null ? "h-px bg-muted" : cap > 0 && entry.peak > cap ? "bg-amber-500" : "bg-heat-3")}
          style:height={entry.peak === null ? undefined : `${Math.max(4, (entry.peak / max) * 100)}%`}
          onpointerenter={() => (hovered = entry)}
          onpointerleave={() => (hovered = null)}
        ></span>
      {/each}
    </div>
    <div class="mt-1 flex justify-between text-[10px] text-muted-foreground">
      <span>{dayFormat.format(fromDayKey(series[0]!.day))}</span>
      <span>{dayFormat.format(fromDayKey(series.at(-1)!.day))}</span>
    </div>

    <p class="mt-1 h-4 truncate text-xs text-muted-foreground">
      {#if hovered}
        <strong class="font-medium text-foreground">{dayFormat.format(fromDayKey(hovered.day))}</strong> · {hovered.peak === null ? t.peakUnknown : t.peakDay(hovered.peak)}
      {/if}
    </p>
  {/if}
</section>
