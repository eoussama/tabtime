<script lang="ts">
  import type { Snippet } from "svelte";



  type TProps = {
    label: string;
    hint?: string;
    id?: string;
    children: Snippet;
  };

  const { label, hint, id, children }: TProps = $props();
</script>

<!-- One setting: what it is on the start side, its control on the end side. -->
<div class="flex items-center justify-between gap-3 py-2">
  <div class="flex min-w-0 flex-col gap-0.5">
    {#if id}
      <label for={id} class="cursor-pointer">{label}</label>
    {:else}
      <span>{label}</span>
    {/if}
    {#if hint}
      <span class="text-xs text-muted-foreground">{hint}</span>
    {/if}
  </div>
  <div class="flex flex-none items-center">
    {@render children()}
  </div>
</div>
