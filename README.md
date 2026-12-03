# Decision Pager

Decision Pager revives the two-way pager for on-call shift changes. Maya asks Jordan to wait for the next checkout error-rate check before rolling back. Jordan reads the evidence and puts the handoff on hold because the checkout error dashboard is inaccessible. Maya records that access has been restored, and Jordan acknowledges. One page captures the decision, evidence, incoming owner, deadline, and activity history.

[Open Decision Pager](https://decision-pager-kiroween-2026.simon0990.chatgpt.site)

## Run locally

With Node.js 24 or later, run these commands from the repository root:

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:8077](http://127.0.0.1:8077) in a desktop browser. The dev command builds and serves the worker with an in-memory SQLite database. Restarting it clears local live handoffs. The hosted configuration uses D1. Run `npm test` for the automated tests.

## Try the live handoff

1. Open the base app URL in a desktop browser. If you have already used the seeded handoff, select **Reset demo**.
2. Select **Outgoing shift** to play Maya Chen. Select **Create live link**, copy the URL from **Invite Jordan Lee**, and open it in a second browser profile. Keep Maya’s original tab open.
3. As Jordan in the second browser, select **Mark as read**. Select **Place on hold**, enter “I cannot access the checkout error dashboard.” and submit the hold. The page stays open and shows that Maya needs to act.
4. In Maya’s original tab, wait for the hold reason to appear. Select **Resolve and request acknowledgment**, enter “You now have access to the checkout error dashboard.” and submit the resolution.
5. In Jordan’s original invite tab, wait for the resolution and select **Acknowledge**. Both views show the completed handoff and timestamps in **Handoff activity**.

An active live tab checks for updates every 2.5 seconds and refreshes on focus. Both participants keep their original tabs. The creator can resend the same invitation with **Copy invite link**. Each live URL grants its holder the assigned role, so use synthetic information and share the invite only with the intended participant.

A handoff supports one hold and up to three callback rounds. Resolving a hold keeps the handoff open until the incoming owner acknowledges.

## Try a callback

For a question such as “Which metric should I use for the next check?”, choose **Request callback** and **Send question** as Jordan after marking a fresh page as read. As Maya, use **Send clarification** to answer. Jordan can then **Acknowledge**.

## Try it in one browser

The base app opens as Jordan Lee in **Incoming shift**. After Jordan submits the hold or callback, switch to **Outgoing shift** to resolve the hold or answer the question. Return to **Incoming shift** to acknowledge. Role switches in this solo demo stay local to the browser. **New page** opens the composer for another synthetic handoff. **Copy snapshot instead** exports the current state as a shareable URL. Recipients exchange a fresh snapshot after each reply when using this option. If two snapshots for the same handoff contain different replies, the app shows both timelines before opening either version.

## Hackathon material

- [Decision Pager spec](.kiro/specs/decision-pager/)
- [Hold and resolution spec](.kiro/specs/blocked-handoff/)
- [Kiro workspace evidence](.kiro/README.md)
- [English Devpost draft](SUBMISSION.md)
- [2:30 demo recording kit](DEMO.md)

Released under the [MIT License](LICENSE).
