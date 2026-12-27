# PACT server (Node + Neon + Gemini + payments)

Run locally: `npm install && npm start`. Open http://localhost:8080.

Without keys, the server runs in memory with a keyword parser, and payments run in demo mode.

## Environment
- `DATABASE_URL` Neon Postgres connection string (tables are created on start).
- `GEMINI_API_KEY` Google AI Studio key. `GEMINI_MODEL` optional, default gemini-2.0-flash.
- `PUBLIC_URL` public address of this app, used in payment callbacks.
- Payments (each provider is live only when its keys are set):
  - Stripe: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
  - Razorpay: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
  - UPI wallets (PhonePe, Paytm, GPay through a UPI link): `WALLET_API_URL`, `WALLET_API_KEY`, `WALLET_WEBHOOK_SECRET`

## API for shops and payment partners
- `GET /api/health` shows db, ai and payment status.
- `GET /api/integrations` lists Stripe, Razorpay and wallet, with live or demo status.
- `GET /api/state` returns permit, requests and log.
- `POST /api/chat {text}` runs the student request through the rules and returns the reply and new state.
- `POST /api/approve {id, decision}` is the parent's one-time yes or no.
- `POST /api/permit {budget, cap, auto_under, shops, paused}` edits the permit.
- `POST /api/pay {request_id, provider}` starts a payment for a released permit.
- `POST /api/webhooks/stripe|razorpay|wallet` takes signed events. A good signature marks the payment settled and writes the log. A bad signature gets 400.
- `GET /api/payments` lists payments.

PACT never holds money. It releases a one-use permit, then the payment partner moves the money from parent to shop. Webhook secrets are checked with HMAC SHA-256.

## Deploy on Render
1. Push this `server/` folder to the repo `AlfinTG/PACT` (or use the whole repo with root `server`).
2. On render.com: New, Web Service, connect AlfinTG/PACT.
3. Root directory: `server`. Build: `npm install`. Start: `npm start`.
4. Add the environment variables above.
5. Deploy, then open `<render-url>/api/health`.
