# Setup

About 15 minutes. Do these in order.

## 1. Supabase (shared public project, separate from Praxium)

The Fellowship Finder and the African AI Governance Tracker share one Supabase project, `fellowship-filter`, because the free plan allows two projects and Praxium uses the other. Everything this app creates is prefixed `fellowship_` so it can't collide with the tracker's tables. Never put Praxium data in this project.

1. Open the `fellowship-filter` project in [supabase.com/dashboard](https://supabase.com/dashboard). (If it doesn't exist yet: **New project**, name `fellowship-filter`, save the database password in your password manager; the app never needs it.)
2. **SQL Editor** > New query > paste `supabase/schema.sql` > **Run**. It only creates `fellowship_opportunities` and `fellowship_touch_updated_at()` and is safe to re-run.
3. New query > paste `supabase/seed.sql` > **Run**. You should see 7 rows in **Table Editor > fellowship_opportunities**.
4. **Project Settings > API**: copy the **Project URL** and the **anon / publishable** key (the tracker uses the same two values). Do not copy the `service_role` or `sb_secret_` key.

Check it's read-only: in a terminal,

```sh
curl -s -X PATCH "$URL/rest/v1/fellowship_opportunities?id=eq.rand-cast" \
  -H "apikey: $KEY" -H "Authorization: Bearer $KEY" \
  -H "Content-Type: application/json" -d '{"name":"x"}'
```

It must return a permission error.

## 2. Vercel

1. [vercel.com/new](https://vercel.com/new) > import `FreddyDVO/fellowship-filter`.
2. Project name: **`fellowship-filter`** (Praxium's rewrite points at `fellowship-filter.vercel.app`; if Vercel adds a suffix, update the rewrite in Praxium's `vercel.json`).
3. Framework preset: Vite. Leave build command and output directory as they are; `vercel.json` sets the output to `dist`.
4. Environment Variables: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from step 1.4, for Production and Preview.
5. Deploy. Check `https://fellowship-filter.vercel.app/fellowships/` loads and the footer does **not** say "Showing the copy bundled with this page" (that means Supabase isn't connected).

## 3. Praxium

Merge the Praxium PR that adds the `/fellowships` rewrite and the Projects section. After it deploys, `https://research.frederickcoleman.com/fellowships` shows this app.

## 4. Admin page

Lets you update the list by uploading a CSV, and edit, remove or restore entries one at a time, at `/fellowships/#admin`. Visitors stay read-only.

1. Supabase **SQL Editor** > New query > paste `supabase/admin.sql` > **Run**. It adds `fellowship_admins` and admin-only insert/update policies. Safe to re-run.
2. **Authentication > Users > Add user > Create new user**: your email and a strong password from your password manager, **Auto Confirm User** on.
3. In the SQL editor, make that user the admin (use the email from step 2):

   ```sql
   insert into public.fellowship_admins (user_id)
     select id from auth.users where email = 'YOUR-EMAIL' on conflict do nothing;
   ```
4. **Authentication > Sign In / Providers**: turn off **Allow new users to sign up**. Not strictly needed (a stranger's account can't write without a `fellowship_admins` row), but there's no reason to allow it. The governance tracker shares this project and its admin page uses the same user, so this covers both.
5. Open `https://research.frederickcoleman.com/fellowships/#admin`, sign in, and follow [CSV.md](CSV.md).

## 5. Keeping Supabase awake

Supabase pauses free projects that get too little database activity over a week. `vercel.json` schedules `/api/keep-alive` four times a day; each call reads one row from this app's table and one from the governance tracker's. It uses the variables from step 2, so there is nothing to set up.

- **Check it works:** open `https://fellowship-filter.vercel.app/api/keep-alive`. It should say `"status":"ok"`. Scheduled runs are listed in Vercel under **Observability > Schedules > Cron Jobs**.
- **Get an email if it breaks (optional):** Vercel does not email you when a scheduled call fails. Add an HTTP(s) monitor for that URL in UptimeRobot.
- **Not a guarantee:** Supabase says a few requests a day is "usually" enough and publishes no exact number. Only a paid plan is exempt from pausing. If the project does pause, both sites keep working from their bundled copies, and you can restore it from the Supabase dashboard within a year.

Don't rename or drop `governance_entries` or `fellowship_opportunities` without updating `api/keep-alive.ts`.

## Editing the list

Press **Edit** next to an entry on the admin page (step 4), upload a CSV there, or edit rows in Supabase **Table Editor**. The site picks up changes on the next page load; no redeploy needed. To mark an entry verified, set `verified = true` and `last_verified` to today. The database refuses `verified = true` without a date.

To take an entry off the site, press **Remove** next to it on the admin page. It is hidden, not deleted, and `seed.sql` only adds missing entries, so re-running it does not bring it back or undo your edits. The offline fallback still has it until you also delete it from `data/opportunities.json`.

Keep `data/opportunities.json` in step when you can (it's the offline fallback and the public dataset on GitHub).
