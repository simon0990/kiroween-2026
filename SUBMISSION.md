# Decision Pager — Kiroween 2026 Devpost draft

## Devpost copy

### Project name

Decision Pager

### Category

Resurrection

### Tagline

A two-way pager for decisions that need a clear owner at shift change.

### Project description

At shift change, an on-call engineer can inherit a long incident thread and still have to figure out what decision was made, why it was made, and who is responsible for the next step. Decision Pager brings back the pager as a short, two-way handoff for that moment.

The outgoing owner sends one decision, the evidence behind it, the person taking the next shift, and a reply deadline. Opening the page displays the decision. The incoming owner can mark it as read, ask a focused callback question, or place it on hold with a reason when they cannot yet take responsibility. The outgoing owner can reply to the question or record how the blocker was resolved. The handoff stays open until the incoming owner explicitly acknowledges it. The page shows who needs to act next. Visible timestamps show when each step happened, and an overdue indicator flags a handoff still waiting for a response past its deadline.

In the demo, Maya Chen asks Jordan Lee to hold a checkout rollback until the next error-rate check. Jordan reads Maya’s evidence and puts the handoff on hold because the checkout error dashboard is inaccessible. Maya records that Jordan now has access and requests acknowledgment. Jordan acknowledges the decision, and both browsers show that the handoff is complete.

Decision Pager runs in a desktop browser with synthetic incident data and requires no sign-in. Maya creates one invitation for Jordan. After Jordan opens it in a second browser, both browsers automatically see new activity on the same handoff. A solo mode lets one person try both roles locally.

### Judge testing instructions

[Open Decision Pager](https://decision-pager-kiroween-2026.simon0990.chatgpt.site) in a desktop browser. No sign-in is required.

1. From the seeded checkout page, select **Outgoing shift** to play Maya Chen. Select **Create live link**, then open the URL from **Invite Jordan Lee** in a separate desktop browser profile. Keep Maya’s original tab open.
2. As Jordan in the second profile, select **Mark as read**, then **Place on hold**. Enter “I cannot access the checkout error dashboard.” and submit. Verify the page stays open and shows Maya as the next person to act.
3. In Maya’s original tab, wait for Jordan’s hold reason. Select **Resolve and request acknowledgment**, enter “You now have access to the checkout error dashboard.” and submit.
4. In Jordan’s existing invite tab, wait for the resolution and select **Acknowledge**. Verify both tabs show the completed handoff and timestamped activity for the read receipt, hold, resolution, and acknowledgment.
5. To try a callback instead, start with a fresh page. After marking it as read, use **Request callback** as Jordan and **Send clarification** as Maya before Jordan acknowledges. To play both roles locally, use **Incoming shift** and **Outgoing shift** from the base app URL.

### How Kiro was used

I used Kiro CLI to extend the initial Decision Pager prototype. In V3 Spec Mode, I used Kiro to define who can place a handoff on hold, who can resolve it, and when the incoming owner can acknowledge it. The workspace steering told Kiro to preserve role permissions, activity history, and existing links. The resulting design allows one hold per handoff so all three callback rounds still fit within the snapshot size limit.

Kiro implemented the hold and resolution in the shared transition model and browser UI. Its regression tests include a hold and a callback submitted at the same revision, where only one update can be saved. I used a Kiro Stop hook to run the test suite automatically at the end of a turn. The hook ran successfully and all 24 tests passed. I also used Kiro CLI in an earlier session to develop the comparison for snapshots with competing activity histories. [Kiro development record](https://github.com/simon0990/kiroween-2026/blob/main/.kiro/README.md)

## Internal preparation

### Devpost fields to complete

| Field | Status |
| --- | --- |
| Functional app URL | [Public deployment](https://decision-pager-kiroween-2026.simon0990.chatgpt.site). Follow the two-profile testing steps above. |
| Public GitHub URL | [Public GitHub repository](https://github.com/simon0990/kiroween-2026). |
| Public YouTube URL | Add the video URL once the video is publicly visible. |
| How Kiro was used | Drafted above. [Kiro workspace evidence](.kiro/README.md). |

### Kiro use and eligibility

- I used Kiro CLI on December 2 and 3 to extend the initial prototype with snapshot recovery and the hold and resolution flow described above. [Kiro workspace evidence](.kiro/README.md)
- The rules require actual Kiro use in building a working app, and judges determine whether the use was sufficient. The project must be created during the submission period. Standard frameworks, libraries, and starter templates may be used, and other incorporated pre-existing work must be disclosed. [Kiroween 2026 official rules](https://kiroween.devpost.com/rules)
- The official resources list Kiro access options and an optional credit request process for participants. The credit request deadline was December 1, 2026 at noon PT. Requests required a Kiro account and ID verification. [Kiroween 2026 resources](https://kiroween.devpost.com/resources)

### Final checks for the entrant

- Leave the public app available without charge or restriction through January 29, 2027 at 1:00 p.m. PT. Use the hosted app in the published testing instructions. [Kiroween 2026 official rules](https://kiroween.devpost.com/rules)
- Confirm the public GitHub repository contains the source, assets, setup instructions, a detectable open-source license, and the tracked root `.kiro` directory. [Kiroween 2026 submission requirements](https://kiroween.devpost.com/#requirements)
- Verify the public YouTube link from a signed-out browser. The demo should run under three minutes and show the app working in a desktop browser. Submit the English materials before December 4, 2026 at 2:00 p.m. PST, which is December 5 at 7:00 a.m. KST. The entrant reviews and submits the final entry. [Kiroween 2026 official rules](https://kiroween.devpost.com/rules)
