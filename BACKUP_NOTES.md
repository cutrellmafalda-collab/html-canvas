# Backup Notes

Checkpoint: html compositor 0.2 baseline

Created: 2026-06-29

## Git Status

`C:\Users\Administrator\plugins\html-canvas` is not a git repository.

Command checked:

```powershell
git status -sb
```

Result:

```text
fatal: not a git repository (or any of the parent directories): .git
```

## Plugin Version

Plugin name: `html-canvas`

Current source version:

```text
0.1.0+codex.20260629122628
```

Installed cache root:

```text
C:\Users\Administrator\.codex\plugins\cache\personal\html-canvas\0.1.0+codex.20260629122628
```

## Service

Current local service URL:

```text
http://127.0.0.1:43231/
```

Port status at checkpoint:

```text
127.0.0.1:43231 Listen PID 23644
```

## Current Source File State

Tracked manually because there is no git repository:

```text
.codex-plugin/plugin.json
BACKUP_NOTES.md
index.html
package.json
package-lock.json
scripts/start-html-canvas.ps1
scripts/start-html-canvas.sh
skills/html-canvas-open/SKILL.md
skills/html-canvas-open/agents/openai.yaml
src/main.js
src/styles.css
```

Generated or installed local artifacts:

```text
dist/
node_modules/
```

These are ignored by `.gitignore` and can be regenerated with `npm install` and `npm run build`.

## Baseline Features

The 0.2 baseline models each design as:

```text
artboard = background slot + editable HTML + CSS + fusion patch metadata
```

Implemented capabilities:

- HTML/CSS artboard rendering
- Inspector, Source, and Assets panels
- Selectable DOM nodes with selector, text, and region metadata
- Inline text editing through double click
- Background slot replacement
- Fusion patch placeholder metadata
- PNG export
- JSON export
- Basic HTML sanitization for scripts and dangerous event attributes

## Verified Commands

The following checks passed before this checkpoint:

```powershell
node --check src\main.js
npm run build
python C:\Users\Administrator\.codex\skills\.system\skill-creator\scripts\quick_validate.py C:\Users\Administrator\plugins\html-canvas\skills\html-canvas-open
python C:\Users\Administrator\.codex\skills\.system\plugin-creator\scripts\validate_plugin.py C:\Users\Administrator\plugins\html-canvas
codex plugin add html-canvas@personal
```

Runtime check:

```powershell
curl.exe --noproxy "*" -I --max-time 5 http://127.0.0.1:43231/
```

Observed result:

```text
HTTP/1.1 200 OK
```

Browser verification completed:

- Page opened at `http://127.0.0.1:43231/`
- Source panel showed editable HTML and CSS
- Fusion patch placeholder creation worked for the selected headline node
- No current-page console warnings or errors were observed during verification

Note: a final automated browser reload was blocked by browser policy, so it was not retried through another browser-control path.
