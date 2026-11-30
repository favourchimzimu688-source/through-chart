# THROUGH CHART

A responsive campus community website for Malawi, built with Vite, vanilla JavaScript and Supabase.

## Included features

- Registration form with all 28 Malawi districts
- Email one-time-code verification
- Create password after verification
- Password rule: at least 9 characters, one number and one uppercase letter
- Login and logout
- Public campus feed and post publishing
- Like posts
- Direct messages between registered users
- Realtime post and message updates
- Editable profile and light/dark theme
- Mobile-friendly layout
- GitHub Pages deployment workflow

## 1. Create the Supabase backend

1. Create a project at https://supabase.com.
2. Open **SQL Editor** in your Supabase project.
3. Run all the SQL in `supabase/schema.sql`.
4. Open **Project Settings → API** (or API Keys).
5. Copy the Project URL and the anon/public key (or publishable key).
6. Paste them into `src/config.js`.

The browser app must use the public anon/publishable key only. Never use the `service_role` key in frontend code or commit it to GitHub.

## 2. Configure email verification codes

In Supabase Dashboard:

1. Open **Authentication → Providers → Email** and make sure Email is enabled.
2. Enable email confirmations / OTP verification for your project.
3. Open **Authentication → Email Templates → Confirm signup**.
4. Use an email template that displays the one-time token, for example:

   ```html
   <h2>Your Through Chart verification code</h2>
   <p>Enter this code in Through Chart:</p>
   <h1>{{ .Token }}</h1>
   <p>If you did not request this code, ignore this email.</p>
   ```

5. Configure a reliable SMTP provider under **Project Settings → Authentication / SMTP Settings** if you want production-grade delivery. The default email service may have low sending limits.
6. In **Authentication → URL Configuration**, add your deployed GitHub Pages URL to the allowed redirect URLs if you later enable redirect-based flows.

This app requests an email OTP using Supabase Auth, verifies it, then sets the user's password using the authenticated session.

## 3. Run locally

Install Node.js (version 20 or newer recommended), then:

```bash
npm install
npm run dev
```

Open the local URL Vite prints, usually `http://localhost:5173`.

To test a production build:

```bash
npm run build
npm run preview
```

## 4. Publish with GitHub Pages

1. Create a new GitHub repository named `through-chart`.
2. Upload/commit all files in this project to the repository's `main` branch.
3. On GitHub, open **Settings → Pages**.
4. Under **Build and deployment → Source**, select **GitHub Actions**.
5. The included workflow `.github/workflows/deploy.yml` builds and deploys the site automatically whenever you push to `main`.
6. Wait for the workflow to finish. Your site URL will be shown under Settings → Pages, usually:
   `https://YOUR-GITHUB-USERNAME.github.io/through-chart/`

GitHub Pages hosts the frontend only. Supabase provides authentication, database and realtime functionality.

## Important security notes

- Do not put Supabase `service_role` keys, SMTP passwords or other secrets in `src/config.js`.
- The Supabase public key is expected to be visible in a browser. Row Level Security (RLS) is what protects database records.
- The supplied SQL limits message reads to the sender and recipient. Do not disable RLS.
- For a public launch, add moderation/reporting, rate limits, abuse handling, account recovery, privacy/terms pages and stronger spam controls.
- The app currently supports text posts and text messages only. It does not upload images or attachments.
- Test account creation and email delivery with your configured Supabase email provider before sharing the site publicly.

## Project structure

```text
through-chart/
├── .github/workflows/deploy.yml
├── index.html
├── package.json
├── vite.config.js
├── README.md
├── src/
│   ├── config.js
│   ├── main.js
│   └── style.css
└── supabase/
    └── schema.sql
```
