# PACT — Permission And Consent Token

A spend permit for AI shopping agents. Merry Hacks 2026, Indore. Track 02, Fintech & Digital Commerce.

A parent sets one permit for a student. An AI agent asks to buy. PACT checks the rules and pays inside them with a single-use link, or blocks it and asks the parent.

rupees overspent by agents, zero.

## Live demo

https://alfintg.github.io/PACT/

## Demo script

1. Assistant tab: tap study lamp. Paid on its own. Rs 850 left.
2. Tap headphones. Above the Rs 1,500 cap, so it waits for the parent. A cheaper option (wired earphones, Rs 549) is offered.
3. Tap Reject or type no.
4. Tap notebook set. Paid on its own. Rs 250 left.
5. Tap gaming mouse. Blocked, shop not on the list.
6. Log tab: every decision with time and reason.

## Rules, in order

1. Shop on the allowed list.
2. No duplicate buy this month.
3. Price above the cap means wait for the parent.
4. Price above the auto-approve limit means wait for the parent.
5. Price fits the money left.
6. Pass all: paid, link created, used and closed.

## Honest notes

The demo runs in one browser: plain HTML, CSS and JavaScript, data in localStorage. Payments are simulated, no real money moves. The assistant is scripted, not a live AI model. For the product, the same rules move server-side and Stripe Checkout replaces the simulated link.
