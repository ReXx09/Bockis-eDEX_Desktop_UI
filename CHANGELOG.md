# Changelog

## [1.2.10.3] - ElecDex-Integrationen und Stabilität

### Added

- **AWAKE-Panel:** System- und Display-Schlaf verhindern, optional mit Zeitbegrenzung.
- **Now Playing:** Windows-Medieninformationen und Play/Pause-, Next- und Previous-Steuerung.
- **Netzwerk nach Prozess:** Aktive TCP-Verbindungen nach Prozess und PID gruppiert, mit Suche und Richtungsfiltern.
- Plugin-Berechtigungen, Preset-Vorschauen und Mehrmonitor-Layoutvergleiche ausgebaut und validiert.

### Fixed

- Brave-Fenster werden beim Start zuverlässig dem Panel zugeordnet, auch wenn bereits ein externes Brave-Fenster geöffnet ist.
- Native Fenster-Panes ignorieren vorübergehende `0 × 0`-Layoutgrenzen.
- Unsigned-Update-Fallback prüft Host, Hash, Produkt, Version und Signaturzustand vor der Installation.

### Validation

- 795 Tests: 794 bestanden, 1 übersprungen.
- Locale-, Panel-Tour- und Syntaxprüfungen erfolgreich.

## [1.2.10.2] - Media Center und native Brave-Integration

### Added

- **Media-Center-Blocklisten:** Die isolierte YouTube-Session kann EasyList- und EasyPrivacy-Netzwerkregeln laden und lokal zwischenspeichern.
- **Online-Updateprüfung:** Über „Blocklisten prüfen“ lassen sich die Filterlisten sichtbar aktualisieren. Discord und andere Web-Panes bleiben davon getrennt.
- **Native Brave-Browser-Panel:** Der echte installierte Brave Browser kann mit originalen Brave Shields als natives Windows-Fenster angedockt werden. Dafür wird ein separates BOCKIS-Brave-Profil verwendet.
- Neues Brave-Panel mit Start-, Fokus- und Freigabe-Steuerung sowie eigener Lokalisierung, Tour und Dock-Grafik.
- Feature-Bundle-Verwaltung für deklarative Discord-/YouTube-Funktionen und geprüfte Touch-Portal-Anhänge.

### Fixed

- Stabilerer Lifecycle für native Web-Panes bei Panel-Rebuilds, Größenänderungen und geöffneten BOCKIS-Modals.
- Media-Center-Layout, versteckte Player-Komponenten und native Pane-Sichtbarkeit korrigiert.
- Discord-Login-Navigation bleibt über Panel-Rebuilds erhalten.
- Installer-Bootstrapper und NSIS-Zielpfadübergabe korrigiert.

### Validation

- 789 Tests: 788 bestanden, 1 übersprungen.
- Locale-, Panel-Tour- und JavaScript-Syntaxprüfungen erfolgreich.

## [1.2.10.1] - Stabilisierung

Die Paketverwaltung liest den Katalog aus `ReXx09/Bockis-Package-Source` unter `main/packages/`. Panel-Vorlagen reservieren Platz für das Dock und den Systemdesktop. Windows verwendet unveränderte Hintergrundbilder weiter. Der lokale Installer-Build protokolliert Tests in `build-tests.log`.

## [1.2.10.0] – Zuverlässige Updates

The application version is 1.2.10.0 (npm SemVer `1.2.10`); the Settings version remains 4.9.10.

### Fixed

- **In-app update installation:** launch the administrator-required bootstrapper
  through Windows UAC, reuse the running installation directory and start BOCKIS
  after a successful update. If installation is cancelled or fails, restart the
  existing version when possible.
- Prevent the setup bootstrapper from crashing when an older BOCKIS updater
  starts it without a console.
- Preserve Windows shortcut arguments and working directories. Recover the
  Windows desktop after repeated renderer crashes and release Task Dock listeners
  when its context menu closes.
- Reduce live Task Dock polling, avoid duplicating local-drive search indexes
  when Everything is available, and roll back foreign-window styles if docking
  fails.
- Clean up panel, file, snap and Task Dock menus when they close. Restore
  keyboard focus and keep menu size fields available after translating Settings.
- Keep the container picker example aligned with the visible category and
  focused item.

### Added

- **Manual update download:** provide a localized Settings link to the latest
  GitHub release page as a fallback when the automatic update check is unavailable.
- **Animated boot progress:** show component reads, the GitHub connection,
  release and installer verification, and the check result with terminal bars.
  An available update opens a section for download and installer handoff.
  When an installer is available, Install and Skip appear under the logo.
  The taller boot panel shows more of the startup log. An unattended boot
  resumes after a short safety timeout.
