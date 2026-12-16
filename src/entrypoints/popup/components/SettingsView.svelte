<script lang="ts">
  import type { TLimits, TThemeSetting } from "@/lib/types/settings.type";


  import { tryCatch } from "@eoussama/core";
  import ExternalLinkIcon from "@lucide/svelte/icons/external-link";
  import HeartIcon from "@lucide/svelte/icons/heart";
  import MonitorIcon from "@lucide/svelte/icons/monitor";
  import MoonIcon from "@lucide/svelte/icons/moon";
  import SunIcon from "@lucide/svelte/icons/sun";
  import TrashIcon from "@lucide/svelte/icons/trash-2";
  import { onMount } from "svelte";
  import { browser } from "wxt/browser";

  import { Button } from "@/lib/components/ui/button";
  import { Switch } from "@/lib/components/ui/switch";
  import * as ToggleGroup from "@/lib/components/ui/toggle-group";
  import * as Tooltip from "@/lib/components/ui/tooltip";
  import { BADGE_MODES, FORGOTTEN_CHOICES, IDLE_CHOICES, LIMIT_CHOICES, SLEEP_CHOICES, TAB_CAP_CHOICES, TIMELINE_CHOICES, WEEK_STARTS } from "@/lib/constants/settings.constant";
  import { DAY } from "@/lib/constants/time.constant";
  import { STORAGE_KEYS } from "@/lib/constants/tracking.constant";
  import { resolveWeekStart } from "@/lib/helpers/settings.helper";
  import { getDateFormat } from "@/lib/i18n/format";
  import { LANGUAGE_NAMES, LOCALES } from "@/lib/i18n/locales";
  import { COMMANDS, loadShortcuts, openShortcutSettings } from "@/lib/services/commands.service";
  import { readLimits, writeLimit } from "@/lib/services/settings.service";
  import { watchStorage } from "@/lib/services/snapshot.service";
  import { fmt, i18n, settings } from "@/lib/state/settings.svelte";

  import { tooltip } from "../tooltip";
  import ChoiceSelect from "./ChoiceSelect.svelte";
  import DataSection from "./DataSection.svelte";
  import Logo from "./Logo.svelte";
  import SettingRow from "./SettingRow.svelte";



  type TProps = {
    /**
     * @description
     * True on the settings page, which has room for backing up and restoring
     */
    page?: boolean;
  };

  const { page = false }: TProps = $props();

  const REPOSITORY = "https://github.com/eoussama/tabtime";
  const DONATE = "https://to.ouss.es/tip";
  const AUTHOR = "eoussama";

  const version = browser.runtime.getManifest().version;
  const t = $derived(i18n.t);

  // The sentence around the author link, wherever the language puts the name.
  const madeBy = $derived(t.madeBy.split("{author}"));

  const themes = $derived([
    { value: "light", label: t.themeLight, icon: SunIcon },
    { value: "dark", label: t.themeDark, icon: MoonIcon },
    { value: "system", label: t.themeSystem, icon: MonitorIcon },
  ] as const);

  const languages = $derived([
    { value: "system" as const, label: t.languageSystem(LANGUAGE_NAMES[settings.systemLocale]) },
    ...LOCALES.map(locale => ({ value: locale, label: LANGUAGE_NAMES[locale] })),
  ]);

  const links = $derived([
    { label: t.linkSource, href: REPOSITORY },
    { label: t.linkIssue, href: `${REPOSITORY}/issues/new/choose` },
    { label: t.linkPrivacy, href: `${REPOSITORY}/blob/main/PRIVACY.md` },
    { label: t.linkLicense, href: `${REPOSITORY}/blob/main/LICENSE` },
  ]);

  let limits = $state.raw<TLimits>({});
  let shortcuts = $state.raw<Array<{ name: string; keys: string }>>([]);

  // Weekday names, from a week of January 2026 that starts on Sunday the 4th.
  const weekdayName = (day: number): string => getDateFormat(i18n.locale, { weekday: "long" }).format(new Date(2026, 0, 4 + day));
  const weekStarts = $derived(WEEK_STARTS.map(value => ({
    value,
    label: value === "auto" ? t.weekAuto(weekdayName(resolveWeekStart("auto", i18n.locale))) : weekdayName(resolveWeekStart(value, i18n.locale)),
  })));

  const limitList = $derived(Object.entries(limits).sort(([a], [b]) => a.localeCompare(b)));

  // A limit set by hand stays in the list of choices next to the usual ones.
  function limitOptions(current: number): Array<{ value: number; label: string }> {
    const values = [...new Set([...LIMIT_CHOICES, current])].sort((a, b) => a - b);

    return values.map(value => ({ value, label: fmt.span(value) }));
  }

  function shortcutLabel(name: string): string {
    return name === COMMANDS.previousTab ? t.shortcutPrevious : t.shortcutOpen;
  }

  onMount(() => {
    void tryCatch(loadShortcuts()).then(([, next]) => (shortcuts = next ?? []));

    const load = async (): Promise<void> => {
      const [, next] = await tryCatch(readLimits());

      limits = next ?? {};
    };

    void load();

    return watchStorage((keys) => {
      if (keys.includes(STORAGE_KEYS.limits)) {
        void load();
      }
    });
  });

  function onTheme(value: string): void {
    // A toggle group allows deselecting; keep the current theme when that happens.
    if (value) {
      settings.setTheme(value as TThemeSetting);
    }
  }
