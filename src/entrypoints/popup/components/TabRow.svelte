<script lang="ts">
  import type { TAgeLevel } from "@/lib/helpers/duration.helper";
  import type { TTabView } from "@/lib/types/view.type";

  import XIcon from "@lucide/svelte/icons/x";

  import { Button } from "@/lib/components/ui/button";
  import * as Tooltip from "@/lib/components/ui/tooltip";
  import { getAgeLevel } from "@/lib/helpers/duration.helper";
  import { getTitle } from "@/lib/helpers/url.helper";
  import { fmt, i18n } from "@/lib/state/settings.svelte";
  import { cn } from "@/lib/utils";

  import { tooltip } from "../tooltip";
  import PageLine, { CHIP, TAG } from "./PageLine.svelte";



  type TProps = {
    tab: TTabView;
    index: number;
    now: number;
    selected: boolean;
    active: boolean;
    current: boolean;
    onopen: (tab: TTabView) => void;
    onclose: (tab: TTabView) => void;
    onhover: (index: number) => void;
  };

  const { tab, index, now, selected, active, current, onopen, onclose, onhover }: TProps = $props();

  // Older tabs get warmer colors, so long-forgotten ones stand out.
  const AGE_STYLES: Record<TAgeLevel, string> = {
    fresh: "bg-muted text-muted-foreground",
    hours: "bg-muted text-foreground",
    days: "bg-sky-500/10 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300",
    weeks: "bg-amber-500/15 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300",
  };


  const age = $derived(now - tab.openedAt);

  function onmousedown(event: MouseEvent): void {
    // A middle press starts autoscrolling on some systems, which swallows the click.
    if (event.button === 1) {
      event.preventDefault();
    }
  }

  function onauxclick(event: MouseEvent): void {
    if (event.button === 1) {
      event.preventDefault();
      onclose(tab);
    }
  }

  // The browser closes the popup when the active tab changes, so right-click switches like a click.
  function oncontextmenu(event: MouseEvent): void {
    event.preventDefault();
    onopen(tab);
  }
</script>

<li
  class="group flex items-center rounded-lg [contain-intrinsic-size:auto_48px] [content-visibility:auto] data-[selected=true]:bg-accent"
  data-selected={selected}
  data-active={active}
  data-index={index}
  onpointermove={() => onhover(index)}
>
  <button
    type="button"
    class="flex min-w-0 flex-1 items-center gap-3 rounded-lg py-2 ps-2.5 pe-1.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
    onclick={() => onopen(tab)}
    {onmousedown}
    {onauxclick}
    {oncontextmenu}
  >
    <PageLine title={tab.title} url={tab.url} host={tab.host} favicon={tab.favicon}>
      {#snippet tags()}
        {#if current}<span class="{TAG} bg-brand-soft text-brand-text">{i18n.t.tagCurrent}</span>{/if}
        {#if tab.pinned}<span class="{TAG} bg-muted text-muted-foreground">{i18n.t.tagPinned}</span>{/if}
        {#if tab.audible}<span class="{TAG} bg-muted text-muted-foreground">{i18n.t.tagPlaying}</span>{/if}
        {#if tab.discarded}<span class="{TAG} bg-muted text-muted-foreground">{i18n.t.tagSleeping}</span>{/if}
      {/snippet}
    </PageLine>

    <span class={cn(CHIP, AGE_STYLES[getAgeLevel(age)])}>
      {fmt.duration(age)}{tab.estimated ? "+" : ""}
    </span>
  </button>

  <!--
    Collapsed until the row is hovered or reached with the arrow keys, then it widens and pushes the age chip aside.
    The button only exists on that row, so long lists do not build one per tab.
  -->
  <div class="flex w-0 flex-none justify-start overflow-hidden transition-[width] duration-150 ease-out group-data-[active=true]:w-[34px] motion-reduce:transition-none">
    {#if active}
      <Tooltip.Trigger tether={tooltip} payload={i18n.t.closeTab} onclick={() => onclose(tab)}>
        {#snippet child({ props })}
          <Button
            {...props}
            variant="ghost"
            size="icon-sm"
            class="me-1.5 flex-none text-muted-foreground hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20"
            aria-label={i18n.t.closeTabNamed(getTitle(tab.title, tab.url, i18n.t.newTab))}
          >
            <XIcon />
          </Button>
        {/snippet}
      </Tooltip.Trigger>
    {/if}
  </div>
</li>