- **Container picker preview:** the Add Container menu now shows a live,
  selection-driven preview for panels, desktop containers, and folder panels
  before anything is added.
- Rename the Code-Hintergrund panel to **Code-Regen** and list it under
  **Animierte Panels** in the container picker.
- **Explorer and desktop tiles:** show full filenames in the Systemdesktop
  header, expand file properties and give Explorer search, the current folder
  path and tabs more space.

## [1.2.9.0] – BOCKIS Connect & Bootscreen

The application version is 1.2.9.0 (npm SemVer `1.2.9`); the Settings version remains 4.9.10.

### Added

- Show the application version dynamically in the boot screen and final startup screen.
- Touch Portal Connect v16: select active BOCKIS panel types and use 21 live-gauge PNG states for system metrics; existing text states remain available.

### Fixed

- Avoid a Windows `EEXIST` error when importing folders into an existing destination; directory contents are copied into the exclusively reserved destination.

### Compatibility

- Internal builds at `1.2.9.0` compare equal to this release and will not receive an update notification. Builds `1.2.10.0` through `1.2.19.0` compare newer. Back up configuration before manually installing over an equal or higher development build.
- The GitHub release pipeline expects tag `v1.2.9.0`; its Windows installer and assets must pass the Windows CI build before publication.

## [1.2.8.3] – Konsistente Panel-Menüs

The application version is 1.2.8.3 (npm SemVer `1.2.8+3`); the Settings version remains 4.9.10.

### Changed

- Shorten and group the three-dot menus. Layouts, size presets, monitor transfers and panel-specific actions are now collapsed by category; the dedicated snap-grid button remains available. All card menus use the same bounded, scrollable styling.

## [1.2.8.2] – Unified Settings 4.9.10 · Consolidated release

This release consolidates internal development milestones 4.0–4.9.10 since the 1.2.8.1 baseline. Internal build identifiers below are retained for traceability, not presented as additional public releases. The application version is 1.2.8.2 (npm SemVer `1.2.8+2`); the Settings version remains 4.9.10.

### Added

- One central, theme-independent amber live preview for layout, Theme Studio, Windows style, presets and Connect; contextual focus, object selection, geometry comparison, zoom and wallpaper thumbnails.
- Raster-aligned D-pad and numeric zone editor; standard and expert modes with six main Settings categories.
- Version-aware update onboarding, protected factory preset, user-preset choice, backup of the current configuration and update tour.
- Eighteen background patterns, visual dock-frame selection, nine panel-frame styles, seven HUD layouts, four scrollbar styles and visual panel/terminal font lists with fallback guidance.
- Twenty-two redesigned built-in themes with distinct accents, typography, frame and HUD styles; user themes remain editable and built-in originals protected.
- Read-only installation-size report; bounded caches, log reading and improved recovery journals.
- In-app update installation: when a newer GitHub release is found, the primary monitor offers "Install now". Settings › Start & Updates shows the same button. BOCKIS downloads only the release's exact setup EXE from GitHub, verifies its size and the SHA-256 digest published by GitHub, restores the Windows desktop, closes, and starts the installer. Releases without a matching setup asset or digest are only announced.

### Changed

- Simplify Settings navigation, search, labels, keyboard interaction, dirty-state display and per-section reset. Preserve explicit theme save/activation and system actions.
- Commit general Settings, display layout and performance profiles in one atomic settings-file replacement; detect stale profile drafts and preserve data on failed writes.
- Coordinate shutdown, monitor topology and DPI changes, terminal sessions, helpers and slow background polling.
- Set publisher metadata to ReXx09 while preserving historical attribution and licenses.
- Adding a panel opens the Live Grid in placement mode. Free areas are highlighted, a click places the new panel, and the closest free spot is preselected. "Place automatically" and Esc/Cancel remain available. Previously, new panels were placed automatically and could overlap existing panels when space was short.
- Panel drag instructions now use a readable BOCKIS tooltip instead of the tiny native hover hint. The text wraps, stays within the screen, uses the theme accent border and maintains a 14 px minimum font size.
- Panel setup now uses the same layout as Settings: a sidebar (General, Appearance, Panel options, Help & tour), a scrollable detail area, and an amber live preview. The preview shows the draft name, icon, background, font size and, for the clock, the real time in the selected digital/analog mode, format, colour and frame. Nothing is applied until "Save". The clock setup now offers "Show as panel" (previously only in Settings).
- Settings › Dock frame: the selection tiles now show a large frame preview with the tile label inside the frame. Previously, the global modal button height squeezed the preview to a thin strip above the label.
- In-app dialogs are consistent: every confirmation, notice and name prompt in the renderer (closing settings with unsaved changes, preset save/load/delete, monitor switch, quit, reset, Theme Studio drafts, desktop categories, file properties, preset and theme names) now uses the BOCKIS HUD dialog instead of native Windows/browser boxes. Esc cancels, Enter in a name field confirms. Startup/tray errors and the recycle-bin confirmation intentionally stay native in the main process; the latter is a security gate the renderer cannot bypass.
- After an update, the release choice (keep current layout, BOCKIS Standard, own preset, decide later) appears as a HUD dialog on the primary monitor once the desktop has finished loading. Previously, a native Windows box appeared before the boot screen.