</script>

<div class="flex flex-col gap-3 scroll-pane pt-3 pb-4">
  <section class="flex-none rounded-xl border bg-card px-3.5 py-2.5 shadow-xs" aria-labelledby="appearance-title">
    <h2 id="appearance-title" class="py-1 text-sm font-medium">{t.appearance}</h2>

    <SettingRow label={t.theme}>
      <ToggleGroup.Root type="single" variant="outline" size="sm" bind:value={() => settings.theme, onTheme} aria-label={t.theme}>
        {#each themes as theme (theme.value)}
          <ToggleGroup.Item value={theme.value} class="gap-1.5 px-2.5">
            <theme.icon />
            {theme.label}
          </ToggleGroup.Item>
        {/each}
      </ToggleGroup.Root>
    </SettingRow>

    <SettingRow label={t.language}>
      <ChoiceSelect value={settings.language} options={languages} label={t.language} onchange={value => settings.setLanguage(value)} class="w-48" />
    </SettingRow>
  </section>

  <section class="flex-none rounded-xl border bg-card px-3.5 py-2.5 shadow-xs" aria-labelledby="tabs-title">
    <h2 id="tabs-title" class="py-1 text-sm font-medium">{t.sectionTabs}</h2>

    <SettingRow label={t.settingForgotten} hint={t.settingForgottenHint}>
      <ChoiceSelect
        value={settings.current.forgottenAfter}
        options={FORGOTTEN_CHOICES.map(value => ({ value, label: fmt.span(value) }))}
        label={t.settingForgotten}
        onchange={value => settings.update({ forgottenAfter: value })}
      />
    </SettingRow>

    <SettingRow label={t.settingIgnoreHash} hint={t.settingIgnoreHashHint} id="setting-ignore-hash">
      <Switch id="setting-ignore-hash" checked={settings.current.ignoreHash} onCheckedChange={value => settings.update({ ignoreHash: value })} />
    </SettingRow>

    <SettingRow label={t.settingSleep} hint={t.settingSleepHint}>
      <ChoiceSelect
        value={settings.current.sleepAfter}
        options={SLEEP_CHOICES.map(value => ({ value, label: value === 0 ? t.never : fmt.span(value) }))}
        label={t.settingSleep}
        onchange={value => settings.update({ sleepAfter: value })}
      />
    </SettingRow>

    {#if settings.current.sleepAfter > 0}
      <SettingRow label={t.settingSleepPinned} id="setting-sleep-pinned">
        <Switch id="setting-sleep-pinned" checked={settings.current.sleepPinned} onCheckedChange={value => settings.update({ sleepPinned: value })} />
      </SettingRow>
    {/if}
  </section>

  <section class="flex-none rounded-xl border bg-card px-3.5 py-2.5 shadow-xs" aria-labelledby="time-title">
    <h2 id="time-title" class="py-1 text-sm font-medium">{t.sectionTime}</h2>

    <SettingRow label={t.settingIdle} hint={t.settingIdleHint}>
      <ChoiceSelect
        value={settings.current.idleAfter}
        options={IDLE_CHOICES.map(value => ({ value, label: fmt.span(value) }))}
        label={t.settingIdle}
        onchange={value => settings.update({ idleAfter: value })}
      />
    </SettingRow>

    <SettingRow label={t.settingCountAudible} hint={t.settingCountAudibleHint} id="setting-count-audible">
      <Switch id="setting-count-audible" checked={settings.current.countAudible} onCheckedChange={value => settings.update({ countAudible: value })} />
    </SettingRow>

    <SettingRow label={t.settingTimeline} hint={t.settingTimelineHint}>
      <ChoiceSelect
        value={settings.current.timelineDays}
        options={TIMELINE_CHOICES.map(value => ({ value, label: fmt.span(value * DAY) }))}
        label={t.settingTimeline}
        onchange={value => settings.update({ timelineDays: value })}
      />
    </SettingRow>

    <SettingRow label={t.settingWeekStart}>
      <ChoiceSelect value={settings.current.weekStart} options={weekStarts} label={t.settingWeekStart} onchange={value => settings.update({ weekStart: value })} class="w-48" />
    </SettingRow>
  </section>

  <section class="flex-none rounded-xl border bg-card px-3.5 py-2.5 shadow-xs" aria-labelledby="toolbar-title">
    <h2 id="toolbar-title" class="py-1 text-sm font-medium">{t.sectionToolbar}</h2>

    <SettingRow label={t.settingBadge} hint={t.settingBadgeHint}>
      <ChoiceSelect
        value={settings.current.badge}
        options={BADGE_MODES.map(value => ({ value, label: { age: t.badgeAge, today: t.badgeToday, count: t.badgeCount, off: t.badgeOff }[value] }))}
        label={t.settingBadge}
        onchange={value => settings.update({ badge: value })}
      />
    </SettingRow>

    <SettingRow label={t.settingTabCap} hint={t.settingTabCapHint}>
      <ChoiceSelect
        value={settings.current.tabCap}
        options={TAB_CAP_CHOICES.map(value => ({ value, label: value === 0 ? t.never : fmt.number(value) }))}
        label={t.settingTabCap}
        onchange={value => settings.update({ tabCap: value })}
      />
    </SettingRow>
  </section>

  <section class="flex-none rounded-xl border bg-card px-3.5 py-2.5 shadow-xs" aria-labelledby="limits-title">
    <h2 id="limits-title" class="py-1 text-sm font-medium">{t.sectionLimits}</h2>

    <SettingRow label={t.settingNotifications} hint={t.settingNotificationsHint} id="setting-notifications">
      <Switch id="setting-notifications" checked={settings.current.notifications} onCheckedChange={value => settings.update({ notifications: value })} />
    </SettingRow>

    <h3 class="pt-2 pb-1 text-xs font-medium text-muted-foreground">{t.limitsTitle}</h3>
    {#if limitList.length === 0}
      <p class="pb-2 text-xs text-muted-foreground">{t.limitsEmpty}</p>
    {:else}
      <ul class="m-0 list-none p-0">
        {#each limitList as [host, limit] (host)}
          <li class="flex items-center justify-between gap-2 py-1.5">
            <span class="min-w-0 truncate" dir="ltr">{host}</span>
            <span class="flex flex-none items-center gap-1">
              <ChoiceSelect value={limit} options={limitOptions(limit)} label={t.dailyLimitFor(host)} onchange={value => void writeLimit(host, value)} class="w-36" />
              <Tooltip.Trigger tether={tooltip} payload={t.limitRemove} onclick={() => void writeLimit(host, null)}>
                {#snippet child({ props })}
                  <Button {...props} variant="ghost" size="icon-sm" class="text-muted-foreground hover:text-destructive" aria-label={t.removeLimitNamed(host)}>
                    <TrashIcon />
                  </Button>
                {/snippet}
              </Tooltip.Trigger>
            </span>
          </li>
        {/each}
      </ul>
    {/if}
  </section>

  <section class="flex-none rounded-xl border bg-card px-3.5 py-2.5 shadow-xs" aria-labelledby="shortcuts-title">
    <h2 id="shortcuts-title" class="py-1 text-sm font-medium">{t.sectionShortcuts}</h2>

    <ul class="m-0 list-none p-0">
      {#each shortcuts as shortcut (shortcut.name)}
        <li class="flex items-center justify-between gap-3 py-1.5">
          <span>{shortcutLabel(shortcut.name)}</span>
          {#if shortcut.keys}
            <kbd class="rounded border bg-muted px-1.5 font-sans text-xs leading-5" dir="ltr">{shortcut.keys}</kbd>
          {:else}
            <span class="text-xs text-muted-foreground">{t.shortcutNone}</span>
          {/if}
        </li>
      {/each}
    </ul>

    <div class="flex items-center justify-between gap-3 py-2">
      <p class="text-xs text-muted-foreground">{t.shortcutsHint}</p>
      <Button variant="outline" size="sm" class="flex-none" onclick={() => void openShortcutSettings()}>{t.shortcutsChange}</Button>
    </div>
  </section>

  <DataSection {page} />

  <section class="flex-none rounded-xl border bg-card p-3.5 shadow-xs" aria-labelledby="about-title">
    <h2 id="about-title" class="sr-only">{t.about}</h2>

    <div class="flex items-center gap-3">
      <Logo size={40} />
      <div class="min-w-0">
        <p class="font-semibold">TabTime</p>
        <p class="text-xs text-muted-foreground">{t.version(version)}</p>
      </div>
    </div>

    <p class="mt-3 text-muted-foreground">{t.description}</p>

    <ul class="mt-3 flex flex-wrap gap-1.5">
      <li>
        <a
          href={DONATE}
          target="_blank"
          rel="noreferrer"
          class="flex items-center gap-1.5 rounded-lg border border-brand/40 bg-brand-soft px-2.5 py-1.5 text-sm font-medium text-brand-text hover:bg-brand/20 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          <HeartIcon class="size-3.5 flex-none" />
          <span>{t.linkDonate}</span>
        </a>
      </li>
      {#each links as link (link.href)}
        <li>
          <a
            href={link.href}
            target="_blank"
            rel="noreferrer"
            class="flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-sm hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <span>{link.label}</span>
            <ExternalLinkIcon class="size-3.5 flex-none text-muted-foreground rtl:-scale-x-100" />
          </a>
        </li>
      {/each}
    </ul>

    <p class="mt-3 text-xs text-muted-foreground">
      {madeBy[0]}<a href="https://github.com/{AUTHOR}" target="_blank" rel="noreferrer" class="font-medium text-foreground hover:underline">{AUTHOR}</a>{madeBy[1]}
    </p>

    {#if i18n.locale !== "en"}
      <p class="mt-2 text-xs text-muted-foreground">{t.translationsNote}</p>
    {/if}
  </section>
</div>
