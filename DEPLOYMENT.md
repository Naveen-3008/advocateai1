# NYAYA ONE — Zero-Cost Deployment Guide (v1.1.0)

NYAYA ONE operates strictly on **free-tier services only**. No paid legal APIs, no credit card billing plans, no Firebase Blaze upgrades, and no Google Play Developer registration are required.

---

## 1. Zero-Cost Architecture Summary

| Layer | Free Service | Billing Required |
|---|---|---|
| Frontend Web Hosting | **Cloudflare Pages** (Free tier) | None ($0) |
| Secure API Proxy | **Cloudflare Workers Free** (`worker/index.ts`) or Express (`server.ts`) | None ($0) |
| Optional Relational DB | **Cloudflare D1** (Free allowance, optional in `wrangler.toml`) | None ($0) |
| Auth & Document DB | **Firebase Spark Plan** (Auth + Firestore free quota) | None ($0 — avoid Cloud Functions) |
| AI Engine | **Gemini API Free Tier** (`gemini-helium` → `gemini-3.5-flash-lite` free fallback) | None ($0) |
| Legal Judgment Search | **Kanoon.dev Free Pilot API** (`https://api.kanoon.dev`, no API key required) | None ($0) |
| Official Statutory Links | India Code, Supreme Court SCR, eCourts Judgment Search, High Courts | None ($0) |
| Android APK Hosting | **GitHub Releases** (Capacitor signed release APK) | None ($0 — no Play Store fee) |

### Paid Dependencies Removed
- `INDIAN_KANOON_API_TOKEN` — removed
- `ECOURTS_API_ENDPOINT` — removed
- `ECOURTS_API_KEY` — removed
- Firebase Cloud Functions (Blaze billing) — not used

---

## 2. Gemini API Free Tier Setup

1. Open Google AI Studio and create a **free-tier API key** (do not attach billing if you want hard free-tier protection).
2. Store it server-side only:
   - In AI Studio Secrets: `GEMINI_API_KEY`
   - In Cloudflare Workers: `wrangler secret put GEMINI_API_KEY`
3. Never expose `GEMINI_API_KEY` in frontend code, `VITE_*` variables, or the Android APK.
4. Built-in free-tier protections (`server.ts`):
   - Primary model: `gemini-helium`
   - Fallback model: `gemini-3.5-flash-lite` (strictly free — never switches silently to paid models)
   - Per-user daily quota: `DAILY_FREE_AI_LIMIT` (default `25` requests/day via `X-Nyaya-User` header)
   - Burst rate limit: `15` AI requests/min
   - Upload size limit: `MAX_UPLOAD_MB` (default `5` MB)
   - Friendly quota-exhausted retry messages when limits are reached

---

## 3. Kanoon.dev Free Pilot API & Official Portals

- Base URL: `https://api.kanoon.dev` (HTTPS, **no API key required**)
- Endpoints proxied safely by `server.ts` and `worker/index.ts`:
  - `GET /v1/coverage` (cached for 60 min; falls back cleanly to documented pilot summary)
  - `GET /v1/search` (with automatic fallback to `GET /v1/judgments/search` and `next_url` pagination)
- Shared rate limit: 60 req/min (`429` + `Retry-After` handled gracefully in UI)
- **Partial coverage**: Clearly surfaced in ResearchView; users also get direct links to:
  - India Code: `https://www.indiacode.nic.in/`
  - Official eCourts Judgment Search: `https://judgments.ecourts.gov.in/`
  - Supreme Court SCR Portal: `https://digiscr.sci.gov.in/`
  - High Court Websites: `https://ecourts.gov.in/ecourts_home/`
- NYAYA ONE does not scrape government portals or bypass access restrictions.

---

## 4. Firebase Spark Plan (No Credit Card)

