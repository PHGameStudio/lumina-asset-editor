# Lumina Asset Editor

Minimal standalone segment editor for Lumina assets.

Current scope:
- empty canvas
- three unit segment layers: `vertical`, `diag_left`, `diag_right`
- sidebar layer switching
- canvas only shows and edits the currently selected segment direction
- local `localStorage` draft persistence

## Run locally

Prerequisite: Node.js

1. Install dependencies:
   `npm install`
2. Start the editor:
   `npm run dev`
3. Build for production:
   `npm run build`

From the Lightpath repo root, you can also launch it with:

`./lumina-asset-editor`
