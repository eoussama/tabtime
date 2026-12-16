<script lang="ts">
  import type { TDays, TSite } from "@/lib/types/activity.type";

  import { fromDayKey, toDayKey } from "@/lib/helpers/date.helper";
  import { changeOf, summarizeWeek } from "@/lib/helpers/insights.helper";
  import { getDateFormat } from "@/lib/i18n/format";
  import { fmt, i18n, settings } from "@/lib/state/settings.svelte";
  import { cn } from "@/lib/utils";



  type TProps = {
    days: TDays;
    sites: ReadonlyArray<TSite>;
    now: number;
  };

  const { days, sites, now }: TProps = $props();

  const t = $derived(i18n.t);
  const today = $derived(toDayKey(now));
  const recap = $derived(summarizeWeek(days, sites, fromDayKey(today), settings.weekStart));
  const weekday = $derived(getDateFormat(i18n.locale, { weekday: "long" }));

  const rows = $derived([
    { label: t.totalTime, value: fmt.duration(recap.current.time), change: changeOf(recap.previous.time, recap.current.time) },
    { label: t.totalVisits, value: fmt.number(recap.current.visits), change: changeOf(recap.previous.visits, recap.current.visits) },
    { label: t.totalOpened, value: fmt.number(recap.current.opened), change: changeOf(recap.previous.opened, recap.current.opened) },
  ]);
</script>

<section class="flex-none rounded-xl border bg-card p-3.5 shadow-xs" aria-labelledby="week-title">
  <h2 id="week-title" class="mb-2 text-sm font-medium">{t.weekTitle}</h2>

  <dl class="grid grid-cols-3 gap-1.5">
    {#each rows as row (row.label)}
      <div class="min-w-0 rounded-lg bg-muted px-2 py-1.5">
        <dt class="truncate text-[11px] text-muted-foreground">{row.label}</dt>
        <dd class="truncate font-semibold tabular-nums">{row.value}</dd>
        <dd class={cn("truncate text-[11px]", row.change === null ? "text-muted-foreground" : row.change >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400")}>
          {row.change === null ? t.weekNoCompare : t.weekChange(row.change)}
        </dd>
      </div>
    {/each}
  </dl>

  <ul class="mt-2 flex flex-col gap-1 text-xs text-muted-foreground">
    {#if recap.topSite}
      <li class="truncate">{t.weekTopSite(recap.topSite.host, recap.topSite.time > 0 ? fmt.duration(recap.topSite.time) : t.siteVisits(recap.topSite.visits))}</li>
    {/if}
    {#if recap.busiestDay}
      <li class="truncate">{t.weekBusiest(weekday.format(fromDayKey(recap.busiestDay.day)))}</li>
    {/if}
  </ul>
</section>
