# Decision Pager — YouTube recording kit

## Timed script

Target runtime is 2:30. Record the working app in a desktop browser and leave a short pause on each visible state change.

| Time | On screen | Narration |
| --- | --- | --- |
| 0:00–0:20 | Start on the seeded handoff as incoming owner Jordan Lee. Keep the decision, evidence, owner, and deadline in frame. | “You’re taking over an on-call shift. Checkout errors just spiked, and you need to know whether to roll back. Decision Pager revives the pager as a two-way handoff. It fits one decision, the evidence, the next owner, and the deadline on a single page.” |
| 0:20–0:46 | Highlight the checkout decision, 6.4% to 1.1% change, 2% threshold, and reply deadline. Click **Mark as read**. Show the read timestamp and the separate acknowledgment state. | “Maya Chen is handing checkout to Jordan Lee. Errors dropped from six point four to one point one percent after a feature flag was disabled. The decision is to hold the rollback and check again in five minutes. Jordan marks the page as read. The timeline records when it was read, and Jordan still has to acknowledge the decision.” |
| 0:46–1:12 | Click **Request callback**, enter the question below, and submit it. Hold on the question and the updated timeline. | “Jordan needs one detail before taking over. Which metric should I use for the next check? The callback sits alongside the original decision so Maya can answer in context.” |
| 1:12–1:39 | Select **Outgoing shift** and **Send clarification**. Enter the clarification below and click **Send clarification**. Hold on the reply. | “I’ll switch to Maya’s view in the same browser. Maya sees the callback and clarifies: use the checkout error rate over the last five minutes, and roll back only if it exceeds two percent.” |
| 1:39–2:04 | Switch back to Jordan, show the clarification, then click **Acknowledge**. Hold on the completed state and walk down the timestamped timeline. | “Back on Jordan’s shift, the answer is visible next to the original evidence. Jordan can now acknowledge the handoff. The timeline shows the timestamps for the read receipt, callback, clarification, and acknowledgment. If the deadline passes while a reply is still due, the handoff shows as overdue.” |
| 2:04–2:30 | Click **Copy handoff link**, then open the copied URL in a clean second desktop profile. Keep the acknowledgment visible. Finish on the app. | “The demo runs in the browser with synthetic data. A copied handoff link carries the page’s current state to another browser. After a reply, you send back a fresh link. Decision Pager gives the next shift a clear decision and a way to ask a question before they take responsibility.” |

## Rehearsal and test route

1. Open [Decision Pager](https://decision-pager-kiroween-2026.simon0990.chatgpt.site) in desktop profile A. Start at the base URL and use **Reset demo** if the fixture has already been used. Select the incoming view and confirm Jordan Lee is receiving the page from Maya Chen.
2. Verify the fixture reads **Hold the checkout rollback until the next error-rate check.** The evidence should read “Checkout errors fell from 6.4% to 1.1% after the feature flag was disabled. At the next five-minute check, roll back only if errors exceed 2%.” Check that the owner and reply deadline appear on screen.
3. Select **Mark as read**. Confirm the timeline records the action and the handoff still awaits an acknowledgment.
4. Select **Request callback**. Enter **Which metric should I use for the next check?** and submit the question. Verify it appears on the page.
5. Select **Outgoing shift** and **Send clarification**. Enter **Use the checkout error rate over the last five minutes. Roll back only if it exceeds 2%.** Select **Send clarification** and verify the answer appears alongside Jordan’s question.
6. Switch back to incoming owner Jordan Lee. Select **Acknowledge** and confirm the final state, with read, callback, clarification, and acknowledgment timestamps visible.
7. Select **Copy handoff link**. Open that URL in a separate desktop profile B and confirm it shows the acknowledged snapshot. For a full cross-browser rehearsal, reset profile A, post the question there, and copy a fresh link to profile B. Reply as Maya in B, copy the updated link back to A, and acknowledge as Jordan. To see the acknowledgment in B, open the new acknowledged snapshot from A.
8. Return to the base URL in profile A and use **Reset demo** to restore the seeded page before recording.

## Recording and publishing checklist

- [ ] Rehearse the full role switch and link opening once. Keep profile B ready to open the link, with a blank tab and synthetic data only.
- [ ] Use a clean desktop browser window with readable text and an uncluttered capture area. Close unrelated tabs and disable system notifications. Keep credentials, account pages, clipboard history, and personal information out of the capture.
- [ ] Use the live interface for the handoff, and pause briefly on the read timestamp, callback, clarification, and end state.
- [ ] Use English narration. Review any auto-generated captions, especially the names, percentages, and rollback threshold.
- [ ] Export under three minutes. Use material you own or have permission to show. Publish on YouTube as **Public**, verify the watch URL in a signed-out browser, and save it for the Devpost entry. [Kiroween 2026 official rules](https://kiroween.devpost.com/rules)

## YouTube title and description

**Title**

Decision Pager | Kiroween 2026 Resurrection Demo

**Description**

Decision Pager brings the two-way pager back for on-call shift changes. Maya Chen sends Jordan Lee a checkout decision, the evidence, and a reply deadline. Watch Jordan mark the page as read, ask a focused callback question, and acknowledge the handoff after Maya replies.

The desktop browser demo uses a synthetic checkout incident. Switch roles to try the full handoff in one browser, or pass the latest handoff link between browsers.

Working demo — https://decision-pager-kiroween-2026.simon0990.chatgpt.site

Source code — https://github.com/simon0990/kiroween-2026

## Internal preparation

This product demo script leaves Kiro usage for the separate Devpost write-up. Once Kiro has actually been used on the project, retain a dated record of the development task, changes, and verification for that write-up. Use that evidence for any Kiro footage or claims added later.
