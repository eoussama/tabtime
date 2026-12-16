<script lang="ts">
  import { Button } from "@/lib/components/ui/button";
  import * as Dialog from "@/lib/components/ui/dialog";
  import { Input } from "@/lib/components/ui/input";
  import { MAX_CUSTOM_MINUTES } from "@/lib/constants/settings.constant";
  import { MINUTE } from "@/lib/constants/time.constant";
  import { isValidSpan } from "@/lib/helpers/settings.helper";
  import { i18n } from "@/lib/state/settings.svelte";



  type TProps = {
    open: boolean;
    title: string;
    initial?: number;
    onsave: (ms: number) => void;
  };

  let { open = $bindable(), title, initial = 30 * MINUTE, onsave }: TProps = $props();

  let minutes = $state(30);

  const t = $derived(i18n.t);
  const valid = $derived(isValidSpan(minutes * MINUTE));

  $effect(() => {
    if (open) {
      minutes = Math.round(initial / MINUTE);
    }
  });

  function onsubmit(event: SubmitEvent): void {
    event.preventDefault();

    if (valid) {
      open = false;
      onsave(minutes * MINUTE);
    }
  }
</script>

<!-- A custom span of time in minutes, for a reminder or a daily limit. -->
<Dialog.Root bind:open>
  <Dialog.Content class="max-w-80">
    <Dialog.Header>
      <Dialog.Title>{title}</Dialog.Title>
      <Dialog.Description>{t.customHint}</Dialog.Description>
    </Dialog.Header>

    <form class="flex flex-col gap-4" {onsubmit}>
      <label class="flex flex-col gap-1.5">
        <span class="text-sm font-medium">{t.customMinutes}</span>
        <Input type="number" min={1} max={MAX_CUSTOM_MINUTES} step={1} bind:value={minutes} aria-invalid={!valid} />
      </label>

      <Dialog.Footer class="flex-row justify-end gap-2">
        <Button type="button" variant="outline" onclick={() => (open = false)}>{t.cancel}</Button>
        <Button type="submit" disabled={!valid}>{t.save}</Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>
