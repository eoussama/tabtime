<script lang="ts">
  import * as Tooltip from "@/lib/components/ui/tooltip";
  import { i18n } from "@/lib/state/settings.svelte";

  import Brand from "../popup/components/Brand.svelte";
  import SettingsView from "../popup/components/SettingsView.svelte";
  import { tooltip } from "../popup/tooltip";
</script>

<svelte:head>
  <title>TabTime · {i18n.t.settings}</title>
</svelte:head>

<Tooltip.Provider delayDuration={350} skipDelayDuration={250}>
  <main class="mx-auto flex max-w-xl flex-col py-4">
    <header class="flex items-center gap-2 px-4 pb-1">
      <Brand />
      <span class="text-muted-foreground">·</span>
      <span class="text-base text-muted-foreground">{i18n.t.settings}</span>
    </header>
    <SettingsView page />
  </main>

  <Tooltip.Root tether={tooltip}>
    {#snippet children({ payload })}
      <Tooltip.Content side="top" sideOffset={6} class="max-w-72">{payload}</Tooltip.Content>
    {/snippet}
  </Tooltip.Root>
</Tooltip.Provider>
