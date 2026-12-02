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

The outgoing owner sends one decision, the evidence behind it, the person taking the next shift, and a reply deadline. Opening the page displays the decision. The incoming owner can mark it as read, ask a focused callback question, and explicitly acknowledge the decision. The outgoing owner answers in the same handoff. Visible timestamps show when each step happened, and an overdue indicator flags a handoff still waiting for a response past its deadline.

In the demo, Maya Chen asks Jordan Lee to hold a checkout rollback until the next error-rate check. Jordan reads Maya’s evidence, asks which metric to use, and acknowledges the decision after Maya clarifies. Each person chooses their next action and can see when the handoff is complete.

Decision Pager runs in a desktop browser with synthetic incident data and requires no sign-in. Maya creates one invitation for Jordan. After Jordan opens it in a second browser, both browsers automatically see new activity on the same handoff. A solo mode lets one person try both roles locally.

### Judge testing instructions

[Open Decision Pager](https://decision-pager-kiroween-2026.simon0990.chatgpt.site) in a desktop browser. No sign-in is required.

1. Select **Outgoing shift** to play Maya Chen. Select **Create live link**, then open the URL from **Invite Jordan Lee** in a separate desktop browser profile. Keep Maya’s original tab open.
2. As Jordan in the second profile, select **Mark as read**, then **Request callback**. Enter “Which metric should I use for the next check?” and select **Send question**.
3. In Maya’s original tab, wait for **Maya Chen needs to answer**. Select **Send clarification**, enter “Use the checkout error rate over the last five minutes. Roll back only if it exceeds 2%.” Select **Send clarification** to submit.
4. In Jordan’s existing invite tab, wait for Maya’s answer and select **Acknowledge**. Both tabs show the completed handoff and timestamped activity.
5. For a solo walkthrough, start from the base app URL and use the **Incoming shift** and **Outgoing shift** buttons to play both roles in one browser.

## Internal preparation

### Devpost fields to complete

| Field | Status |
| --- | --- |
| Functional app URL | [Public deployment](https://decision-pager-kiroween-2026.simon0990.chatgpt.site). Verify the live handoff revision in two clean browser profiles before submission. |
| Public GitHub URL | [Public GitHub repository](https://github.com/simon0990/kiroween-2026). |
| Public YouTube URL | Add the video URL once the video is publicly visible. |
| How Kiro was used | Write after a verified Kiro development session. See the notes below. |

### Kiro use and eligibility

- Codex created the local `.kiro` spec and steering scaffold. An authenticated Kiro session and a Kiro model run have yet to be verified. Keep that distinction in any eventual write-up.
- During the submission period, use an available official Kiro surface for substantive development work. The open spec task asks Kiro to design and implement a way to inspect both revisions when two handoff histories conflict, and then test that recovery path. Verify the result and save evidence of the actual prompt or task, the resulting change, and its test result. Then write the Devpost field from those records.
- The rules require actual Kiro use in building a working app, and judges determine whether the use was sufficient. The project must be created during the submission period. Standard frameworks, libraries, and starter templates may be used, and other incorporated pre-existing work must be disclosed. [Kiroween 2026 official rules](https://kiroween.devpost.com/rules)
- The official resources list Kiro access options and an optional credit request process for participants. The credit request deadline was December 1, 2026 at noon PT. Requests required a Kiro account and ID verification. [Kiroween 2026 resources](https://kiroween.devpost.com/resources)

### Final checks for the entrant

- After verifying the hosted live handoff, leave the public app available without charge or restriction through January 29, 2027 at 1:00 p.m. PT. Use the hosted app in the published testing instructions. [Kiroween 2026 official rules](https://kiroween.devpost.com/rules)
- Confirm the public GitHub repository contains the source, assets, setup instructions, a detectable open-source license, and the tracked root `.kiro` directory. [Kiroween 2026 submission requirements](https://kiroween.devpost.com/#requirements)
- Verify the public YouTube link from a signed-out browser. The demo should run under three minutes and show the app working in a desktop browser. Submit the English materials before December 4, 2026 at 2:00 p.m. PST, which is December 5 at 7:00 a.m. KST. The entrant reviews and submits the final entry. [Kiroween 2026 official rules](https://kiroween.devpost.com/rules)
