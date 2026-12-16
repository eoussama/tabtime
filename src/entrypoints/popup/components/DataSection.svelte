<script lang="ts">
  import type { TNullable } from "@eoussama/core";

  import type { TBackupData } from "@/lib/helpers/backup.helper";

  import { tryCatch } from "@eoussama/core";
  import { browser } from "wxt/browser";

  import { Button } from "@/lib/components/ui/button";
  import { parseBackup } from "@/lib/helpers/backup.helper";
  import { toDayKey } from "@/lib/helpers/date.helper";
  import { createBackup, createCsv, restoreBackup } from "@/lib/services/backup.service";
  import { i18n } from "@/lib/state/settings.svelte";



  type TProps = {
    /**
     * @description
     * True on the settings page. The popup closes when a file picker opens, so it only links there.
     */
    page: boolean;
  };

  const { page }: TProps = $props();

  let input = $state<HTMLInputElement>();
  let pending = $state<TNullable<TBackupData>>(null);
  let status = $state("");

  const t = $derived(i18n.t);

  function download(name: string, type: string, text: string): void {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const link = Object.assign(document.createElement("a"), { href: url, download: name });

    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function exportJson(): Promise<void> {
    const backup = await createBackup();

    download(`tabtime-${toDayKey(Date.now())}.json`, "application/json", JSON.stringify(backup, null, 2));
  }

  async function exportCsv(): Promise<void> {
    download(`tabtime-sites-${toDayKey(Date.now())}.csv`, "text/csv", await createCsv());
  }

  async function onfile(): Promise<void> {
    const file = input?.files?.[0];

    status = "";
    pending = null;

    if (!file) {
      return;
    }

    const [error, text] = await tryCatch(file.text());
    const data = error ? null : parseBackup(text);

    if (!data) {
      status = t.importInvalid;
    }

    pending = data;

    // The same file can be picked again after cancelling.
    if (input) {
      input.value = "";
    }
  }

  async function replace(): Promise<void> {
    if (!pending) {
      return;
    }

    status = (await restoreBackup(pending)) ? t.importDone : t.importFailed;
    pending = null;
  }
</script>

<section class="flex-none rounded-xl border bg-card px-3.5 py-2.5 shadow-xs" aria-labelledby="data-title">
  <h2 id="data-title" class="py-1 text-sm font-medium">{t.sectionData}</h2>
  <p class="pb-2 text-xs text-muted-foreground">{t.dataHint}</p>

  {#if page}
    <div class="flex flex-wrap gap-2 pb-2">
      <Button variant="outline" size="sm" onclick={() => void exportJson()}>{t.exportJson}</Button>
      <Button variant="outline" size="sm" onclick={() => void exportCsv()}>{t.exportCsv}</Button>
      <Button variant="outline" size="sm" onclick={() => input?.click()}>{t.importFile}</Button>
      <input bind:this={input} type="file" accept=".json,application/json" class="hidden" onchange={() => void onfile()} />
    </div>

    {#if pending}
      <div class="mb-2 flex flex-col gap-2 rounded-lg bg-muted p-2.5 text-xs">
        <p>{t.importConfirm(Object.keys(pending.activity).length, pending.sites.length)}</p>
        <div class="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onclick={() => (pending = null)}>{t.cancel}</Button>
          <Button variant="destructive" size="sm" onclick={() => void replace()}>{t.importReplace}</Button>
        </div>
      </div>
    {/if}

    {#if status}
      <p class="pb-2 text-xs" role="status">{status}</p>
    {/if}
  {:else}
    <div class="pb-2">
      <Button variant="outline" size="sm" onclick={() => void browser.runtime.openOptionsPage()}>{t.dataOpenPage}</Button>
    </div>
  {/if}
</section>
