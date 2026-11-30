# Decision Pager

Decision Pager revives the two-way pager for on-call shift changes. Maya asks Jordan to hold a checkout rollback. Jordan reads the evidence, asks for the exact error-rate metric, and acknowledges the handoff after Maya answers. One page captures the decision, evidence, incoming owner, deadline, and activity history.

[Open the live demo](https://decision-pager-kiroween-2026.simon0990.chatgpt.site)

## Run locally

Serve `dist/` with any static server. For example, from the repository root:

```sh
python3 -m http.server 8077 --bind 127.0.0.1 --directory dist
```

Open [http://127.0.0.1:8077](http://127.0.0.1:8077) in a current browser. No dependencies or credentials are required. Run the domain tests with `npm test` and Node.js 24 or later.

## Try the synthetic incident

1. In **Incoming shift**, select **Mark as read**. The page remains open.
2. Select **Request callback**, ask “Which metric should I use for the next check?”, and send it.
3. Switch to **Outgoing shift**. Select **Send clarification** and reply “Use the checkout error rate over the last five minutes. Roll back only if it exceeds 2%.”
4. Switch to **Incoming shift**, select **Acknowledge**, and check **Handoff activity** for the closing timestamp.
5. To try two browsers, copy the link after the question and open it in another browser profile. Send the clarification there, then copy the updated link back to the first profile to acknowledge. Use **Reset demo** to start over.

**New page** opens a composer for another synthetic handoff. The latest active page is saved in the current browser. A share link carries a readable snapshot that anyone with the link can open. The profiles exchange snapshots by passing the latest link after each action. Roles are part of the demo. Use synthetic information in any shareable page.

## Hackathon material

- [Requirements, design, and tasks](.kiro/specs/decision-pager/)
- [Kiro workspace evidence](.kiro/README.md)
- [English Devpost draft](SUBMISSION.md)
- [2:30 demo recording kit](DEMO.md)

Released under the [MIT License](LICENSE).
