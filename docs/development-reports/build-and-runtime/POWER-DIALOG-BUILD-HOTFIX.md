# Power dialog and build regression hotfix (1.2.8.1)

Base: BOCKIS-1.2.8.1-HardwareMonitor-Gaugefarben.zip.

- Native modal dialogs (including nested confirmations) now hold overlay mouse capture; capture is resynchronized on close.
- The power dialog disables inputs while an action is pending, awaits a successful layout/preset save, and retains the dialog on save or quit IPC rejection. Cancel is the safe initial focus. Native controls use the active theme.
- Renderer cleanup is no longer irreversible before quit IPC acceptance; existing main-process before-quit cleanup still owns native desktop restoration. A successful IPC response means the request was accepted, not that Windows has already completed shutdown.
- The five existing panel-transfer tests had stale synchronous confirmation fixtures after introducing async themed confirmation. Fixtures now explicitly simulate confirmation and await the asynchronous transfer.
- Gauge metadata is available through separate detailed read methods, while the shared legacy slot-reading contract remains unchanged. Desktop and plugin model sources are identical; the bundled TPP has been synchronized. Free memory and disk capacity use inverse utilization for color; unrelated metrics keep the theme color. The shared SVG export includes the palette variables.
- All three language files have updated dialog status messages; generated locales were regenerated.

Validation: Node 22.16.0, npm test: 425 total, 423 pass, 0 fail, 2 skipped. Chromium component test with simulated IPC: modal capture, cancel, nested confirmation, save failure, quit rejection and retry passed. Windows installer, native UAC, actual shutdown and hardware sensors were not tested. Source preflight fails on five missing core fonts in the supplied archive; Build-BOCKIS.bat already offers to download them from the official source. No changes to build BAT, signing or GitHub Actions. No Windows installer screenshot text was accessible in this session; other installer errors may remain.
