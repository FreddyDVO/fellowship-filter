# Setup

About 15 minutes. Do these in order.

## 1. Supabase (new project, separate from Praxium)

1. [supabase.com/dashboard](https://supabase.com/dashboard) > **New project**. Name `fellowship-filter`. Pick the region closest to most visitors. Save the database password in your password manager; the app never needs it.
2. **SQL Editor** > New query > paste `supabase/schema.sql` > **Run**.
3. New query > paste `supabase/seed.sql` > **Run**. You should see 7 rows in **Table Editor > opportunities**.
4. **Project Settings > API**: copy the **Project URL** and the **anon / publishable** key. Do not copy the `service_role` or `sb_secret_` key.

Check it's read-only: in a terminal,

```sh
curl -s -X PATCH "$URL/rest/v1/opportunities?id=eq.rand-cast" \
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

## Editing the list

Edit rows in Supabase **Table Editor**. The site picks up changes on the next page load; no redeploy needed. To mark an entry verified, set `verified = true` and `last_verified` to today. The database refuses `verified = true` without a date.

Keep `data/opportunities.json` in step when you can (it's the offline fallback and the public dataset on GitHub).
