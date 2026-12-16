<script lang="ts">
  import type { Snippet } from "svelte";

  import KeyboardIcon from "@lucide/svelte/icons/keyboard";
  import { browser } from "wxt/browser";

  import { i18n } from "@/lib/state/settings.svelte";



  type TProps = {
    /**
     * @description
     * The mouse and keyboard hints shown over the icon
     */
    hints: Snippet;
  };

  const { hints }: TProps = $props();

  const version = browser.runtime.getManifest().version;
  const t = $derived(i18n.t);
</script>

<!-- The version on the start side, and on the end side an icon that shows the hints while it is hovered or focused. -->
<footer class="flex h-8 flex-none items-center justify-between gap-3 border-t px-4 text-[11px] text-muted-foreground">
  <span class="truncate">{t.version(version)}</span>

  <div class="group relative flex-none">
    <button
      type="button"
      class="flex size-6 cursor-pointer items-center justify-center rounded-md outline-none hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
      aria-label={t.hintsLabel}
      aria-describedby="footer-hints"
    >
      <KeyboardIcon class="size-4" />
    </button>

    <div
      id="footer-hints"
      role="tooltip"
      class="pointer-events-none absolute end-0 bottom-full z-50 mb-1.5 flex w-max max-w-72 flex-col gap-1.5 rounded-lg bg-popover p-2.5 text-popover-foreground opacity-0 shadow-md ring-1 ring-foreground/10 transition-opacity duration-100 group-focus-within:opacity-100 group-hover:opacity-100 motion-reduce:transition-none"
    >
      {@render hints()}
    </div>
  </div>
</footer>
