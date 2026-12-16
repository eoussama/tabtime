<script lang="ts" generics="T extends string">
  import { fmt } from "@/lib/state/settings.svelte";
  import { cn } from "@/lib/utils";



  type TProps = {
    value: T;
    items: ReadonlyArray<{ value: T; label: string; count: number }>;
    label: string;
    onchange: (value: T) => void;
  };

  const { value, items, label, onchange }: TProps = $props();

  // Filters with nothing in them stay out of the way, unless they are the one in use.
  const shown = $derived(items.filter((item, index) => index === 0 || item.count > 0 || item.value === value));
</script>

<!-- A row of filters that scrolls sideways when it does not fit. -->
<div class="flex flex-none gap-1.5 overflow-x-auto px-4 pb-2 [scrollbar-width:none]" role="group" aria-label={label}>
  {#each shown as item (item.value)}
    <button
      type="button"
      aria-pressed={item.value === value}
      class={cn(
        "inline-flex h-7 flex-none items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
        item.value === value ? "border-foreground bg-foreground text-background" : "text-muted-foreground hover:bg-accent hover:text-foreground",
      )}
      onclick={() => onchange(item.value)}
    >
      {item.label}
      <span class={cn("tabular-nums", item.value === value ? "opacity-70" : "text-muted-foreground")}>{fmt.number(item.count)}</span>
    </button>
  {/each}
</div>