### Fixed and security

- Escape ASCII and typographic apostrophes in PowerShell paths, and write generated PowerShell scripts with a UTF-8 BOM for Windows PowerShell.
- Windows 11 synchronization: write the theme color into `AccentPalette` slot 3, which Windows uses as the actual system accent color (previously it ended up as a lighter shade). After each change, broadcast `WM_SETTINGCHANGE` (`ImmersiveColorSet`) so the running taskbar, Start, and apps pick up the new values right away.
- Settings live preview: the fitted view no longer shows a horizontal scrollbar. The preview's 1px border made it 2px wider than its container.
- Presets: loading "BOCKIS Standard" or a user preset now takes effect immediately. The overlay's `will-navigate` guard also blocked the renderer's own `location.reload()`. The new settings were saved, but the old layout stayed on screen and was never replaced. Navigation is now allowed only to the app's own `src/index.html`, so a reload works and foreign documents stay blocked.
- A window that still holds the layout of an older preset session now reloads itself once instead of repeatedly logging "Layout gehört zu einer älteren Preset-Sitzung" errors. Hardware-sensor polling during shutdown no longer logs IPC handler errors.
- Live Grid placement texts: restore the umlauts and separators in German and the Traditional Chinese strings, which had been saved as `?`.
- Restore the panel-setup preview texts (German, English, Traditional Chinese), the `×`/`→` characters in two English panel-guide texts, and the new dialog titles, which had also been saved as `?`. A test now rejects such placeholder characters in every language catalog.
- Prevent regular-file overwrite races in imports and rename; preserve undo history and recover interrupted organizer operations.
- Protect calendar data with atomic writes, backups, unique IDs and corruption handling; validate loaded Settings and avoid unchanged writes/rebuilds.
- Harden directory identity, organizer plans, IPC sender/document validation, bounded file previews and update requests. Correct Windows file-preview identity handling without disabling security checks.
- Remove active standalone Settings/Theme/Connect preview routes; exclude obsolete preview files from packages.
- Strengthen release metadata, font integrity and installer verification. Enable update signature verification in build configuration; signing itself is still outstanding.
- Build tooling: update transitive build dependencies via `npm audit fix` (removes the critical `cross-spawn` advisory). The `tar` advisory in electron-builder remains until upstream allows `tar` 8; shipped app dependencies have no known advisories.

### Release and compatibility notes

- The public version advances from 1.2.8.1. Internal test installations with versions 1.2.9.0–1.2.19.0 compare as newer than 1.2.8.2; automatic update notification/onboarding will not treat this as an upgrade. Do not delete user data to force onboarding. Back up the configuration before manually installing over a higher development build.
- Native Windows acceptance, actual installer creation/signing and online dependency audit remain outstanding in this source environment. Core fonts and license files must be restored by the existing build process. Hardlink-dependent operations remain restricted on unsupported filesystems. Theme and external Windows actions are not part of the atomic Settings-file transaction.
- Detailed milestone reports and tests remain in the repository. See [release notes](release-notes.md) for user-facing highlights.

## Internal development history (not public release numbers)

### Internal build 1.2.19.0 – Unified Settings 4.9.10 · Visual Theme Studio

- Reuse the expandable design picker for panel frames, HUD layouts and scrollbars.
- Preview font names and glyph samples using their requested typefaces, with explicit fallback guidance and keyboard navigation.
- Keep hover isolated from the saved theme, draft, desktop IPC and comparison view.
- Preserve all 22 built-in themes; add five regression tests and an optional Chromium component regression.

### Internal build 1.2.18.0 – Unified Settings 4.9.9 · Standard Theme Refresh

