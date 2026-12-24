# Matoshree Mess

| Part | Page | Who uses it |
|---|---|---|
| Home page (animated) | `site/index.html` | Everyone |
| Admin website | `site/admin.html` | Admin |
| Student QR card | `site/card.html#token` | Student (link sent by admin) |
| Scanner app | `site/scanner/` | Admin only |

## Setup (free)

1. **Database:** make a project at supabase.com. Open SQL Editor, paste all of `database/schema.sql`, run it.
2. **Admin account:** Authentication > Users > Add user (email + password, tick auto confirm). Then run in SQL Editor:
   ```sql
   insert into public.admins (user_id) select id from auth.users where email = 'you@example.com';
   ```
3. **Keys:** in `site/config.js` paste your Project URL and publishable (anon) key. Never paste the secret / service_role key.
4. **Put it online:** this repository deploys `site/` to GitHub Pages on pushes to `main`. In GitHub, open Settings > Pages and select **GitHub Actions** as the build and deployment source. You can also drag the `site` folder onto app.netlify.com/drop or use Vercel. The camera needs https.
5. **Scanner on phone:** open `https://your-site/scanner/` in Chrome > menu > Add to Home screen.

## Try it first (demo mode)
While `config.js` still has the placeholder text, the whole site runs on sample data stored in your browser.
Unzip and double-click `site/index.html` (internet needed for fonts and animations).
The scanner has a "Test as if the time is" option so you can try lunch and dinner any time.
**Demo mode has no password. Fill in `config.js` before students use it.**

## Online payment
See PAYMENTS.md to connect the Pay button to your YouPI PG gateway.

## Features
- Members: add, edit, stop, delete, renew with payment, leave days, new QR, mark a meal by hand
- Overview: today's meals, month's collection, 7-day chart, plans ending soon with WhatsApp reminder
- Payments list and CSV export
- Weekly menu, notices and holidays (scanner refuses meals on a holiday)
- Student card: QR, days left, today's menu, 28-day history, meal rating
- Scanner: camera, photo of QR, or find by name

## Rules
- 2-meal plan: once at lunch and once at dinner. 1-meal plan: once a day.
- Outside meal timings and on holidays nothing is accepted. Times are India time.
- Missed meals do not carry over unless the admin adds leave days.
- A screenshot of a QR still works only once per meal. Check the name on the scanner.

Upgrading from the earlier version: run the whole of `database/schema.sql` again. It keeps your data.
