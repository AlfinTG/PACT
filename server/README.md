# PACT server and web app

PACT is a spend permit for AI shopping agents. A parent sets a budget and rules. A student asks an assistant for things. PACT pays inside the rules with a one-use link, asks the parent for one yes above the auto limit, and logs every answer with a reason.

## Run locally

    cd server
    npm install
    npm start

The server runs on PORT (default 8080). Without DATABASE_URL it uses memory. Without GEMINI_API_KEY it uses simple keyword rules.

## Environment

- PORT, DATABASE_URL (Neon), GEMINI_API_KEY, GEMINI_MODEL (default gemini-2.0-flash)
- PUBLIC_URL, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET, WALLET_API_URL, WALLET_API_KEY, WALLET_WEBHOOK_SECRET
- CORS_ORIGINS: comma list of allowed frontend origins. Default is * for the public demo. Set it to your Embarko URL in production, for example https://your-app.embarko.app

## One Render service (default)

Root directory: server. Build: npm install. Start: npm start. The same server serves the page and the API.

## Split deploy: Embarko frontend + Render API

1. Render: deploy the server folder as usual. API lives at https://YOUR-SERVICE.onrender.com.
2. Embarko: deploy only the static files from server/public (index.html, app.js, api.js, data.js, css files, upgrade.js, craft.js, favicon is inline).
3. Before api.js loads on the Embarko page, set the API address. Add this line in index.html just before the api.js script tag:

       <script>window.PACT_API_BASE = "https://YOUR-SERVICE.onrender.com";</script>

4. On Render, set CORS_ORIGINS to the Embarko URL.

All API calls go through apiUrl() in api.js, so nothing else changes.

## API

- GET /api/health, /api/state, /api/summary, /api/integrations, /api/payments
- POST /api/chat, /api/approve, /api/permit, /api/pay, /api/redeem, /api/demo/seed
- POST /api/webhooks/stripe, /api/webhooks/razorpay, /api/webhooks/wallet

Showcase sign-in: parent PACT-P code 1200, student PACT-S code 4821. Payments are demo labelled until live keys are added.
