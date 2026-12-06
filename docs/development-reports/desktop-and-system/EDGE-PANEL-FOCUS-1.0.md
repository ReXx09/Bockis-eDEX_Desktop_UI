# BOCKIS Edge-Zone Focus 1.0

## Goal

The 1/2–1/4 Snap Grid works with the central scaling-zone geometry. Applying it to an edge-zone panel could resize it across the entire monitor and invalidate its positioning.

## Behavior

- For panels whose saved `zone` is `edge`, the former Snap Grid header button becomes a **Focus** button (⤢). The context menu offers **Focus in scaling zone** instead of Snap Grid and its size presets.
- Focus enlarges the **existing live panel** inside the current monitor’s central scaling zone, with a screen dimmer behind it. This is a *presentation-only DOM override*: panel `zone`, grid coordinates, size, locking, and monitor assignment do not change or persist.
- Close via the same header button (⤡), Escape, or clicking outside the panel. Leaving focus restores the panel’s original inline position and size, so it returns to the edge zone.
- Rebuilding the workspace closes focus first, so settings changes and monitor refreshes cannot leave a stale overlay. Dragging and resizing are blocked while focused. Opening Setup, minimizing or opening the context menu closes focus first.
- The original Snap Grid remains unchanged on central-zone panels and desktop/path cards.
- When the scaling zone is too small, no focus opens and BOCKIS shows a localized message.

## Files

- `src/renderer/edge-panel-focus.js` — pure zone checks and focus geometry.
- `src/renderer/edge-panel-focus.css` — dimmer and focused card styling.
- `src/renderer.js` — policy, focus lifecycle, buttons and menus.
- `src/index.html` — module registration.
- `src/locales/{en,de,zh-Hant}.json` — localized labels.
- `test/edge-panel-focus.test.js` — policy and geometry regression tests.

## Manual Windows 11 checks (required)

1. Place the weather panel in the edge zone, then click the ⤢ icon. Verify it expands **inside the scaling zone** while the edge-zone saved coordinates remain unchanged.
2. Close with ⤡, Escape and outside click on separate attempts. Verify the panel returns exactly to its previous position and dimensions.
3. Repeat with locked and un-locked panels, and switch to another monitor / change layout settings while focused.
4. For a scaling-zone panel, check that the original Snap Grid (½/¼) still works.
5. Check after restarting eDEX that no temporary focus position was saved.
6. Check panels with embedded content (especially Terminal, DDJ, Task Dock) for visual resizing and click-through in the actual Windows Electron runtime.

These code-level tests cannot replace a real Windows/Electron visual test.