- Redesign all 22 built-in themes with distinct accents, typography, independent text roles, frames, HUD and scrollbars. Preserve names, user themes and layouts.
- Improve light theme navigation and maintain the central amber preview. Update tour and add six regression tests.
- Windows acceptance and core fonts remain outstanding.

### Internal build 1.2.17.0 – Unified Settings 4.9.8 · Visual Background Studio

- Expand the background catalog from six to 18 static, theme-colored patterns; share the pattern renderer between Windows BMP generation and design previews.
- Introduce expandable background and dock-frame tiles with delayed hover preview, keyboard operation and a read-only saved comparison.
- Keep existing background identifiers and settings defaults; bound thumbnail caching, respect reduced motion and add six regression tests.

### Internal build 1.2.16.0 – Unified Settings 4.9.7 · Visual Focus Polish

- Theme-independent amber heading and fine frame on the central live preview.
- Quieter frame for information and performance modes; keep all internal preview colors and controls unchanged.
- Update tour explains the visual change.

### Internal build 1.2.15.0 – Unified Settings 4.9.6 · Update Onboarding

- Version-aware update setup with keep, protected standard, user preset, and postpone choices.
- Generate the read-only standard from shipped defaults; preserve user presets, and back up the working configuration before applying the choice.
- Reuse the desktop tourguide for four update-specific steps. Persist completion per version on the primary display.
- Keep Clean Settings and ReXx09 publisher; add ten regression tests.
- Native Windows installer/update acceptance remains outstanding.

### Internal build 1.2.14.0 – Publisher / installation size follow-up

- Set the package author, graphical installer company and hardware-monitor publisher metadata to ReXx09. Preserve original copyright and license notices.
- Add `npm run size:report` for read-only inspection of packaged or installed file sizes; no runtime components removed.

### Internal build 1.2.14.0 – RC4 Windows installer hotfix

- Handle missing Windows volume identifiers in file preview identity checks without disabling file identity and size validation. Add seven regression tests and a dedicated Windows test workflow.

### Internal build 1.2.14.0 – Unified Settings 4.9.5 · Core Architecture & Maintainability / Source RC4

- Commit general settings, display layout and monitor performance profile in a single atomic settings-file replacement. Validate the profile baseline against the current persisted state.
- Preserve both drafts on failed combined writes; differentiate pre-commit failures from post-commit display refresh warnings.
- Extract profile-commit validation and bounded log-tail reading into testable modules; make logging optional at startup and bound rotation growth.
- Preserve Clean Settings and explicit Theme Studio save/activate semantics. Add ten regression tests and an integrated browser save/retry check.
- Fonts, live dependency advisories, native Windows acceptance and signing remain release blockers.

### Internal build 1.2.13.0 – Unified Settings 4.9.4 · Core Cleanup & Security / Source RC3

- Harden approved directory identity, organizer plan validation and new undo journals.
- Bind privileged IPC to the active local monitor document; remove obsolete standalone window authorization.
- Bound file preview reads and update requests; derive release links from trusted repository metadata.
- Preserve valid settings on read failures; give explicit safe-transfer errors on unsupported hardlinks.
- Exclude obsolete preview window assets from packaged builds; enable Builder update signature verification.
- Preserve Clean Settings; add 15 regression tests. Native Windows acceptance, fonts and signing remain release blockers.

### Internal build 1.2.12.0 – Unified Settings 4.9.3 · Source Release Candidate 2

- Bound system and taskbar icon caches; expire failed lookups, preserve complete current batches across eviction.
- Bound and deduplicate geolocation requests, validate coordinates and enforce response-size and wall-clock limits.
- Coalesce monitor events without dropping topology changes; reject obsolete native pin responses and notify renderers on metrics changes.
- Dispose terminal view resources on workspace rebuild, clear closed pane state, avoid accumulating listeners and suppress obsolete file-browser results.
- Preserve Clean Settings and the central preview, add 10 regression tests; fonts and native Windows acceptance remain release blockers.

### Internal build 1.2.11.0 – Unified Settings 4.9.2 · Source Release Candidate 1

- Prevent repeated quit events from bypassing asynchronous desktop restoration; coordinate pending startup, timers and shutdown.
- Stop terminal sessions with their owning display window and suppress obsolete session events.
- Cancel pending hardware and OLE startup work and drain failed Z-order requests; stop helper respawns during shutdown.
- Serialize slow taskbar/log/autostart polling per runtime and ignore outdated UI results.
- Cancel file-index generations on shutdown; compile wildcard matchers once per query.
- Preserve the Clean Settings UI; add lifecycle regression tests. Native Windows acceptance and fonts remain release blockers.

