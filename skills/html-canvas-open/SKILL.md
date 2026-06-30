---
name: html-canvas-open
description: Open the local HTML Canvas compositor workspace for editable HTML/CSS artboards with background slots and fusion patch metadata.
---

# HTML Canvas Open

Use this skill when the user wants to open, launch, or work in the HTML Canvas compositor workspace.

The workspace models each design as:

```text
artboard = background slot + editable HTML + CSS + fusion patch metadata
```

It is useful for testing live poster, UI, banner, and landing-page hero ideas before integrating them into Cowart as a tldraw custom shape.

## Workflow

1. Start the local web service from the plugin root, using the active Codex workspace as the project directory.

On Windows:

```powershell
.\scripts\start-html-canvas.ps1 /path/to/user/project
```

On Unix-like shells:

```bash
./scripts/start-html-canvas.sh /path/to/user/project
```

The default URL is:

```text
http://127.0.0.1:43231/
```

If `HTML_CANVAS_PORT` is set, open that port instead.

2. Open the URL in the Codex in-app browser when browser control is available.

Use the Browser plugin's `control-in-app-browser` skill for browser setup and navigation.

## Notes

- Version 0.2 stores the editable compositor state in browser local storage and can export the artboard as PNG or JSON.
- The HTML preview sanitizes scripts and dangerous inline event handlers before rendering.
- Keep Cowart running separately; HTML Canvas uses port `43231` by default.
