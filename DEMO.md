# Decision Pager — YouTube recording kit

## Timed script

Target runtime is 2:30. Record in two desktop browser profiles. Show the profiles side by side for automatic updates if the text is readable.

| Time | On screen | Narration |
| --- | --- | --- |
| 0:00–0:22 | Start on the checkout fixture. Select **Outgoing shift** for Maya. Point to the decision, evidence, incoming owner, and deadline. | “You’re about to take over an on-call shift. Checkout errors just spiked, and you need to know what to do at the next check. Decision Pager revives the two-way pager for that moment. Maya sends Jordan one decision, the evidence behind it, and a reply deadline.” |
| 0:22–0:47 | Select **Create live link**. Show **Invite Jordan Lee** with the URL field masked. Open the invite once in profile B. Keep Maya’s original tab open. | “Errors dropped from six point four to one point one percent after a feature flag was disabled. Maya wants to wait for the next five-minute check before rolling back. Jordan opens her invite in a second browser.” |
| 0:47–1:14 | As Jordan, select **Mark as read**, then **Place on hold**. Enter the hold reason below and submit. Show that Maya is named as the next person to act. | “Jordan reads the page and discovers they can’t access the checkout error dashboard. Jordan places the handoff on hold and records the reason. The page stays open and shows that Maya needs to act next.” |
| 1:14–1:42 | Show the hold reason appear in Maya’s original tab. Select **Resolve and request acknowledgment**, enter the resolution below, and submit. Show the page waiting for Jordan. | “Maya sees the hold in the tab she already has open. In this scenario, she restores dashboard access and records that in the handoff. Resolving the hold asks Jordan to acknowledge once they’re ready.” |
| 1:42–2:08 | Show the resolution appear in Jordan’s existing invite tab. Select **Acknowledge** as Jordan. Show the completed handoff in Maya’s original tab. | “Jordan sees the resolution in the same invite tab and acknowledges the decision. Both browsers show that the handoff is complete. Maya can see who took ownership and when.” |
| 2:08–2:20 | Show **Handoff activity** with the read, hold, resolution, and acknowledgment timestamps. | “One invite carries the decision through the shift change. The activity shows who acted at each step and when.” |
| 2:20–2:30 | Show the Kiro requirements and the passing test result beside the completed handoff. | “I used Kiro Spec Mode to design this hold workflow and a Kiro hook to run the regression tests.” |

## Rehearsal and test route

1. Open the app in desktop profile A from its base URL. Select **Reset demo** if the fixture has already been used, then select **Outgoing shift**. Confirm the page shows Maya Chen handing off to Jordan Lee.
2. Verify the decision is **Hold the checkout rollback until the next error-rate check.** The evidence reads “Checkout errors fell from 6.4% to 1.1% after the feature flag was disabled. At the next five-minute check, roll back only if errors exceed 2%.” Check that the reply deadline is visible.
3. Select **Create live link**. Copy the URL from **Invite Jordan Lee**, close the dialog, and open the URL in a separate desktop profile B. Keep Maya’s original tab open in A and check that B identifies Jordan as the incoming owner.
4. In B, select **Mark as read** and confirm the read timestamp appears. Select **Place on hold**, enter **I cannot access the checkout error dashboard.** and submit the hold. Verify the handoff remains open, shows the reason, and names Maya as the next person to act.
5. In A, wait for the hold to appear. A visible live tab checks for updates every 2.5 seconds and refreshes when focused. Select **Resolve and request acknowledgment**, enter **You now have access to the checkout error dashboard.** and submit. Verify the page shows Jordan as the next person to act.
6. In Jordan’s same invite tab in B, let the resolution appear and select **Acknowledge**. Confirm the completed handoff in both tabs and the read, hold, resolution, and acknowledgment timestamps in **Handoff activity**.
7. To rehearse the callback route separately, use **Back to demo**, reset, and create a fresh invite. After marking the fresh page as read, Jordan uses **Request callback** and **Send question** to ask “Which metric should I use for the next check?” Maya uses **Send clarification** to answer “Use the checkout error rate over the last five minutes. Roll back only if it exceeds 2%.” Jordan then acknowledges.

## Recording and publishing checklist

- [ ] Verify the two-browser hold and resolution route on the hosted revision before recording for submission. Rehearse once, including automatic updates. Keep a blank tab open in profile B.
- [ ] Use a clean desktop capture with readable text. Close unrelated tabs, disable system notifications, and keep credentials, account pages, clipboard history, and personal information out of the capture. Mask the role-bearing invite URL and address bars in the published video.
- [ ] Capture the read receipt, hold reason appearing for Maya, resolution appearing for Jordan, and acknowledgment appearing on both screens. Pause long enough to read each state. Dashboard access is part of the synthetic scenario.
- [ ] Use English narration. Review any auto-generated captions, especially the names and percentages.
- [ ] Export under three minutes. Use material you own or have permission to show. Publish on YouTube as **Public**, verify the watch URL in a signed-out browser, and save it for the Devpost entry. [Kiroween 2026 official rules](https://kiroween.devpost.com/rules)

## YouTube title and description

**Title**

Decision Pager | Kiroween 2026 Resurrection Demo

**Description**

Decision Pager brings the two-way pager back for on-call shift changes. Maya Chen sends Jordan Lee a checkout decision, the evidence, and a reply deadline. Jordan places the handoff on hold because the checkout error dashboard is inaccessible. Maya records the resolution and Jordan acknowledges. One invite connects both browsers for the whole exchange.

The demo uses a synthetic checkout incident. Open the app in a desktop browser to try either side of the handoff.

Working demo — https://decision-pager-kiroween-2026.simon0990.chatgpt.site

Source code — https://github.com/simon0990/kiroween-2026

## Internal preparation

For the final shot, show the [hold requirements](.kiro/specs/blocked-handoff/requirements.md) and the passing `npm test` output. The [Kiro workspace evidence](.kiro/README.md) records the verified hook run and the earlier snapshot recovery work.
