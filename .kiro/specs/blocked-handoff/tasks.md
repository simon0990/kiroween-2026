# Blocked handoff tasks

- [x] Define the hold and resolution roles, the explicit acknowledgment step, and the limits for the handoff history. _Requirements 1–4._
- [x] Implement the transitions and strict snapshot versions in the page model. Compare version 1 output with the previous release and verify that a hold plus three callback rounds still closes and fits the snapshot budget. _Requirements 1–5._
- [x] Exercise old live rows, role permissions, wrong and stale requests, and conflicting writes through the existing API. _Requirements 4 and 6._
- [x] Add the two actions and statuses to the UI. Reuse the message dialog and timeline, show the person who acts next, and preserve both histories in the snapshot comparison. _Requirements 5 and 7._
- [x] Verify the hold and callback routes in separate browser profiles, including reload and acknowledgment, and check version 2 snapshot import. _Requirements 7 and 8._
- [x] Run the regression suite and verify that the Kiro Stop hook launches it at the end of a turn.
- [x] Update the demo script, setup guide, and Devpost testing instructions to use the synthetic dashboard-access scenario. _Requirement 8._