### Internal build 1.2.10.0 – Unified Settings 4.9.1 · Reliability Hotfix

- Shared organizer/file-management mutation queue; exclusive regular-file renames and collision-safe folder creation.
- Reject Windows device names, dangling destination links and aliased self-imports before mutation.
- Isolate nested settings defaults between loads.
- Validate the exact final bootstrapper update-manifest shape and synchronized version metadata.
- Preserve the Clean Settings UI and central preview; add regression tests and release acceptance notes.

### Internal build 1.2.9.0 – Unified Settings 4.9 · Stability & Reliability

- Hardened file imports, organization and interrupted undo recovery.
- Added atomic calendar persistence, recovery copies and unique note IDs.
- Validated global and per-display scaling and related settings on read/write.
- Avoided unchanged-settings writes and workspace rebuilds; added autostart rollback.
- Routed tray Connect preview into the existing Settings dialog; retained Clean Settings 4.8 UI.
- Synchronized application/release/lockfile versions and strengthened font/license checks.
- Added regression tests and a verification report; Windows native release acceptance remains pending.

### Internal milestone 4.8 – Clean Settings (application 1.2.8.1)

- Six main categories, 23 standard pages and 24 expert routes; combine zone controls, hide advanced tools by default, simplify navigation and enlarge the single preview.
- Details: [Settings 4.8](docs/development-reports/settings/UNIFIED-SETTINGS-3-4.md#settings-48).

### Internal milestone 4.7 – Interactive Live Preview (application 1.2.8.1)

- Selectable panels, dock and zones link to their settings; object dimensions, zoom, geometry differences and bounded user wallpaper thumbnails.
- Details: [Settings 4.7](docs/development-reports/settings/UNIFIED-SETTINGS-3-4.md#settings-47).

### Internal milestone 4.6 – Smart Control Center (application 1.2.8.1)

- Clickable dirty areas, navigation markers, section reset to saved baseline, contextual preview help and keyboard search.
- Details: [Settings 4.6](docs/development-reports/settings/UNIFIED-SETTINGS-3-4.md#settings-46).

### Internal milestone 4.5 – UX & Live (application 1.2.8.1)

- Six background simulations, code-rain sample, pixel zone editor, Windows integration grouping and coordinated save/retry of settings and performance profiles.
- Details: [Settings 4.5](docs/development-reports/settings/UNIFIED-SETTINGS-3-4.md#settings-45).

### Internal milestone 4.4 – eDEX UI (application 1.2.8.1)

- Replace narrow tables with settings groups, improve search and labels, dock-frame and grid-opacity previews, D-pad behavior and route standalone Theme Studio into Settings.
- Details: [Settings 4.4](docs/development-reports/settings/UNIFIED-SETTINGS-3-4.md#settings-44).

### Internal milestone 4.3 – Central Preview (application 1.2.8.1)

- One shared preview container for all 24 routes; integrate layout, theme, Windows, preset, Connect and performance views; fix studio and Connect navigation.
- Details: [Settings 4.3](docs/development-reports/settings/UNIFIED-SETTINGS-3-4.md#settings-43).

### Internal milestone 4.2 – D-Pad (application 1.2.8.1)

- Raster-aligned zone editing with direction controls, step sizes, pixel and cell values and minimum bounds.
- Details: [Settings 4.2](docs/development-reports/settings/UNIFIED-SETTINGS-3-4.md#settings-42).

### Internal milestone 4.1 – Live Focus (application 1.2.8.1)

- Contextual focus, cyan highlights, active menu labels and preserved conflict warnings.
- Details: [Settings 4.1](docs/development-reports/settings/UNIFIED-SETTINGS-3-4.md#settings-41).

### Internal milestone 4.0 – Consolidation (application 1.2.8.1)

- Correct dirty-state tracking, stale draft handling, validation, workspace rebuild behavior, preset synchronization and native preview lifecycle.
- Details: [Settings 4.0](docs/development-reports/settings/UNIFIED-SETTINGS-3-4.md#settings-40).

## [1.2.8.1] - 2026-11-30

### Added

- Added a central component-version registry for panels, plugins and features.
- Added version display for panel setup views; all updated panels currently use
  `v1.0.2`.
- Added versioned Windows window embedding (`v1.0.3`) with focus, close and
  release controls.
- Embedded Windows windows remain interactive and follow the eDEX dock bounds
  when the grid or window size changes.
- Added explicit **Save and close** handling to the container picker, including
  save status and retry feedback when persistence fails.
- Added localized container-picker save text for English, German and
  Traditional Chinese.
- Added Theme Studio library improvements with built-in, custom and combined
  theme lists, active-theme highlighting and persistent favorites.
- Added the Theme Studio before/after comparison slider for the runtime theme
  and the current draft.

### Changed

- Theme Studio library entries now use a more compact responsive layout and a
  single central save action.
- Replaced the native theme-name prompt with an eDEX-styled dialog.
- Separated theme saving from exporting: exporting now opens the native
  Windows file dialog only when explicitly selected.
- Improved the live-preview switch with a keyboard-accessible eDEX toggle and
  clearer enabled/disabled states.
- Loading another theme closes the comparison view to avoid stale comparisons.
- Embedded native windows are hidden while the container/settings picker is
  open so they cannot cover or block the HTML dialog.
- Container-picker footer text now explains that additions are applied
  immediately and can also be explicitly saved.

- Updated Electron to 44.9.1 and electron-builder to 26.18.0.
- Improved release dependency safety and retained the verified Windows installer pipeline.
- Preserved organizer rollback, localization, panel-tour, and desktop-recovery fixes.

## [Unreleased]

### Edge-panel focus (1.0)

- Edge-zone panels no longer offer the 1/2–1/4 Snap Grid; their former Snap button opens a temporary focus view in the central scaling zone instead.
- Closing focus (header button, Escape or outside click) restores the exact edge-zone position without saving new coordinates. Workspace rebuilds and panel removal also clean up the focus overlay.
- Scaling-zone panels retain their original Snap Grid; focus labels are translated into English, German and Traditional Chinese.

### Audit follow-up (2026-11-29)

- Cross-monitor panel moves now use a transfer ID with destination confirmation,
  source-side rollback and coordinated cancellation/completion events. Pending
  transfers expire in the main process, and a destination can remove a panel
  again when the source save fails.
- Windows theme tests now snapshot managed registry values, apply both DWORD and
  binary values, verify the read-back and restore the original state
  automatically after 15 seconds. Manual restore, synchronization and feature
  changes cancel the pending restore.
- Windows capability results distinguish registry read-back from visible
  Windows effects. The accent palette is written as `REG_BINARY`; a successful
  registry verification does not claim that Windows visibly applied the color.
- Theme Studio includes an optional debounced live desktop preview. It changes
  only the eDEX preview, never the Windows registry, and resets when disabled,
  manually reset, activated or closed. The feature is available in English,
  German and Traditional Chinese.
- Release metadata no longer describes Windhawk as a mandatory installer
  component; Windhawk remains an optional, consent-controlled integration.

### Fixed

- **Desktop recovery:** restore the saved Windows wallpaper and desktop-icon
  visibility at the next login after an abrupt shutdown, even when eDEX itself
  is not configured to start with Windows. A separate temporary recovery
  login item is removed after successful restoration; invalid backups are
  retained and reported.
- **First-run setup:** keep the wizard and desktop tour clickable when a
  temporary desktop mouse hold expires, and explain why the desktop is dimmed
  during setup.
- **Settings:** fixed a navigation initialization error that left the save,
  close and quit buttons unresponsive. Editing is locked while settings are
  saving so later changes cannot be lost. Save failures are reported and the
  settings window stays open for a retry.
- **Theme Studio:** keep the selected custom theme and its save name in sync,
  protect drafts while asynchronous operations are running, and request
  confirmation before overwriting a different existing theme. Case-only name
  collisions are rejected on case-insensitive filesystems. Saving or activating
  a theme now reports activity-history failures separately instead of
  incorrectly reporting that the theme operation failed.
- **Custom themes:** choosing a theme in Theme Studio now loads the selected
  draft, protects unsaved changes when switching or closing settings and
  requires saving before activation. Theme lists update across open windows
  after saving, importing or deleting, and studio activation no longer leaves
  the general settings selection stale.
- **Desktop tour:** the first step pointed at non-existent panel IDs
  (`#card_cpuinfo`, `#card_hardwareInspector`, `#card_ramwatcher`) and now
  highlights the real CPU, hardware monitor or RAM panel.
- **Panel tour zone basics:** the "Scale zone" and "Edge zone" steps highlighted
  the panel instead of the zones. They now spotlight the central scale zone and
  mark the edge area; with zones disabled they fall back to the panel.
- **Tour card placement:** both tours measure the real card size and place it
  below, above, beside or in a corner, so taller practice cards no longer leave
  the screen or cover the highlighted panel.
- **Keyboard access:** the panel tour focus trap now includes the practice
  field, which was unreachable with Tab before.
- The desktop tour no longer starts while a panel tour is running and follows
  language changes immediately.
- Corrupt settings are preserved for recovery instead of silently replaced;
  settings and organizer journals are written atomically. Windows theme
  transactions now distinguish committed changes during recovery, desktop
  icon restoration requires a valid backup, and interrupted update responses
  fail explicitly.
- Windhawk is verified by its executable, required for the Windows Style
  Integration installer flow, and installed only after explicit consent.
- Custom theme startup now keeps the active theme selection synchronized with
  the theme actually loaded from the startup preset, including custom themes
  such as `blade-rexx`.

### Added

- An opt-in Windhawk 2.0.0-beta.1 color bridge applies the active eDEX accent
  and main text color to supported taskbar, Start and Explorer controls using
  existing per-user styler mods. It journals its changes and checks for
  conflicts on restoration; simultaneous Windhawk edits can still be lost.
- Back button in the desktop and panel tours (`firstRun.introBack`,
  `panelTour.back` in en, de and zh-Hant).
- All panel tour entry points use one shared `startPanelTour` helper.
- A **Tours & Help** settings page lists desktop, Theme Studio, Windows
  integration and panel tours, with replay controls, per-panel automatic-start
  switches and a reset for saved tour progress.
- Dedicated Theme Studio and Windows Style Integration walkthroughs highlight
  their relevant pages and explain manual Windhawk mod management without
  automatic mod installation.
- Panel learning now includes temporary date, task-label and font-size previews,
  plus interactive panel moving; settings shortcuts from the desktop tour open
  the matching settings page directly.
- German and Traditional Chinese tour strings repaired; generated locale
  modules are rebuilt from the canonical JSON resources.
- Theme Studio navigation, preview controls and Windows test messages are now
  localized from the canonical locale files.

### Validation

- `npm run i18n:check` passes for en, de and zh-Hant with 820 canonical keys;
  the generated browser and installer locale modules are synchronized.
- JavaScript syntax checks pass; the workspace is not a Git checkout, so no
  Git diff validation was available.
- The complete project test suite passes with 306 tests and 0 failures.
- Windows visual theme application, physical multi-monitor behavior, a real
  GitHub Windows runner, code signing and installer install/uninstall behavior
  remain pending real Windows/release validation.

## [1.2.7.9] - 2026-11-25

### Added

- **BOCKIS Windows Style Integration 1.0:** required Windhawk 1.7.3 runtime
  detection in Theme Studio, with official setup links for the File Explorer
  Styler and Taskbar Styler pilot mods. Mods and their settings are never
  installed, updated or overwritten automatically.
- **Graphical installer component selection:** dark WinForms bootstrapper with
  categories, descriptions, summary and explicit confirmation. Windhawk,
  Rainmeter, desktop/Start-menu shortcuts and launch-after-install are
  user-selectable. Windhawk requires explicit consent; setup aborts if it is
  declined, and existing installations are reused. Choices are passed to NSIS
  via `EDEX_INSTALL_*` variables. Silent Windhawk setup (`/S /STANDARD`) and
  tray-only start after installation are optional.
- **Automated Windows installer build:** GitHub Actions workflow
  (`windows-release.yml`) validates sources, runs tests, builds the NSIS
  setup and graphical bootstrapper, verifies `latest.yml`, writes
  `SHA256SUMS.txt` and prepares a draft release for `v*` tags. End users no
  longer need Node.js or npm.
- **Three-level settings navigation:** main categories, collapsible submenus
  and dedicated views instead of one long scrolling page, including search.
- **Theme Studio subpages:** library, eDEX colors, windows & panels, live
  preview (with before/after comparison), Windows color manager and Windows
  Style Integration as independent pages sharing one theme draft; unsaved
  theme drafts are flagged in the navigation and settings footer.
- **Text color roles:** separate `colors.text`, `colors.heading`,
  `colors.secondaryText` and `colors.buttonText`, exposed as CSS variables;
  existing themes fall back to the accent color.
- **BOCKIS Language Engine 2.0/2.1:** key-based i18n with English as canonical
  fallback plus German and Traditional Chinese (341 keys). Panels, Theme
  Studio and the installer bootstrapper use stable keys; installer strings are
  generated from the same locale files. `i18n:check` runs before tests and
  builds. A legacy compatibility layer still covers unmigrated texts.
- **First Run Experience 1.0:** six-step setup wizard (language, monitors,
  theme, optional features, summary) on the primary monitor, saved atomically;
  existing profiles are migrated as already set up.
- **Desktop Spotlight Tour 1.1:** optional four-step guided tour after setup,
  replayable from the settings.
- **Panel Tour 1.0–2.3:** first-add introductions for all 21 panel types with
  common zone basics, targeted spotlights on real setup controls, an
  interactive learning mode and temporary live previews that are only
  persisted through the regular panel-setup save.

### Fixed

- Panel Tour buttons were not clickable because the tour overlay was missing
  from the desktop hit-test; the spotlight no longer darkens the highlighted
  panel (2.3.1 hotfix).
- Theme Studio crashed on mount when the taskbar fields were missing
  (`Cannot set properties of null`).
- Keep Windows and Windhawk subpages attached while assembling Theme Studio,
  fixing initialization failing on `replaceChildren` and leaving colors empty.
- Collapsed settings submenus stayed visible because CSS overrode the `hidden`
  attribute; expanding a category no longer switches the active page.
- Settings dialog was capped at 760 px; it now uses up to 1420 px, and the
  embedded Theme Studio switches to one column in narrow layouts.
- "Windows & panels" submenu pointed to the desktop section.
- Language switching no longer degrades text through repeated translation.
- Saving a theme preserves JSON fields not managed by the editor.
- Windows registry backups recover interrupted transactions after a process
  exit and offer an emergency restore when the journal is damaged.

### Validation

- `npm run i18n:check`, `npm run panel-tour:check` and
  `npm run release:preflight` passed.
- JavaScript syntax checks passed for all runtime files.
- Project tests passed; the Windows installer was built and verified.
- Windows 11/Electron runtime, multi-monitor and installer UI tests are still
  pending.

## [1.2.7.8] - 2026-11-24

### Fixed

- Detect missing Windows registry keys and values without relying on localized
  `reg.exe` error messages, preventing repeated sync failures on non-English
  Windows installations.

## [1.2.7.7] - 2026-11-24

### Fixed

- Sync the accent color to DWM and Explorer accent values, with separate
  Start/taskbar and window-title display switches.
- Save managed Windows registry values in a versioned atomic backup and roll
  back partial apply/restore operations on failure.

## [1.2.7.6] - 2026-11-19

### Added

- Theme-aware hardware dashboard with CPU/GPU gauges, RAM/VRAM, drive capacities, network throughput and fan readings; unavailable sensors remain explicit.

### Fixed

- Use the full workspace height during startup so saved bottom task-panel positions are not moved to the top.

## [1.2.7.5] - 2026-11-19

### Added

- LibreHardwareMonitor/PawnIO sensor panel and an installer prerequisite check.

## [1.2.7] - 2026-10-22

### Added

- Centralized file-tag color definitions delivered to the renderer through IPC.
- GPL-3.0 license text in the repository.
- OpenSSH sessions directly inside terminal panes through the existing ConPTY/xterm.js bridge.
- OpenSSH-only terminal mode with saved SSH profiles.
- Per-monitor UI scaling in the settings dialog, including independently scaling modal and action controls.
- Optional startup preset selection with per-monitor layout and UI-scale restoration.

### Improved

- Consolidated runtime assets under the root `assets/` directory.
- Replaced the oversized boot logo PNG with a transparent WebP asset.
- Regenerated the Windows application icon with multiple resolutions.
- Enabled executable resource editing so the application icon is embedded in the packaged EXE.
- Improved Windows desktop icon restoration and stale hidden-icon recovery.
- Added keyboard-driven TRON terminal configuration for the optional Rainmeter installation.
- Corrected Snap-Grid occupancy for panels touching zone boundaries and adjacent grid cells.
- Added ordered shutdown cleanup for active ConPTY, PowerShell, and SSH terminal sessions.

### Validation

- JavaScript syntax checks passed for the changed runtime files.
- All project tests passed (`4/4`).
- Windows x64 NSIS installer built successfully with the application icon embedded.

## [1.2.6] - 2026-10-20

### Added

- Explorer-style navigation inside folder panels with back, forward, parent-folder, and refresh controls.
- Local folder search.
- Safe previews for supported text, source, structured-data, and image files.
- File properties showing name, path, type, size, and modification date.
- Copy, cut, paste, and move actions in folder-panel context menus.
- Internal drag-and-drop between folder panels and import by dragging files from Windows Explorer.

### Improved

- Opening a subfolder now navigates within the current folder panel instead of always creating another panel.
- Folder listings expose modification timestamps for properties and sorting-related UI needs.
- Preview handling rejects unsupported files and files larger than 2 MB.

### Validation

- JavaScript syntax checks passed for the changed runtime files.
- All project tests passed (`4/4`).
- Windows x64 NSIS installer built successfully.
