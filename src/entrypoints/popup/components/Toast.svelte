<script lang="ts">
  import { Button } from "@/lib/components/ui/button";

  import { toast } from "../toast.svelte";
</script>

<div class="pointer-events-none absolute inset-x-0 bottom-12 z-40 flex justify-center px-4" role="status" aria-live="polite">
  {#if toast.current}
    {#key toast.current.id}
      <div class="pointer-events-auto flex max-w-full animate-in items-center gap-3 rounded-lg border bg-popover py-1.5 ps-3 pe-1.5 text-popover-foreground shadow-lg fade-in-0 slide-in-from-bottom-2">
        <span class="min-w-0 truncate rtl:text-right" dir="auto">{toast.current.message}</span>
        {#if toast.current.action}
          <Button variant="secondary" size="sm" onclick={() => toast.act()}>
            {toast.current.action.label}
          </Button>
        {/if}
      </div>
    {/key}
  {/if}
</div>
