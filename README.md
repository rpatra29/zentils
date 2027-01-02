# Zentils

Zentils (Zen utilities) is a collection of keyboard tweaks for Zen Browser. Each file in [`tweaks/`](tweaks/) is a standalone userChromeJS script. Pick the tweaks you want to install.

### Sidebar Tab Shortcuts

**⌘1 through ⌘8 on Mac** and **Ctrl+1 through Ctrl+8 on Windows** select visible tabs in your current workspace, counting from the top of the sidebar below Essentials. Regular pinned tabs count. **⌘9 or Ctrl+9** selects the last eligible tab. If you press a number beyond the tab count, the shortcut selects the last eligible tab. If there are no eligible tabs, your selection stays where it is.

Next/previous tab shortcuts and the Ctrl+Tab switcher also skip Essentials. Click an Essential to open it.

### Site-first Shortcuts

In a Google Docs document, **⌘⇧C on Mac** or **Ctrl+Shift+C on Windows** is available to the editor for Word count. Focus the document before pressing the shortcut. The rule applies only to document URLs on `docs.google.com`. Zen's usual bindings apply again when you switch away or navigate out of the document. [Google Docs shortcut reference](https://support.google.com/docs/answer/179738?hl=en)

Gmail, Drive, and learned aliases all open their destinations in a new foreground tab.

### Google Account Aliases

1. Open Gmail in the account you want to save. Press **⌘L** on Mac or **Ctrl+L** on Windows, type `gmail save`, and press Enter.
2. Confirm the email Zentils found in the Gmail tab title, or enter it yourself. Confirm the suggested alias or type your own. A `.edu` address suggests `school`. Aliases are case-insensitive, must start with a letter, and may contain up to 32 letters, digits, or hyphens. The names `save` and `forget` are reserved.
3. Type `gmail school` or `drive school` in the address bar to open that account. Google may prompt you to pick the account or sign in.