1. Keep your Firebase project on the **Spark (Free)** plan.
2. Enable **Email/Password** and **Google** Sign-In under Firebase Authentication.
3. Add your production domain (e.g., `*.pages.dev` or custom domain) to **Authentication → Settings → Authorized domains**.
4. Deploy `firestore.rules` (already enforces owner-only isolation across all user collections).
5. **Do not deploy Firebase Cloud Functions** that require upgrading to Blaze billing — all API proxying runs on Cloudflare Workers Free or the included Express server.

---

## 5. Deploy Frontend on Cloudflare Pages + Proxy on Cloudflare Workers Free

### A. Cloudflare Workers Free Proxy
```bash
npm install -g wrangler
wrangler login
wrangler secret put GEMINI_API_KEY
wrangler deploy
```
Configuration lives in `wrangler.toml` and `worker/index.ts`. Optional Cloudflare D1 bindings are pre-commented in `wrangler.toml` if you later add relational SQL tables (within D1's free tier).

### B. Cloudflare Pages Frontend
1. Connect your Git repository in Cloudflare Pages (Free tier).
2. Build settings:
   - Build command: `npm run build`
   - Output directory: `dist`
3. Set public environment variables in Cloudflare Pages:
   - `VITE_API_BASE_URL` = your deployed Worker URL (e.g., `https://nyaya-one-proxy.<subdomain>.workers.dev`)
   - `VITE_GITHUB_RELEASES_URL` = `https://github.com/<org>/<repo>/releases`
   - `VITE_APK_DOWNLOAD_URL` = direct GitHub Release `.apk` asset URL
   - `VITE_APK_VERSION` = `1.1.0`
   - `VITE_APK_SIZE_MB` = actual APK file size in MB
   - `VITE_APK_SHA256` = actual SHA-256 hash of the signed APK

---

## 6. Build & Host Signed Android APK on GitHub Releases (Free)

No Google Play Developer account ($25) is needed.

1. Build web bundle and sync Capacitor:
   ```bash
   npm run build
   npx cap add android   # first time only
   npx cap sync android
   ```
2. Generate a release keystore (keep it private, never commit to Git):
   ```bash
   keytool -genkey -v -keystore nyaya-one-release.keystore \
     -alias nyayaone -keyalg RSA -keysize 2048 -validity 10000
   ```
3. Build signed release APK:
   ```bash
   cd android && ./gradlew assembleRelease
   ```
4. Compute SHA-256 checksum & size:
   ```bash
   sha256sum app/build/outputs/apk/release/app-release.apk
   ls -lh app/build/outputs/apk/release/app-release.apk
   ```
5. Create a new tag (e.g., `v1.1.0`) in **GitHub Releases**, attach `nyaya-one-release.apk`, paste the SHA-256 checksum and release notes, then update `VITE_APK_DOWNLOAD_URL`, `VITE_APK_SHA256`, `VITE_APK_SIZE_MB`, and `VITE_GITHUB_RELEASES_URL` so `/download` displays the live release.

---

## 7. Zero-Cost Environment Variables Reference

| Variable | Scope | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | Server / Worker Secret | Free-tier Gemini API key |
| `DAILY_FREE_AI_LIMIT` | Server | Per-user daily AI request cap (default `25`) |
| `MAX_UPLOAD_MB` | Server | Max upload size in MB (default `5`) |
| `KANOON_API_BASE_URL` | Server | Defaults to `https://api.kanoon.dev` (no key needed) |
| `VITE_API_BASE_URL` | Frontend | Optional Cloudflare Worker proxy URL (leave blank for same-origin) |
| `VITE_GITHUB_RELEASES_URL` | Frontend | Link to GitHub Releases page on `/download` |
| `VITE_APK_DOWNLOAD_URL` | Frontend | Direct download link to signed release APK |
| `VITE_APK_VERSION` | Frontend | Displayed APK version (e.g., `1.1.0`) |
| `VITE_APK_SIZE_MB` | Frontend | Displayed APK size in MB |
| `VITE_APK_SHA256` | Frontend | Displayed SHA-256 checksum for verification |
