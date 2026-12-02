# Decision Pager

Decision Pager revives the two-way pager for on-call shift changes. Maya asks Jordan to hold a checkout rollback. Jordan reads the evidence, asks for the exact error-rate metric, and acknowledges the handoff after Maya answers. One page captures the decision, evidence, incoming owner, deadline, and activity history.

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
3. As Jordan in the second browser, select **Mark as read**, then **Request callback**. Enter “Which metric should I use for the next check?” and select **Send question**.
4. Return to Maya’s original tab. When it shows **Maya Chen needs to answer**, select **Send clarification**, enter “Use the checkout error rate over the last five minutes. Roll back only if it exceeds 2%.” Select **Send clarification** to submit it.
5. Return to Jordan’s original invite tab and select **Acknowledge** once the answer appears. Both views show the completed handoff and timestamps in **Handoff activity**.

An active live tab checks for updates every 2.5 seconds and refreshes on focus. Both participants keep their original tabs. The creator can resend the same invitation with **Copy invite link**. Each live URL grants its holder the assigned role, so use synthetic information and share the invite only with the intended participant.

## Try it in one browser

The base app opens as Jordan Lee in **Incoming shift**. Use **Mark as read** and **Request callback**, switch to **Outgoing shift** to send the clarification, and return to **Incoming shift** to acknowledge. Role switches in this solo demo stay local to the browser. **New page** opens the composer for another synthetic handoff. **Copy snapshot instead** exports the current state as a shareable URL. Recipients exchange a fresh snapshot after each reply when using this option. If two snapshots for the same handoff contain different replies, the app shows both timelines before opening either version.

## Hackathon material

- [Requirements, design, and tasks](.kiro/specs/decision-pager/)
- [Kiro workspace evidence](.kiro/README.md)
- [English Devpost draft](SUBMISSION.md)
- [2:30 demo recording kit](DEMO.md)

Released under the [MIT License](LICENSE).
