# Decision Pager — YouTube recording kit

## Timed script

Target runtime is 2:30. Record the working app in two desktop browser profiles. Put Maya and Jordan side by side when capturing updates if the text is readable.

| Time | On screen | Narration |
| --- | --- | --- |
| 0:00–0:22 | Start on the checkout fixture. Select **Outgoing shift** for Maya. Point to the decision, evidence, incoming owner, and deadline. | “You’re taking over an on-call shift. Checkout errors just spiked, and you need to know whether to roll back. Decision Pager revives the pager as a two-way handoff. Maya sends Jordan one decision, the evidence, and a reply deadline.” |
| 0:22–0:48 | Select **Create live link**. Show the **Invite Jordan Lee** dialog with the URL field masked in the recording. Open the invite once in profile B and return to the app view. | “Errors dropped from six point four to one point one percent after a feature flag was disabled. Maya is holding the rollback until the next five-minute check. She creates an invite for Jordan, who opens it in a second browser.” |
| 0:48–1:12 | In Jordan’s invite tab, select **Mark as read**. Show the read timestamp and the separate **Acknowledge** action. Select **Request callback**, enter the question below, and select **Send question**. | “Jordan marks the page as read. That records a receipt, and taking ownership is a separate action. Jordan needs one detail before doing that and asks which metric to use for the next check.” |
| 1:12–1:39 | Show Maya’s original tab update to **Maya Chen needs to answer**. Select **Send clarification**, enter the reply below, and submit. | “Maya’s original tab updates with Jordan’s question. She can answer alongside the initial evidence: use the checkout error rate over the last five minutes, and roll back only if it exceeds two percent.” |
| 1:39–2:05 | Show the answer appear in Jordan’s existing invite tab. Select **Acknowledge** there, then show the completed handoff in Maya’s original tab. | “The answer appears in the same tab Jordan opened at the start. Jordan acknowledges the decision. Both browsers now show the handoff is complete. Maya can see who took ownership and when.” |
| 2:05–2:30 | Hold on **Handoff activity** and the closed status. Keep the read, callback, clarification, and acknowledgment timestamps visible. | “The activity shows when Jordan read the page and asked a question, when Maya answered, and when Jordan acknowledged. The handoff can also show when a reply is overdue. In this demo, one invite carried a synthetic checkout decision all the way through the shift change.” |

## Rehearsal and test route

1. Open the app in desktop profile A from its base URL. Select **Reset demo** if the fixture has already been used, then select **Outgoing shift**. Confirm the page shows Maya Chen handing off to Jordan Lee.
2. Verify the decision is **Hold the checkout rollback until the next error-rate check.** The evidence reads “Checkout errors fell from 6.4% to 1.1% after the feature flag was disabled. At the next five-minute check, roll back only if errors exceed 2%.” Check that the reply deadline is visible.
3. Select **Create live link**. Copy the URL from **Invite Jordan Lee**, close the dialog, and open the URL in a separate desktop profile B. Keep Maya’s original tab open in A and check that B identifies Jordan as the incoming owner.
4. In B, select **Mark as read** and verify the read timestamp appears while the handoff still awaits acknowledgment. Select **Request callback**, enter **Which metric should I use for the next check?**, then select **Send question**.
5. In A, wait for **Maya Chen needs to answer**. The original tab checks for updates every 2.5 seconds while visible and refreshes when focused. Open **Send clarification**, enter **Use the checkout error rate over the last five minutes. Roll back only if it exceeds 2%.** and submit with **Send clarification**.
6. In Jordan’s same invite tab in B, let the reply appear and select **Acknowledge**. Confirm the completed handoff in both tabs and the read, question, clarification, and acknowledgment timestamps in **Handoff activity**.
7. If rehearsing again, select **Back to demo** in profile A, reset the demo, and create a fresh invite. Close the previous invite tab in profile B.

## Recording and publishing checklist

- [ ] Verify the two-browser flow on the hosted revision before recording for submission. Rehearse the complete handoff once, including the automatic updates. Keep a blank tab open in profile B.
- [ ] Use a clean desktop capture with readable text. Close unrelated tabs, disable system notifications, and keep credentials, account pages, clipboard history, and personal information out of the capture. Mask the role-bearing invite URL and address bars in the published video.
- [ ] Capture the read receipt, the question appearing for Maya, the answer appearing for Jordan, and the acknowledgment appearing on both screens. Pause long enough to make each state visible.
- [ ] Use English narration. Review any auto-generated captions, especially the names, percentages, and rollback threshold.
- [ ] Export under three minutes. Use material you own or have permission to show. Publish on YouTube as **Public**, verify the watch URL in a signed-out browser, and save it for the Devpost entry. [Kiroween 2026 official rules](https://kiroween.devpost.com/rules)

## YouTube title and description

**Title**

Decision Pager | Kiroween 2026 Resurrection Demo

**Description**

Decision Pager brings the two-way pager back for on-call shift changes. Maya Chen sends Jordan Lee a checkout decision, the evidence, and a reply deadline. A single invite opens the handoff in Jordan’s browser. Both browsers update automatically when the question, clarification, and acknowledgment are posted.

The demo uses a synthetic checkout incident. Open the app in a desktop browser to try either side of the handoff.

Working demo — https://decision-pager-kiroween-2026.simon0990.chatgpt.site

Source code — https://github.com/simon0990/kiroween-2026

## Internal preparation

This product demo script leaves Kiro usage for the separate Devpost write-up. Once Kiro has actually been used on the project, retain a dated record of the development task, changes, and verification for that write-up. Use that evidence for any Kiro footage or claims added later.
