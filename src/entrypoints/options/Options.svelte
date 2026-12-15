<script lang="ts">
  import { i18n } from "@/lib/state/settings.svelte";

  import Logo from "../popup/components/Logo.svelte";
  import SettingsView from "../popup/components/SettingsView.svelte";
</script>

<svelte:head>
  <title>Tab Time · {i18n.t.settings}</title>
</svelte:head>

<main class="mx-auto flex max-w-xl flex-col py-4">
  <header class="flex items-center gap-2 px-4 pb-1 text-base font-bold tracking-tight">
    <Logo size={24} />
    <span>Tab Time</span>
    <span class="text-muted-foreground">·</span>
    <span class="font-normal text-muted-foreground">{i18n.t.settings}</span>
  </header>
  <SettingsView />
</main>
