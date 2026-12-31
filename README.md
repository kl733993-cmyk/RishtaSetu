# RishtaSetu — Real Multi-User Matrimony App (GitHub Backend)

Includes BOTH the frontend website AND a **free, secure serverless GitHub backend** (`cloudflare-worker/worker.js`) so every user who registers is automatically saved to `data/profiles.json` on GitHub and visible to all visitors worldwide — **without exposing your GitHub token**.

## 5-Minute Free Live Setup
1. **Upload website to GitHub**: Create a repo (e.g. `rishtasetu`), upload `index.html`, `data/profiles.json`, `assets/`, and `.nojekyll`. Enable **Settings → Pages → `main` / `/ (root)`**.
2. **Create a Fine-Grained GitHub Token**: Go to GitHub → Settings → Developer settings → Fine-grained tokens → allow **only** your `rishtasetu` repo with **Contents: Read & Write**.
3. **Deploy the Free Backend (Cloudflare Workers)**:
   - Sign in at `dash.cloudflare.com` (Free plan) → **Workers & Pages → Create Worker**.
   - Paste `cloudflare-worker/worker.js` and click **Deploy**.
   - Copy your worker URL (e.g. `https://rishtasetu-api.yourname.workers.dev`).
4. **Add Environment Variables in Cloudflare** (Settings → Variables & Secrets):
   - `GITHUB_TOKEN` (encrypt as Secret)
   - `GITHUB_REPO` = `kl733993-cmyk/rishtasetu`
   - `GITHUB_BRANCH` = `main`
   - `GITHUB_PATH` = `data/profiles.json`
   - `ALLOWED_ORIGIN` = `https://kl733993-cmyk.github.io`
5. **Connect Frontend**: Open `index.html`, paste your Worker URL into `const BACKEND_API_URL = '...';`, and commit.

Every visitor now loads live profiles from GitHub and every new registration commits straight into `data/profiles.json`!

> **Privacy Reminder:** Never store real private phone numbers, passwords, or IDs in a public GitHub repo. Use a **private repo** (works seamlessly through the Cloudflare Worker!) or move to Supabase/Firebase for full authentication.
