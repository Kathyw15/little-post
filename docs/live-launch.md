# ColorElves live release

## Traffic and capacity assumptions

The target is 1,000 paid orders in a day. Each order has one or two gifts, each with 3–10 pages. Plan for 3,000–20,000 edits and up to 2,000 videos per day before remakes. The optional second gift and repeat attempts affect spend. Stripe, OpenAI, Workers AI and Resend all need separate production limits.

The paid Render Blueprint starts with one 1 CPU / 2 GB instance. It accepts six page requests, one video and two greetings at a time. At 70% utilization and 60 seconds per page the theoretical page budget is 6,048 per day. This is a sizing estimate. Validate measured memory, provider rate, daily budget and video throughput before launch. At that latency 20,000 pages need at least 20 page slots. Monitor peak hours and scale using the queue age. A second Standard instance would bring the estimate to 12,096 pages per day.

Secure uploads and order history stay separate between live and preview. Never import sandbox orders into the fulfillment queue. Keep test domains on test Stripe and separate DB, bucket, secrets, renderer and webhook.

## Release order

1. Stage the release commit on a branch available to Render. Use the existing colorelves-video Blueprint (render.yaml), with release/media-live as the renderer branch and automatic deployment disabled. Keep the existing colorelves-forest service and its credentials. Remove the old preview MEDIA_TOKEN binding at cutover. Never provision a second Blueprint. The production Worker config supplies MEDIA_URL. Check GET /healthz, POST /capabilities with the bearer token and one full paid-flow rehearsal with approved assets. Verify costs and provider quotas. Production Docker builds require the repository root as context.
2. In the Cloudflare account serving colorelves.com, provision the paid Workers plan and confirm Workers AI, SQLite Durable Objects, D1 and private R2. Create a dedicated colorelves-orders database and colorelves-private bucket if absent. Do not use a public bucket. Verify domain ownership and backup the current production deployment ID and settings.
3. Set D1_ID to the live database UUID in the production build environment. Run npm ci and node setup.mjs --production. Use npx wrangler d1 migrations apply DB --remote -c production-commerce.json and verify migrations on the selected DB before deploying. Keep production-commerce.json out of git. For Workers Builds set the production build command to node setup.mjs --production and the deploy command to npx wrangler deploy -c production-commerce.json. Do not publish from the local fixture entry point.
4. Set production secrets for STRIPE_SECRET, WEBHOOK_SECRET, RESEND_KEY, MAIL_FROM, MEDIA_TOKEN, ADMIN_SECRET and INBOX_SECRET. Keep ENABLE_LIVE disabled until cutover. Use a verified sender, a live Stripe key and the live signing secret specific to https://colorelves.com/api/stripe. Subscribe to checkout.session.completed, checkout.session.async_payment_succeeded and charge.refunded. Confirm the $19.99 and $29.99 USD prices and the manual printing workflow. Verify real shipping quotes and address review. No automatic Lulu print submission.
5. Run node tests/live.mjs and node tests/letters.mjs, then npx wrangler deploy --dry-run -c production-commerce.json. For local functional tests run npm run local and, separately, npm test and node tests/load.mjs. The load script only targets localhost with fake payments, shipping, and mail. Its timings do not measure production throughput. Validate the dedicated media pools and outbox separately.
6. Publish the checked commit using the production config. Verify the production application, private order access and payment webhook, then set ENABLE_LIVE=yes to admit new checkouts. Confirm an authorized transaction and end-to-end fulfillment before promoting traffic. Verify physical orders reach the admin queue and validate emails and downloaded files. Avoid test charges on live accounts without separate authorization.

## On call

Check aggregate status in the production D1 console. No photos, recipient addresses or private tokens are needed for these queries.

    SELECT state,count(*) FROM gifts GROUP BY state;
    SELECT count(*), min(json_extract(files,'$.updated')) FROM gifts WHERE state='processing' AND json_extract(files,'$.queued')=1;
    SELECT status,count(*) FROM orders WHERE created>=unixepoch('now','-1 day')*1000 GROUP BY status;

Watch Render 429s, memory, OpenAI quota, Worker mail retries, Stripe unacknowledged events, and delayed orders. Queue times can grow during bursts. Background capacity retries use jitter for up to 24 hours. The email alarm prioritizes login and retries for up to 12 hours or link expiry. Review outstanding failures manually. Pending addresses and printing require staff.

If checkout fails, set ENABLE_LIVE=no. Continue receiving signed webhooks for existing orders. Keep the commerce worker and its data available for paid customers. Roll back to a known compatible deployment if needed. The old homepage lacks order handling and cannot fulfill live payments.
