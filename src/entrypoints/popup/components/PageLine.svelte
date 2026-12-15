<script lang="ts" module>
  // A small label beside the address, rounded like the chip.
  export const TAG = "flex-none rounded-md px-1.5 text-[11px] leading-4 font-medium";

  // The chip at the end of a row, as tall as the small icon buttons so they line up.
  export const CHIP = "inline-flex h-7 flex-none items-center rounded-md px-2 text-xs font-medium whitespace-nowrap tabular-nums";
</script>

<script lang="ts">
  import type { TNullable } from "@eoussama/core";
  import type { Snippet } from "svelte";

  import { getDisplayUrl, getTitle } from "@/lib/helpers/url.helper";
  import { i18n } from "@/lib/state/settings.svelte";

  import Favicon from "./Favicon.svelte";



  type TProps = {
    title: string;
    url: string;
    host: TNullable<string>;
    favicon: TNullable<string>;
    tags?: Snippet;
  };

  const { title, url, host, favicon, tags }: TProps = $props();

  const name = $derived(getTitle(title, url, i18n.t.newTab));
</script>

<!-- The page part of a tab row: icon, title, and the address with optional tags, shared by the open and closed tab lists. -->
<Favicon src={favicon} label={host ?? name} />

<span class="flex min-w-0 flex-1 flex-col gap-0.5">
  <span class="truncate leading-5 font-medium" dir="auto">{name}</span>
  <!-- The tags sit beside the truncated URL rather than inside it, so they are never cut off. -->
  <span class="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
    <span class="truncate" dir="ltr">{getDisplayUrl(url)}</span>
    {@render tags?.()}
  </span>
</span>
