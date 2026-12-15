<script lang="ts">
  import type { TNullable } from "@eoussama/core";

  import type { TPopupView, TSnapshot } from "@/lib/types/view.type";

  import { tryCatch } from "@eoussama/core";
  import SettingsIcon from "@lucide/svelte/icons/settings";
  import { onMount } from "svelte";

  import { Button } from "@/lib/components/ui/button";
  import * as Tabs from "@/lib/components/ui/tabs";
  import * as Tooltip from "@/lib/components/ui/tooltip";
  import { isSearchShortcut } from "@/lib/helpers/keyboard.helper";
  import { readPreference, writePreference } from "@/lib/helpers/preference.helper";
  import { loadSnapshot, watchStorage } from "@/lib/services/snapshot.service";
  import { i18n } from "@/lib/state/settings.svelte";
  import { cn } from "@/lib/utils";

  import ActivityView from "./components/ActivityView.svelte";
  import ClosedView from "./components/ClosedView.svelte";
  import Logo from "./components/Logo.svelte";
  import SettingsView from "./components/SettingsView.svelte";
  import TabsView from "./components/TabsView.svelte";
  import Toast from "./components/Toast.svelte";
  import { tooltip } from "./tooltip";



  const VIEWS = ["tabs", "closed", "activity"] as const; // The popup reopens on the last of these; never on Settings.

  let view = $state<TPopupView>(readPreference("view", VIEWS, "tabs"));
  let previous = $state<TPopupView>("tabs");
  // Replaced as a whole on every refresh, so deep reactivity would only add overhead.
  let snapshot = $state.raw<TNullable<TSnapshot>>(null);
  let failed = $state(false);
  let now = $state(Date.now());

  const labels = $derived({ tabs: i18n.t.viewTabs, closed: i18n.t.viewClosed, activity: i18n.t.viewActivity });

  async function refresh(): Promise<void> {
    const [error, next] = await tryCatch(loadSnapshot());

    if (error) {
      console.error("[Tab Time] loading failed:", error);
      failed = true;

      return;
    }

    now = Date.now();
    snapshot = next;
  }

  function onValueChange(next: string): void {
    if (next !== "settings") {
      writePreference("view", next);
    }
  }

  function toggleSettings(): void {
    if (view === "settings") {
      view = previous;
    }
    else {
      previous = view;
      view = "settings";
    }
  }

  // The search lives in the Tabs view, which focuses it when it opens.
  function onwindowkeydown(event: KeyboardEvent): void {
    if (view !== "tabs" && isSearchShortcut(event)) {
      event.preventDefault();
      view = "tabs";
      onValueChange(view);
    }
  }

  onMount(() => {
    void refresh();

    const timer = setInterval(() => {
      now = Date.now();
    }, 1000);

    let pending: ReturnType<typeof setTimeout> | undefined;

    const stop = watchStorage(() => {
      clearTimeout(pending);
      pending = setTimeout(refresh, 120);
    });

    return () => {
      clearInterval(timer);
      clearTimeout(pending);
      stop();
    };
  });
</script>

<svelte:window onkeydown={onwindowkeydown} />

<Tooltip.Provider delayDuration={350} skipDelayDuration={250}>
  <Tabs.Root bind:value={view} {onValueChange} class="relative h-full gap-0">
    <header class="flex flex-none items-center gap-2 border-b px-4 py-2.5">
      <div class="flex min-w-0 flex-1 items-center gap-2 text-base font-bold tracking-tight">
        <Logo size={24} />
        <span class="truncate">Tab Time</span>
      </div>

      <Tabs.List class="p-1 group-data-horizontal/tabs:h-9">
        {#each VIEWS as item (item)}
          <Tabs.Trigger value={item} class="px-2.5">{labels[item]}</Tabs.Trigger>
        {/each}
      </Tabs.List>

      <Tooltip.Trigger tether={tooltip} payload={i18n.t.settings} onclick={toggleSettings}>
        {#snippet child({ props })}
          <Button
            {...props}
            variant="ghost"
            size="icon"
            class={cn("text-muted-foreground", view === "settings" && "bg-muted text-foreground")}
            aria-label={i18n.t.settings}
            aria-pressed={view === "settings"}
          >
            <SettingsIcon />
          </Button>
        {/snippet}
      </Tooltip.Trigger>
    </header>

    {#if view === "settings"}
      <Tabs.Content value="settings" class="flex min-h-0 flex-col">
        <SettingsView />
      </Tabs.Content>
    {:else if failed}
      <p class="p-8 text-center text-muted-foreground">{i18n.t.loadFailed}</p>
    {:else if snapshot}
      <Tabs.Content value="tabs" class="flex min-h-0 flex-col">
        {#if view === "tabs"}
          <TabsView {snapshot} {now} />
        {/if}
      </Tabs.Content>

      <Tabs.Content value="closed" class="flex min-h-0 flex-col">
        {#if view === "closed"}
          <ClosedView {now} />
        {/if}
      </Tabs.Content>

      <Tabs.Content value="activity" class="flex min-h-0 flex-col">
        {#if view === "activity"}
          <ActivityView {snapshot} {now} onchange={refresh} />
        {/if}
      </Tabs.Content>
    {/if}

    <Toast />
  </Tabs.Root>

  <Tooltip.Root tether={tooltip}>
    {#snippet children({ payload })}
      <Tooltip.Content side="top" sideOffset={6} class="max-w-72">{payload}</Tooltip.Content>
    {/snippet}
  </Tooltip.Root>
</Tooltip.Provider>
