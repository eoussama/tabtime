<script lang="ts">
  import SearchIcon from "@lucide/svelte/icons/search";

  import { Input } from "@/lib/components/ui/input";



  type TProps = {
    value: string;
    ref?: HTMLInputElement | null;
    placeholder: string;
    label: string;
    oninput: () => void;
    onkeydown: (event: KeyboardEvent) => void;
  };

  let { value = $bindable(), ref = $bindable(null), placeholder, label, oninput, onkeydown }: TProps = $props();
</script>

<!-- The search field of the tab lists, with a hint that / jumps to it. -->
<div class="relative min-w-0 flex-1">
  <SearchIcon class="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
  <Input
    bind:ref
    bind:value
    type="search"
    class="peer h-9 ps-8 pe-8 text-sm [&::-webkit-search-cancel-button]:hidden"
    {placeholder}
    aria-label={label}
    spellcheck="false"
    autocomplete="off"
    {oninput}
    {onkeydown}
  />
  {#if !value}
    <kbd class="pointer-events-none absolute end-2 top-1/2 -translate-y-1/2 rounded border bg-muted px-1.5 font-sans text-[11px] leading-4 text-muted-foreground peer-focus:hidden">/</kbd>
  {/if}
</div>
