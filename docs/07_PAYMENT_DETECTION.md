# 07 — Payment detection (Tier B) and the parser

> **Status note:** the backend now implements the server-side logic described here (see `05_BACKEND_API.md`). Anything below about on-device SQLite or a stateless proxy is superseded by `03_ARCHITECTURE.md`; the screen/flow descriptions still apply to any client.


## What is built
`parser/paymentParser.js` (client) and `backend/app/parser.py` (server) — `parsePayment(text,{source,receivedAt})` → normalized txn or `null`; `isDuplicate(a,b)`; 16 fixtures pass (`node parser/test.js`): HDFC, SBI, ICICI, Axis, Kotak-style UPI debits, card spend, GPay/PhonePe notifications, UPI credit, person payee; and **negatives**: OTP, cashback promo, credit-limit/statement, failed txn, collect request.
**Caveat:** fixtures are representative samples written from known formats, not scraped real SMS. Banks change templates. Day-1 task: collect 15–20 of the user's *own* real payment messages/notifications (mask account numbers), add to `fixtures.json`, fix the parser until green. Never loosen a negative test.

## Pipeline
`NotificationListener(pkg,title,text,time)` → by default accept only allow-listed payment/messaging apps; the user may opt in to all app notifications → parse previews on-device → log each accepted event locally (full preview only when opted in) → for payment matches, send only structured fields → `direction=credit`? store capture status `auto_categorized`, no prompt → `debit`: dedupe against captures within 10 min (`isDuplicate`) → insert capture (`dedupe_key UNIQUE` ignores repeats) → if `amount < min_prompt` or merchant rule `auto_apply` → create transaction directly, no prompt → else schedule local notification "₹450 paid to Zomato — What was it for?" (max 5 prompts/day, rest go to the evening digest).

## Notification and optional SMS inbox access
Payment notifications from allow-listed UPI/messaging apps are processed independently of the SMS inbox. On Android, the user may separately grant `READ_SMS` to scan received inbox messages in batches of 200 and `RECEIVE_SMS` to monitor new incoming messages. Both are opt-in. The SMS text is parsed locally; only structured payment fields are sent to the server. Full text is retained in the local 100-entry history only when the user enables its storage switch, and switching that off erases saved SMS text. Individual entries can be removed.

The Notification history screen also has an opt-in to forward previews from every app to the on-device parser and keep their text locally. Android notification-listener access is required. Notification and SMS text never leaves the phone; only parsed payment fields are sent to the backend. The shared history is capped at 100 entries and supports individual deletion or clearing.

Google Play restricts SMS permissions; money-management apps may qualify for an exception but need a permissions declaration/review. For APK sideloading, still request the permissions in context and allow the user to decline. If access is declined, notification-based detection continues to work.

## Reliability checklist (this is where real apps fail)
- Explain that only supported apps are read by default and that all-app preview capture is optional; raw message text stays local and only parsed payment fields go to the server. Provide the Notification access shortcut and battery-optimization/OEM guidance.
- Rebind: call `requestRebind` / re-enable listener on app start; show a banner if the listener is disconnected.
- Test matrix: GPay pay, PhonePe pay, bank SMS debit, app killed from recents, phone locked, airplane mode, duplicate (SMS+app), OTP present, credit received.
- Unknown notification that *looks* financial → dev-mode log of package name only (not content).
