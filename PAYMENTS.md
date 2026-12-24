# Online payment with YouPI PG

Student taps **Pay** on their card > YouPI checkout shows your UPI QR > student types the UPI
reference number > it appears in **Admin > Payments** > you check your bank and press **Approve** >
the plan extends by one month. Nothing is approved automatically.

## You need
- YouPI PG running on an **https address that is always online** (not localhost).
- In its merchant admin: your UPI ID, the merchant ID, the merchant API key and the webhook secret.
- Supabase set up as in README.md, with the latest `database/schema.sql`.

## Steps
1. In YouPI, set the merchant **webhook URL** to
   `https://YOUR-PROJECT.supabase.co/functions/v1/youpi-webhook`
2. On the YouPI server set `YOUPI_ALLOWED_RETURN_ORIGINS=https://your-mess-site`
3. In a terminal, inside this folder:
   ```
   npx supabase login
   npx supabase link --project-ref YOUR-PROJECT
   npx supabase secrets set SITE_URL=https://your-mess-site YOUPI_API_URL=https://your-youpi-api \
     YOUPI_MERCHANT_ID=... YOUPI_MERCHANT_API_KEY=... YOUPI_WEBHOOK_SECRET=...
   npx supabase functions deploy
   ```
4. Admin > Settings > Online payment: set both prices and turn the button **On**.
5. Pay Rs 1 as a test (set a price to 1 for the test), then set the real price.

Never put the API key or webhook secret in `site/config.js` or on GitHub.

## Before real use
YouPI's own README calls it experimental and not production-ready, suggests at most 20 payments a day
per receiving account for experiments, and advises checking with your bank first.
