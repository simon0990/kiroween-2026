---
inclusion: always
---
# Technical steering

Use HTML, CSS, and browser ES modules for the UI. The hosted Worker serves these files and the same-origin live handoff API backed by D1. Keep transitions and snapshot validation independent of the DOM. The API must enforce the sender and recipient permissions using the existing role-bound links and revision check. Preserve older live records and valid version 1 snapshots when extending behavior. Render user-provided strings as text.

Use `npm test` for the state machine, snapshot, and API tests. Use `npm run dev` to check changed flows in two independent browser profiles, including role permissions, dialog controls, and persistence on reload.
