<script lang="ts">
  import type { TNullable } from "@eoussama/core";

  import type { TSite } from "@/lib/types/activity.type";
  import type { TRanking } from "@/lib/types/view.type";

  import * as Tooltip from "@/lib/components/ui/tooltip";
  import { fmt, i18n } from "@/lib/state/settings.svelte";

  import { tooltip } from "../tooltip";
  import Favicon from "./Favicon.svelte";



  type TProps = {
    sites: Array<TSite>;
    ranking: TRanking;
    selected: TNullable<string>;
    favicons: Readonly<Record<string, string>>;
    onselect: (host: string) => void;
  };

  const { sites, ranking, selected, favicons, onselect }: TProps = $props();


  const top = $derived(
    sites
      .filter(site => site[ranking] > 0)
      .sort((a, b) => b[ranking] - a[ranking] || b.lastSeenAt - a.lastSeenAt)
      .slice(0, 8),
  );

  const max = $derived(Math.max(1, top[0]?.[ranking] ?? 1));
</script>

{#if top.length === 0}
  <p class="p-2 text-muted-foreground">{i18n.t.noSites}</p>
{:else}
  <ol class="m-0 list-none p-0">
    {#each top as site (site.host)}
      {@const count = ranking === "visits" ? i18n.t.siteVisits(site.visits) : i18n.t.siteOpened(site.opened)}
      <li>
        <Tooltip.Trigger
          tether={tooltip}
          payload={selected === site.host ? i18n.t.showAllSites(count) : i18n.t.showSite(count, site.host)}
          class="grid w-full grid-cols-[16px_minmax(0,1fr)_96px_44px] items-center gap-3 rounded-lg px-2 py-1.5 text-start hover:bg-accent aria-pressed:bg-accent aria-pressed:font-medium"
          aria-pressed={selected === site.host}
          onclick={() => onselect(site.host)}
        >
          <Favicon src={site.favicon ?? favicons[site.host] ?? null} label={site.host} />
          <span class="truncate text-start" dir="ltr">{site.host}</span>
          <span class="h-1.5 overflow-hidden rounded-full bg-muted">
            <span class="block h-full rounded-full bg-brand" style:width="{(site[ranking] / max) * 100}%"></span>
          </span>
          <span class="text-end text-xs text-muted-foreground tabular-nums">{fmt.number(site[ranking])}</span>
        </Tooltip.Trigger>
      </li>
    {/each}
  </ol>
{/if}
