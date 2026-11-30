---
inclusion: always
---
# Technical steering

Use static HTML, CSS, and browser ES modules. `dist/` contains the complete app and can be served directly. Keep transitions and snapshot validation independent of the DOM. The app imports snapshots from a URL fragment. Treat that data as untrusted and render its strings as text. Preserve valid version 1 snapshots when extending behavior.

Use `npm test` for the state-machine and snapshot tests. Verify flow changes with a clean browser and check the keyboard path through dialogs and the role selector.
