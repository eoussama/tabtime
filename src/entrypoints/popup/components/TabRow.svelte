<script lang="ts">
  import type { Snippet } from "svelte";

  import type { TAgeLevel } from "@/lib/helpers/duration.helper";
  import type { TTabView } from "@/lib/types/view.type";

  import BellIcon from "@lucide/svelte/icons/bell";
  import EllipsisIcon from "@lucide/svelte/icons/ellipsis";
  import LockIcon from "@lucide/svelte/icons/lock";
  import XIcon from "@lucide/svelte/icons/x";
  import { tick } from "svelte";

  import { Button } from "@/lib/components/ui/button";
  import * as DropdownMenu from "@/lib/components/ui/dropdown-menu";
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
    onmenu: (tab: TTabView, open: boolean) => void;
    menu: Snippet<[TTabView]>;
  };

  const { tab, index, now, selected, active, current, onopen, onclose, onhover, onmenu, menu }: TProps = $props();

  // Older tabs get warmer colors, so long-forgotten ones stand out.
  const AGE_STYLES: Record<TAgeLevel, string> = {
    fresh: "bg-muted text-muted-foreground",
    hours: "bg-muted text-foreground",
    days: "bg-sky-500/10 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300",
    weeks: "bg-amber-500/15 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300",
  };

  // Each action button is 28px wide, with a 6px gap after the last one.
  const BUTTON_WIDTH = 30;

  const t = $derived(i18n.t);
  const age = $derived(now - tab.openedAt);
  const name = $derived(getTitle(tab.title, tab.url, t.newTab));
  const width = $derived(active ? (tab.kept ? 1 : 2) * BUTTON_WIDTH + 4 : 0);

  let menuOpen = $state(false);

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

  // Right-click opens the row's own menu, in place of the browser's, which would close the popup.
  async function oncontextmenu(event: MouseEvent): Promise<void> {
    event.preventDefault();
    onhover(index);
    onmenu(tab, true);
    // The menu only exists on the active row, so it opens once the row has become active.
    await tick();
    menuOpen = true;
  }

  function onOpenChange(open: boolean): void {
    menuOpen = open;
    onmenu(tab, open);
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
        {#if current}<span class="{TAG} bg-brand-soft text-brand-text">{t.tagCurrent}</span>{/if}
        {#if tab.kept}
          <span class="{TAG} inline-flex items-center gap-0.5 bg-muted text-muted-foreground"><LockIcon class="size-2.5" />{t.tagKept}</span>
        {/if}
        {#if tab.pinned}<span class="{TAG} bg-muted text-muted-foreground">{t.tagPinned}</span>{/if}
        {#if tab.audible}<span class="{TAG} bg-muted text-muted-foreground">{t.tagPlaying}</span>{/if}
        {#if tab.discarded}<span class="{TAG} bg-muted text-muted-foreground">{t.tagSleeping}</span>{/if}
        {#if tab.reminderAt !== null}
          <span class="{TAG} inline-flex items-center gap-0.5 bg-muted text-muted-foreground"><BellIcon class="size-2.5" />{t.tagReminder(fmt.compact(Math.max(0, tab.reminderAt - now)))}</span>
        {/if}
      {/snippet}
    </PageLine>

    <span class={cn(CHIP, AGE_STYLES[getAgeLevel(age)])}>
      {fmt.duration(age)}{tab.estimated ? "+" : ""}
    </span>
  </button>

  <!--
    Collapsed until the row is hovered or reached with the arrow keys, then it widens and pushes the age chip aside.
    The buttons only exist on that row, so long lists do not build them for every tab.
  -->
  <div class="flex flex-none items-center justify-end gap-0.5 overflow-hidden pe-1.5 transition-[width] duration-150 ease-out motion-reduce:transition-none" style:width="{width}px">
    {#if active}
      <DropdownMenu.Root bind:open={() => menuOpen, onOpenChange}>
        <Tooltip.Trigger tether={tooltip} payload={t.moreActions}>
          {#snippet child({ props: tooltipProps })}
            <DropdownMenu.Trigger {...tooltipProps}>
              {#snippet child({ props })}
                <Button {...props} variant="ghost" size="icon-sm" class="flex-none text-muted-foreground" aria-label={t.tabActions(name)}>
                  <EllipsisIcon />
                </Button>
              {/snippet}
            </DropdownMenu.Trigger>
          {/snippet}
        </Tooltip.Trigger>
        <DropdownMenu.Content align="end" class="w-auto max-w-60 min-w-44">
          {@render menu(tab)}
        </DropdownMenu.Content>
      </DropdownMenu.Root>

      {#if !tab.kept}
        <Tooltip.Trigger tether={tooltip} payload={t.closeTab} onclick={() => onclose(tab)}>
          {#snippet child({ props })}
            <Button
              {...props}
              variant="ghost"
              size="icon-sm"
              class="flex-none text-muted-foreground hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20"
              aria-label={t.closeTabNamed(name)}
            >
              <XIcon />
            </Button>
          {/snippet}
        </Tooltip.Trigger>
      {/if}
    {/if}
  </div>
</li>
