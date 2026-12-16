<script lang="ts">
  import { i18n } from "@/lib/state/settings.svelte";

  import Brand from "../popup/components/Brand.svelte";
  import SettingsView from "../popup/components/SettingsView.svelte";
</script>

<svelte:head>
  <title>TabTime · {i18n.t.settings}</title>
</svelte:head>

<main class="mx-auto flex max-w-xl flex-col py-4">
  <header class="flex items-center gap-2 px-4 pb-1">
    <Brand />
    <span class="text-muted-foreground">·</span>
    <span class="text-base text-muted-foreground">{i18n.t.settings}</span>
  </header>
  <SettingsView page />
</main>
