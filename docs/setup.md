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

## B. Sign-in settings (about 5 minutes)
1. Left menu → **Authentication** → **Users** → **Add user** → **Create new user**. Type your email, any long password (you won't use it), tick **Auto Confirm User**, click **Create user**.
2. **Authentication** → **Sign In / Providers**: turn **off** "Allow new users to sign up". (Only people you add can sign in. Add your sister the same way later.)
3. **Let Supabase send emails from your Gmail** (needed before the email can carry a code; Supabase's own sender can't be changed):
   1. Google: go to **myaccount.google.com** → **Security** → make sure **2-Step Verification** is on.
   2. Go to **myaccount.google.com/apppasswords** → name it `Supabase travel` → **Create**. Copy the 16-letter password (keep it in your password manager; never paste it into a chat).
   3. Supabase: **Authentication** → **Emails** → **Set up SMTP** (or the **SMTP Settings** tab). Turn on **Enable custom SMTP** and fill in:
      - Sender email: your Gmail address. Sender name: `Travel Planner`.
      - Host: `smtp.gmail.com`. Port: `465`.
      - Username: your Gmail address. Password: the 16-letter app password (no spaces).
   4. Click **Save**.
4. **Authentication** → **Emails** → **Magic link or OTP**. Now you can type:
   - Subject: `Your sign-in code`
   - Body (click **Source** first): `<p>Your Travel Planner code is <strong>{{ .Token }}</strong>. It expires in 1 hour.</p>`
   - Click **Save**.
5. **Authentication** → **Sign In / Providers** → **Email**: if there's an **Email OTP Length** setting, set it to **6**. Click **Save**.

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
3. Open it from the home screen, type your email, tap **Send code**, type the 6-digit code from the email.

## Things to know
- The free database **pauses after 7 days unused**. If the app says it can't connect, open supabase.com, open the project, and click **Restore**. (A keep-awake job can come later.)
- Codes are sent from your Gmail (up to about 500 emails a day, far more than you'll need). You stay signed in, so you'll rarely need one.
