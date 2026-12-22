# Privacy Policy

TabTime is built to keep your browsing data on your device.

## What TabTime stores

To show how long your tabs have been open and how you browse, TabTime stores the following in the extension's local storage:

- For each open tab: its address, its position, when it was opened, when you last switched to it, how many times you did, and whether you chose to keep it open.
- For each website you open, by host name only (for example `github.com`): how many times you opened it and switched to it, and how long it was in front of you, per day, and its icon address.
- For the last year: how many sites you opened, tabs you switched to and time you spent on sites, and the most tabs you had open at once, per day.
- For the last 30 days, or as long as you choose in the settings: a timeline of each day, made of the host names of the sites in front of you and when each stretch started and ended.
- The site in front of you right now, and since when, so time keeps counting while the extension sleeps.
- For up to 25 tabs you closed in the last day: the same details as an open tab, so reopening one brings back its age.
- For the tabs of a window you closed, or of the browser when it quit: the same details, until a few minutes after the window is closed or the browser starts again, so restored tabs get their age back.
- The daily time limits you set, by host name, and the day each one was last reached, so it is only announced once.
- Your reminders, as browser alarms that hold the tab they are for and when they are due. They are dropped when the browser restarts.
- Your settings, and the view and sort order the popup opens with.

TabTime does not store page titles, page contents, form data, cookies or anything typed into pages. Notifications for reminders show the tab's title, read from the browser at that moment.

## What TabTime does not do

- It does not send your data anywhere. The only network activity is the popup showing site icons, which your browser loads from the sites themselves, usually from its cache, without a referrer.
- It does not use analytics, tracking or advertising.
- It does not track tabs in private or incognito windows, and private windows never count toward time on sites.

## Permissions

- **Tabs**: to read the address and title of open tabs, and to switch to, close, reopen or put to sleep a tab when you ask it to, or when the settings say so.
- **Storage**: to keep the data above on your device.
- **Sessions**: to list the tabs and windows you closed recently, and to reopen one when you ask it to.
- **Alarms**: to check once a minute which site is in front of you, to put tabs to sleep, and to time reminders and daily limits.
- **Idle**: to stop counting time on sites when you have not used the mouse or keyboard for a while. TabTime only learns whether you are active, idle or locked, nothing else.
- **Notifications**: to tell you when a site reaches its daily limit, and to show your reminders. They can be turned off in the settings.
- **Unlimited storage** (Edge and Chrome): so a year of timelines fits on your device. These browsers otherwise cap an extension's storage at 10 MB. It does not change where the data is kept.

## Backups

Backups are files you save yourself, from the settings page. They hold the history, the timelines, the daily limits and the settings described above, but not your open tabs. TabTime never uploads them; where they go is up to you.

## Retention and deletion

Activity older than a year is deleted automatically, timelines after the number of days chosen in the settings, and the details of tabs closed more than a day ago after a day. The **Clear activity** button in the extension's Activity view deletes the activity history, the timelines and the details of closed tabs at any time. Removing the extension deletes all of its data.

## Contact

Questions about this policy can be sent to [hi@ouss.es](https://to.ouss.es/mail) or asked in the [issue tracker](https://github.com/eoussama/tabtime/issues).
