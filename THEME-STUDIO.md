# Theme Studio

Theme Studio is available in **Einstellungen → Theme Studio**. The four areas
are **eDEX Design**, **Windows 11**, **Desktop**, and **Profile & Sicherheit**.
It can edit eDEX colors, panel styles, and terminal fonts; preview changes on
all open displays; and save or activate custom themes.

Choosing a theme in the studio loads it for further editing. Unsaved changes
must be confirmed before switching themes or closing settings. Save the draft
before activating it; saved custom themes immediately appear in the general
theme selection without restarting eDEX. Activating a theme in the studio also
updates the open settings selection.

The **Eigenes Fenster** button opens the same editor in a separate Electron
window. Built-in themes remain read-only. Custom themes are stored below
Electron's `userData` directory in `custom-themes`; overwritten or deleted
custom themes are copied to `custom-themes-backups`. The **Speichername**
field determines the save destination and is populated when a theme is
selected. Changing it saves a copy; replacing a different existing theme
requires confirmation. Editing controls are temporarily locked while the
editor loads or saves a theme so later changes cannot be lost. On
case-insensitive filesystems, use the exact capitalization shown in the theme
list to avoid overwriting a different name unintentionally.

If the activity log cannot be updated, the studio reports that warning
separately after the theme has been saved or activated; the saved theme and
the existing activity file are not discarded.

Windows synchronization is managed per feature: accent color, app/system dark
mode, Start/taskbar accent, title-bar accent, transparency, taskbar alignment,
and taskbar size can be enabled, tested, and restored independently. Accent
colors are written to the DWM and Explorer accent values; Start/taskbar and
title-bar display switches are separate. These registry values do not rebuild
the complete Windows accent palette, so other Windows surfaces can retain a
previous accent color. Enabled features are reapplied when
eDEX synchronizes the active theme and at startup; a Windows update may reset
a value. **Testen** requires confirmation and changes real registry values
until restored; it has no automatic timeout, and later synchronization can
change them again. Writes and restorations are read back, but this does not
verify their visible effect. Start/taskbar accents also depend on Windows
dark mode and other system conditions. Taskbar alignment and size require
Windows 11; `TaskbarSi` remains experimental and may be ignored or reset.

The Studio preview updates as inputs change. **Desktop-Vorschau anzeigen**
applies a snapshot to open eDEX displays without changing Windows; apply it
again after further edits or reset it to return to the active theme.

**BOCKIS Windows Style Integration 1.0** detects the installed Windhawk
version and links to the Taskbar, Start Menu, and File Explorer Styler mods.
The eDEX Windows installer embeds the official Windhawk 1.7.3 online setup and
asks before running it; an existing registered Windhawk installation is left
untouched. Windhawk is a required installer component for this integration:
declining or canceling its setup also cancels the eDEX installation.
With the stable Windhawk 1.x line, mod installation and settings remain
manually managed in Windhawk.

The separately opt-in **experimental color synchronization** requires the
registered Windhawk **2.0.0-beta.1** installation and its CLI, plus these
already installed and enabled mods:

| Mod | Minimum version |
| --- | --- |
| [Windows 11 Taskbar Styler](https://windhawk.net/mods/windows-11-taskbar-styler) | 1.11.2 |
| [Windows 11 Start Menu Styler](https://windhawk.net/mods/windows-11-start-menu-styler) | 1.8 |
| [Windows 11 File Explorer Styler](https://windhawk.net/mods/windows-11-file-explorer-styler) | 1.7.2 |

Each mod must have an **active personal Windhawk configuration** for the
current Windows account. eDEX refuses to write the global configuration; it
never installs, updates, or enables Windhawk or mods. The beta and personal
configurations must be set up separately by the user. For example, after
installing and checking the three mods, Windhawk's CLI can show the scope:

```powershell
$cli = "C:\Program Files\Windhawk\windhawk-cli.exe" # adjust the installation path
& $cli mod user-config status windows-11-taskbar-styler
& $cli mod user-config status windows-11-start-menu-styler
& $cli mod user-config status windows-11-file-explorer-styler
```

Only if you want to create and use a personal configuration for a particular
mod, explicitly enable it yourself with `& $cli mod user-config enable
<mod-id> --yes`. This switches the current account away from that mod's global
configuration. Unregistered or portable Windhawk installations are not
supported by this integration.

After confirming **Farbsynchronisierung aktivieren**, eDEX appends styles for
the active theme's accent and main text color to each personal configuration.
The styles cover selected taskbar, Start/search, and Explorer XAML controls;
the Explorer file list and sidebar, other applications, and the global Windows
accent palette are not changed by this integration. Selectors can behave
differently after Windows or mod updates. When the main text color has less
than 4.5:1 contrast against a directly styled theme background, black or white
is used for that background instead. Other controls and hover states are not
guaranteed to meet that contrast ratio. Live preview never changes Windhawk.

Before writing, eDEX saves the affected style entries and a transaction
journal in `windhawk-color-backup.json` under Electron's `userData` directory.
At normal exit or the next desktop-recovery login after a crash, eDEX attempts
to restore only its entries. If managed or later style entries were changed
externally, restoration stops for that mod and retains the backup. Other
desktop recovery actions are still attempted; the recovery login remains
registered until all restorations succeed.

**Concurrency limitation:** Windhawk's beta CLI reads and writes a whole mod
settings section, not individual atomic values. eDEX checks before and after
its writes, but simultaneous changes in Windhawk or another tool can still be
lost. Do not edit mod settings while eDEX is synchronizing or restoring them.
If a conflict is reported, preserve the backup and review the mod's `original`,
`owned`, and any `observedChanges` entries. Save any user edits in the affected
style tail separately, restore that tail to `original` in the same personal
configuration, and retry recovery; after the backup is cleared, reapply those
saved user edits. A conflict can block eDEX startup until recovery succeeds.

The Windows registry backup is a versioned snapshot of every registry value
an enabled or tested feature changes. A durable transaction journal and backup
are written before changes; failed operations roll back, and an interrupted
operation is checked and recovered at the next app start. **Profile &
Sicherheit** shows backup/recovery status and offers a manual restore of all
Theme-Studio-managed values. This is not a Windows-wide backup: unmanaged
personalization settings are outside the registry manager's scope.

The Windows `.theme` importer reads theme colors, wallpaper references, cursor
schemes, sounds, and visual-style metadata into the eDEX theme draft. It does
not apply Windows settings or copy assets. Save the draft as a custom theme to
keep the imported metadata. Theme normalization also preserves properties not
currently exposed by the editor, so editing known fields does not discard
additional theme data.

The **Desktop** area manages eDEX wallpaper per display, shared or independent
display settings, grid/gradient backgrounds, icon/cursor presets, panel
opacity, and contrast. Profile tools export/import validated `.json` theme
packages, compare the loaded theme with the current draft, create and restore
local snapshots, and show a bounded activity log. Package imports are limited
to 1 MB and built-in themes remain read-only.
