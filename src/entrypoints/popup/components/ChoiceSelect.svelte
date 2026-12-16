<script lang="ts" generics="T extends string | number">
  import * as Select from "@/lib/components/ui/select";
  import { cn } from "@/lib/utils";



  type TProps = {
    value: T;
    options: ReadonlyArray<{ value: T; label: string }>;
    label: string;
    onchange: (value: T) => void;
    class?: string;
  };

  const { value, options, label, onchange, class: className }: TProps = $props();

  const selected = $derived(options.find(option => option.value === value));

  // The select works with strings; numbers go back to numbers through the option list.
  function onValueChange(next: string): void {
    const option = options.find(item => String(item.value) === next);

    if (option) {
      onchange(option.value);
    }
  }
</script>

<Select.Root type="single" value={String(value)} {onValueChange}>
  <Select.Trigger class={cn("w-44", className)} aria-label={label}>
    <span class="truncate">{selected?.label}</span>
  </Select.Trigger>
  <Select.Content align="end">
    {#each options as option (option.value)}
      <Select.Item value={String(option.value)} label={option.label} />
    {/each}
  </Select.Content>
</Select.Root>
