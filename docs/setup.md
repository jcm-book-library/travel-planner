# Setting up the Planner (owner's checklist)

Do these once. Each step says where to click. Screen names in Supabase sometimes change slightly; if a name doesn't match, look for the closest one.

## A. Create the database (about 10 minutes)
1. Go to **supabase.com** and sign in.
2. Click **New project**. Name: `travel`. Region: **Sydney**. Click **Generate a password** and save it in your password manager. Click **Create new project** and wait about 2 minutes.
3. Left menu → **SQL Editor** → **New query**. For each link below, in this order: open the link (it shows plain text), select all (**Cmd+A** on a Mac, **Ctrl+A** on Windows), copy, paste into the editor, click **Run**, and check it says "Success". Then clear the editor for the next one.
   1. [0001_core.sql](https://raw.githubusercontent.com/jcm-book-library/travel-app/main/supabase/migrations/0001_core.sql)
   2. [0002_planner_requests.sql](https://raw.githubusercontent.com/jcm-book-library/travel-app/main/supabase/migrations/0002_planner_requests.sql)
   3. [P001_globe.sql](https://raw.githubusercontent.com/jcm-book-library/travel-planner/main/supabase/planner/P001_globe.sql)
   4. [P002_notes.sql](https://raw.githubusercontent.com/jcm-book-library/travel-planner/main/supabase/planner/P002_notes.sql)
   5. [S001_countries.sql](https://raw.githubusercontent.com/jcm-book-library/travel-planner/main/supabase/planner/seed/S001_countries.sql) (the countries you can tick)
   6. [S002_uk_countries.sql](https://raw.githubusercontent.com/jcm-book-library/travel-planner/main/supabase/planner/seed/S002_uk_countries.sql) (England, Northern Ireland, Scotland and Wales)
   7. [P003_next_trip.sql](https://raw.githubusercontent.com/jcm-book-library/travel-planner/main/supabase/planner/P003_next_trip.sql) (the purple "Next trip" tick)
   8. [P004_unable.sql](https://raw.githubusercontent.com/jcm-book-library/travel-planner/main/supabase/planner/P004_unable.sql) (the red "Unable" tick)
   9. [S003_unesco.sql](https://raw.githubusercontent.com/jcm-book-library/travel-planner/main/supabase/planner/seed/S003_unesco.sql) (the UNESCO World Heritage sites; run it again whenever the list is refreshed)
   10. [P005_visits.sql](https://raw.githubusercontent.com/jcm-book-library/travel-planner/main/supabase/planner/P005_visits.sql) (each visit to a place, with rough dates)
   11. [P006_trips.sql](https://raw.githubusercontent.com/jcm-book-library/travel-planner/main/supabase/planner/P006_trips.sql) (past trips; the result should say "Trips are ready")

## B. Sign-in settings (about 5 minutes)
The app signs in with **email and password** (your iPhone's password manager fills it in). No email setup is needed.
1. Make up a strong password and save it in your password manager first (entry name: `Travel Planner`, website `jcm-book-library.github.io`).
2. Left menu → **Authentication** → **Users**. If you already added yourself with a throwaway password, click the **…** on that row → **Delete user** (there's no data yet, so nothing is lost).
3. **Add user** → **Create new user**. Type your email and the password from step 1, tick **Auto Confirm User**, click **Create user**.
4. **Authentication** → **Sign In / Providers**: turn **off** "Allow new users to sign up". (Only people you add can sign in. Add your sister the same way later.)

**Forgot the password later?** Delete and re-create the user is *not* safe once you have notes (they'd be lost). Ask Claude for a one-line SQL to set a new password instead.

## C. Connect the app (about 5 minutes)
1. In Supabase: **Project Settings** → **API Keys**. Copy the **publishable** key (it may be called **anon** under "Legacy API keys"). Never copy the **secret** or **service_role** key.
2. In Supabase: **Project Settings** → **Data API** (or click **Connect** at the top). Copy the **Project URL** (looks like `https://abcd1234.supabase.co`).
3. In GitHub, open **jcm-book-library/travel-planner** → **Settings** → **Secrets and variables** → **Actions** → **Variables** tab → **New repository variable**:
   - Name `VITE_SUPABASE_URL`, value: the Project URL.
   - Name `VITE_SUPABASE_ANON_KEY`, value: the publishable key.
   (They're public by design; your data is protected by the database's privacy rules.)
4. Still in GitHub **Settings** → **Pages** → under **Build and deployment**, set **Source** to **GitHub Actions**.

## D. Put it on your phone (after the first pull request is merged)
1. On your iPhone, open **Safari** and go to `https://jcm-book-library.github.io/travel-planner/`.
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Open it from the home screen and sign in with your email and password. Let the iPhone save the password.

## Things to know
- The free database **pauses after 7 days unused**. If the app says it can't connect, open supabase.com, open the project, and click **Restore**. (A keep-awake job can come later.)
