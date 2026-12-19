# Vaani AI

Modern, mobile-first AI voice platform built with React 19, Vite, Tailwind CSS, Express, Google Gemini TTS, and Supabase Authentication & PostgreSQL.

## Pages & Routes

- `/` — Minimal landing page (Vaani AI logo, brand name, Creator Account button, Login button)
- `/creator-account` — Creator Account signup (Supabase Auth)
- `/login` — Login, Forgot Password, and Password Reset (Supabase Auth)
- `/dashboard` — Post-login Vaani AI dashboard
- `/voice-generation` — Full script-to-speech generation & audio history
- `/gemini-tts` — Direct Gemini TTS studio (Hindi, English, Hinglish + WAV/MP3 downloads)
- `/voice-library` — Catalog voice previews & consent-verified Personal Voice profiles
- `/my-audio` — Search, filter, play, download, and delete saved audio
- `/profile` — Account details, email verification, password change, and logout

## Environment Variables

Copy `.env.example` to `.env` and fill in your credentials (never commit `.env` or expose server secrets in frontend code):

- `GEMINI_API_KEY` — Google Gemini API key (server-side only)
- `APP_URL` — Public URL of your deployed app
- `SUPABASE_URL` — Your Supabase project URL
- `SUPABASE_ANON_KEY` — Your Supabase public anon key
- `SUPABASE_SERVICE_ROLE_KEY` — Your Supabase service role key (server-side only)

Optional future integration variables (not enabled in UI yet):
- `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`
- `ADSENSE_CLIENT_ID`

## Database Setup (Supabase)

Run `supabase/schema.sql` in your Supabase SQL Editor to create the tables, RLS policies, and helper triggers.

## Local Development

```bash
npm install
npm run dev
```

## Build & Type Check

```bash
npm run lint
npm run build
```

## GitHub & Deployment Notes

- **GitHub**: Initialize git, commit the source files, and push to your GitHub repository.
- **Netlify (Frontend SPA)**: `netlify.toml` and `public/_redirects` are configured for `npm run build` publishing `dist/`. Because Vaani AI also includes an Express API server (`server.ts`) for `/api/*` (Gemini TTS, Supabase server verification, and future payment/credit hooks), host the Node server (`npm run start`) on a Node-capable platform (e.g., Cloud Run, Render, Railway) or migrate `/api/*` routes to serverless functions when deploying the frontend on Netlify.
