<script lang="ts">
  import type { TNullable } from "@eoussama/core";



  type TProps = {
    src: TNullable<string>;
    label: string;
    size?: number;
  };

  const { src, label, size = 16 }: TProps = $props();

  // The icon that failed to load, so a row whose icon changes tries the new one.
  let broken = $state<TNullable<string>>(null);

  const letter = $derived((label.trim()[0] ?? "?").toUpperCase());
  const hue = $derived([...label].reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 360, 7));
</script>

{#if src && src !== broken}
  <img
    class="block flex-none rounded object-contain"
    {src}
    alt=""
    width={size}
    height={size}
    decoding="async"
    loading="lazy"
    referrerpolicy="no-referrer"
    onerror={() => (broken = src)}
  />
{:else}
  <!-- A colored letter when the site has no icon, its hue derived from the name so it stays the same. -->
  <span
    class="grid flex-none place-items-center rounded bg-[hsl(var(--hue)_70%_92%)] leading-none font-bold text-[hsl(var(--hue)_55%_32%)] dark:bg-[hsl(var(--hue)_35%_24%)] dark:text-[hsl(var(--hue)_80%_82%)]"
    style:--hue={hue}
    style:width="{size}px"
    style:height="{size}px"
    style:font-size="{Math.round(size * 0.62)}px"
    aria-hidden="true"
  >
    {letter}
  </span>
{/if}
