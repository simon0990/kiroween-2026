# Decision Pager design

## Interaction

The pager shows the decision and current status first. Evidence sits below the device. Next to it, the reply deadline and role-specific response help the operator decide what to do. The activity history records who did what and when, including questions and clarifications. Narrow screens stack the same regions in reading order.

## State transitions

```mermaid
stateDiagram-v2
    [*] --> Sent
    Sent --> Read: Incoming shift marks as read
    Read --> Callback: Incoming shift asks
    Callback --> Clarified: Outgoing shift answers
    Clarified --> Callback: Incoming shift asks again
    Read --> Acknowledged: Incoming shift accepts
    Clarified --> Acknowledged: Incoming shift accepts
    Acknowledged --> [*]
```

The page is a versioned record with immutable core details and an append-only activity list. The transition rules live in `dist/pager.mjs`. Timestamps use Unix milliseconds and are displayed in the browser’s time zone. Overdue is derived from the deadline while open. Questions and answers may repeat for up to three rounds, which keeps the URL payload bounded.

## Storage and transfer

The hosted Worker serves the HTML, CSS, and modules, and stores live pages in D1. The creator and invitee use separate URLs with role-specific tokens in their fragments. The browser sends the token as an authorization header, and D1 stores its digest. Actions use the latest observed event count as a revision and commit only if that revision still matches the row. An active tab requests updates every 2.5 seconds and when it regains focus. Use synthetic details on shared pages.

The solo mode caches its active page in `localStorage`. Optional snapshot links carry a base64url copy in the fragment and support manual exchange. On import, validate the version, fields, bounds, and event order before rendering. Use text nodes for imported content. Keep the longer history when one is a prefix of the other. When matching pages have different events, render both timelines in a comparison dialog and preserve the local copy until the user chooses the incoming version.
