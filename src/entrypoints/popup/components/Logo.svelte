<script lang="ts">
  const { size = 24 }: { size?: number } = $props();

  // The logo can appear more than once on a page, and each gradient needs its own id.
  const uid = $props.id();
  const gradient = `logo-background-${uid}`;

  // Heatmap tiles as [column, row, color], the brightest ones spell a T.
  const TILES: ReadonlyArray<[number, number, string]> = [
    [0, 0, "#4ade80"],
    [1, 0, "#4ade80"],
    [2, 0, "#4ade80"],
    [0, 1, "#1f4d36"],
    [1, 1, "#4ade80"],
    [2, 1, "#2b7a4b"],
    [0, 2, "#2b7a4b"],
    [1, 2, "#4ade80"],
    [2, 2, "#1f4d36"],
  ];
</script>

<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width={size} height={size} aria-hidden="true">
  <defs>
    <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#1e293b" />
      <stop offset="1" stop-color="#0f172a" />
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="28" fill="url(#{gradient})" />
  {#each TILES as [column, row, color] (`${column}-${row}`)}
    <rect x={16 + column * 34} y={16 + row * 34} width="28" height="28" rx="7" fill={color} />
  {/each}
</svg>
