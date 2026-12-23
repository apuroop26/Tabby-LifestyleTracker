# Hosting Tabby on Vercel + Supabase

Tabby is a zero-build static web app (`index.html`, `css/`, `js/`) with a lightweight Vercel serverless endpoint (`/api/config.js`) that injects your public Supabase configuration from Vercel Environment Variables.

---

## 1. Set Up Supabase (Database & Authentication)

1. Create a new project at [supabase.com](https://supabase.com/dashboard).
2. Open **SQL Editor** in your Supabase project, paste the full contents of [`supabase/schema.sql`](supabase/schema.sql), and click **Run**.
   - This creates `profiles`, `habits`, `habit_logs`, `day_notes`, `user_challenges`, `coach_events`, and `coach_meta` with Row Level Security (`auth.uid() = user_id`) enabled on every table.
3. Go to **Authentication -> URL Configuration**:
   - Set **Site URL** to your Vercel deployment URL (e.g. `https://your-tabby-app.vercel.app`).
   - Add your Vercel URL (and `http://localhost:3000` if testing with `vercel dev`) under **Redirect URLs**.
4. *(Optional)* In **Authentication -> Providers**, enable **Email** (enabled by default), **Google**, or **GitHub** OAuth.
5. Go to **Project Settings -> API** and copy:
   - **Project URL** (`https://<project-ref>.supabase.co`)
   - **anon / public key** (safe for client browsers — never use `service_role`)

---

## 2. Deploy to Vercel

1. Push `/Users/apurooppaleti/Desktop/aiOS/Tabby` to a GitHub/GitLab/Bitbucket repository (or deploy directly with the Vercel CLI).
2. Import the repository in [vercel.com/new](https://vercel.com/new):
   - **Framework Preset**: `Other`
   - **Build Command**: *(leave empty)*
   - **Output Directory**: `.` *(or leave default)*
3. In your Vercel Project **Settings -> Environment Variables**, add:
   - `SUPABASE_URL` = your Supabase Project URL
   - `SUPABASE_ANON_KEY` = your Supabase `anon` public key
4. Trigger a deploy (or redeploy after adding env vars).
   - [`vercel.json`](vercel.json) rewrites `/env-config.json` to [`api/config.js`](api/config.js), so Tabby picks up your environment variables automatically on load without hardcoding keys in git.

---

## 3. Local Development Notes

- Running locally with `python3 -m http.server 8765` serves [`env-config.json`](env-config.json) cleanly and lets you explore immediately in **Guest Demo Mode** (`localStorage`).
- To test real Supabase auth locally without Vercel CLI, temporarily add your URL and anon key to [`js/config.js`](js/config.js) (remember not to commit keys if your repo is public).
