# Provider-editor account icon alignment screenshots

Synthetic Playwright fixtures for the ChatGPT provider editor (`?view=providers&edit=codex`) account-icon layout bug.

Every address in these images is an `@example.invalid` test account. There are no real accounts or personal addresses.

`before-*` is unpatched `main` (e5017451c). `after-*` is the proposed fix on `pr/provider-edit-icon-alignment`. Chinese UI, light theme, 1280px (two-column 账号 / 模型 editor) and 900px, Chromium and WebKit.

Playwright WebKit and real Safari 26.5.2 on this machine already laid the unpatched discs out with a 9px gap and no overlap. These shots document the two-column editor the report describes, and that the defensive CSS/JS change does not alter the layout on those engines. The overlap was reported from macOS Safari on the web UI; please compare with the window that showed it.

- `before-webkit-zh-1280-editor.png`, `after-webkit-zh-1280-editor.png`
- `before-webkit-zh-900-editor.png`, `after-webkit-zh-900-editor.png`
- `before-chromium-zh-1280-editor.png`, `after-chromium-zh-1280-editor.png`
- `before-chromium-zh-900-editor.png`, `after-chromium-zh-900-editor.png`