Aliases are stored in your Zen profile and shared between Gmail and Drive. Use `gmail save school` to start with a specific alias or `gmail forget school` to remove it. If you save a different email under an existing alias, Zentils asks before replacing it. [Google Account Chooser URL format](https://github.com/google/site-kit-wp/issues/5453)

### Learned Aliases

1. Open your Canvas dashboard, type `learn site` in Zen’s address bar, and confirm the site.
2. Follow a route such as **Dashboard → Psychology → Assignments** in the same tab at least twice. Leave the destination selected for four seconds each time. Return to the dashboard to start another run.
3. Type `learn suggested`. Choose a route, then approve it by entering a name such as `psych`. Previously approved destinations are omitted. If you repeatedly visit both a course page and its Assignments page along the same path, Zentils suggests the longer route and hides the shorter one. If several routes lead to the same destination, Zentils suggests the most frequent one. Suggestions appear in descending order of visits.
4. Type the exact alias and press Enter to open it in a new tab. Other text goes through Zen’s usual address-bar behavior.

Learned aliases must be 3–32 characters long. Start with a letter and use only A–Z, digits, or hyphens. Zentils ignores capitalization. If the name is already in use, choose another name. The existing alias stays intact.

Type `learn debug` and press Enter or click the Zentils result to see a tree of routes and how often each page was the destination. For a long tree, the full output is in the Browser Console after you run the command. Type `learn clear` and confirm the prompt to erase learned routes and aliases and turn learning off. Your Gmail and Drive aliases are stored separately.

The script keeps up to 100 recent routes in your local Zen profile. It learns on one HTTPS site at a time, from the selected tab, and skips private windows. Confirming `learn site` for a new site replaces previously learned routes and aliases. It stores page titles and URL paths without query strings or fragments. Pick a site where the page paths work as direct links.

### Jump to Tab

Type `jump assignments` in the address bar and press Enter to focus an existing tab. Search is case-insensitive, and every entered word must appear somewhere in the tab title, URL hostname, or URL path. For example, `jump canvas assignments` can match a Canvas hostname and an Assignments tab title. The search skips URL query strings and fragments. A single match opens immediately. If several tabs match, Zentils lets you pick one. If no tabs match, an alert appears and your current tab stays selected.

Jump searches regular and pinned tabs across Spaces in the current Zen window. It leaves Essentials out of the results, and it does not need either alias tweak.

### Close the Detour

Return to the tab where you started, type `ctd` in Zen’s address bar, and press Enter or click the Zentils result. Zen’s floating new-tab prompt works too while the starting tab is still selected. Review the tab list, then confirm to close the detour. **Cancel** is the default and keeps all tabs open. If Zen finds no detour tabs, dismiss the alert and try `ctd` from the original tab that opened them.

Zentils follows Zen’s opener links, including tabs opened from other detour tabs. The starting tab, unrelated tabs, pinned tabs, and Essentials stay open. Only tabs with an opener chain back to the starting tab qualify, so a tab opened separately or restored without its opener won’t be included.

## 1. Download the files

Use this list to find the file for the tweak you want:

- Sidebar Tab Shortcuts: [`sidebar-shortcuts.uc.js`](tweaks/sidebar-shortcuts.uc.js)
- Site-first Shortcuts: [`site-first-shortcuts.uc.js`](tweaks/site-first-shortcuts.uc.js)
- Google Account Aliases: [`google-account-aliases.uc.js`](tweaks/google-account-aliases.uc.js)
- Learned Aliases: [`learned-aliases.uc.js`](tweaks/learned-aliases.uc.js)
- Jump to Tab: [`jump-to-tab.uc.js`](tweaks/jump-to-tab.uc.js)
- Close the Detour: [`close-the-detour.uc.js`](tweaks/close-the-detour.uc.js)

- Open each script you want from the list above, then click **Download raw file**. Save the `.uc.js` file for step 3.
- Download and extract [fx-autoconfig](https://github.com/MrOtherGuy/fx-autoconfig/archive/refs/heads/master.zip). The extracted folder contains `program` and `profile`. The scripts use fx-autoconfig to run inside Zen’s browser interface. See the [fx-autoconfig installation guide](https://github.com/MrOtherGuy/fx-autoconfig#install).

If fx-autoconfig already works in your active Zen profile, skip to [step 3](#3-install-the-scripts-in-your-active-profile).

## 2. Install the loader in the Zen application

Copy **`config.js`** and the **`defaults`** folder from the extracted fx-autoconfig **`program`** folder into the location for your system.

| System | Where to put the application files |
| --- | --- |
| macOS | In Finder, press **⌘⇧G**, enter `/Applications/Zen.app/Contents/Resources/`, and press Return. If you installed Zen elsewhere, right-click your copy of **Zen.app**, choose **Show Package Contents**, then open **Contents → Resources**. |
| Windows | In File Explorer, open the folder containing **`zen.exe`**. To find it, right-click Zen in Windows Task Manager and choose **Open file location**. Put `config.js` next to `zen.exe`. |

If `defaults` already exists, copy `config-prefs.js` from the downloaded `program/defaults/pref/` into the application’s existing `defaults/pref/` folder. If both loader files are already present, continue to step 3.

## 3. Install the scripts in your active profile

1. In Zen, enter `about:support` in the address bar. Under **Application Basics**, find **Profile Folder** or **Profile Directory**. Click **Show in Finder** on Mac or **Open Folder** on Windows. This opens the active profile, typically named something like `abcd1234.Default (release)`. [Zen’s profile-folder guide](https://docs.zen-browser.app/guides/live-editing)
2. Open `chrome` inside that profile. Create `chrome` there if it’s missing. Copy **`utils`** from the extracted fx-autoconfig **`profile/chrome/`** into this folder if the loader’s profile files are missing.
3. Inside the same profile’s `chrome` folder, open or create **`JS`** and copy your chosen `.uc.js` files there. Keep the `.uc.js` extension.

Use the folder opened by `about:support`. It sits one level inside `Profiles`, so the sidebar script paths look like this.

```text
Mac      ~/Library/Application Support/zen/Profiles/<your profile>/chrome/JS/sidebar-shortcuts.uc.js
Windows  %APPDATA%\zen\Profiles\<your profile>\chrome\JS\sidebar-shortcuts.uc.js
```

In that same `chrome` folder, you should also have `utils/boot.sys.mjs` and `utils/chrome.manifest`.

## 4. Restart and check

In Zen, go back to `about:support`, click **Clear startup cache…**, and confirm the restart. If you installed the sidebar script, open two regular tabs alongside an Essential. Press **⌘1** and **⌘2** on Mac or **Ctrl+1** and **Ctrl+2** on Windows. They should select the two regular tabs in sidebar order. Click the Essential to check that it still opens.

If the first shortcut still opens an Essential, reopen the profile folder from `about:support` and check that both `JS` and `utils` are inside **`Profiles/<your profile>/chrome/`**. If you put them in **`Profiles/chrome/`**, copy them into the active profile’s `chrome` folder and clear the startup cache again.

If a shortcut stops working after you install another tweak, move the new `.uc.js` file out of `chrome/JS/` temporarily, clear the startup cache, and retry the shortcut. Keep the file outside that folder until you’re ready to re-enable it.

## Test or add a site rule

With the site-first script installed, open an editable Google Doc and click in the document. Press **⌘⇧C** or **Ctrl+Shift+C**. The Word count dialog should open. Switch to another site and confirm the shortcut performs its usual Zen action there.

To add a rule, edit the `rules` array in [`site-first-shortcuts.uc.js`](tweaks/site-first-shortcuts.uc.js). Use an exact `origin`, a regular expression for the `path`, a lowercase character in `key`, the XUL `modifiers` (`accel` means Command on Mac or Ctrl on Windows), and the IDs of the conflicting Zen bindings in `browserKeys`. The script yields only bindings that match the rule's chord. After editing the installed copy, clear the startup cache and repeat the two-site check.

## Update a tweak

Replace the existing `.uc.js` file in the active profile’s `chrome/JS/` folder with the new download. Check that the browser did not save it under a different name or leave a second copy in `chrome/JS/`. Clear the startup cache from `about:support` to restart and load the update.

## Remove a tweak

Delete its `.uc.js` file from the active profile’s `chrome/JS/` folder, then clear the startup cache from `about:support` to restart. Leave the loader in place if you still use other tweaks.

## License

[MIT](LICENSE)
