# MediaCenter Live News Cards (No Database)

This package uses GitHub as the JSON file store and a Cloudflare Worker as a secure publisher. No database is used.

## Repository files
Upload `index.html`, `admin.html`, `config.js`, `README.md`, and the `data` folder (containing `news.json`) to the GitHub repository. `worker.js` is deployed separately as a Cloudflare Worker.

## 1) GitHub token
Create a GitHub fine-grained personal access token:
- GitHub Settings → Developer settings → Personal access tokens → Fine-grained tokens
- Repository access: only `mediacenter`
- Repository permissions: Contents = Read and write
Keep this token private. Never put it in `config.js` or any browser file.

## 2) Deploy Cloudflare Worker
Cloudflare Dashboard → Workers & Pages → Create → Worker → paste `worker.js` → Deploy.
In Worker Settings → Variables and Secrets, add:
- `GITHUB_OWNER` = `vish7567-collab`
- `GITHUB_REPO` = `mediacenter`
- `GITHUB_BRANCH` = `main`
- `ADMIN_USER` = choose your admin username
- `ADMIN_PASSWORD` = choose a strong password (mark as Secret)
- `GITHUB_TOKEN` = your fine-grained token (Secret)
- `SESSION_SECRET` = a long random secret (Secret)

## 3) Connect the website to Worker
After deploying, copy the Worker URL (example: https://mediacenter-api.<your-subdomain>.workers.dev).
Edit `config.js` and replace `https://YOUR-WORKER-NAME.YOUR-SUBDOMAIN.workers.dev` with the actual Worker URL. Commit the file to GitHub.

## 4) Cloudflare Pages
Connect the existing `mediacenter` GitHub repository to Cloudflare Pages. Framework preset: None. Build command: blank. Build output directory: `/` or `.` depending on the Pages UI. The Pages site serves `index.html` and `admin.html`.

## Publishing
Open `https://YOUR-PAGES-DOMAIN/admin.html`, log in, add the title/date/image URL and optional links, then click Save & Publish. Worker commits the updated `data/news.json` to GitHub. The public gallery fetches the JSON directly through the Worker, so it does not need a Pages rebuild for each card.

## Notes
- Existing 23 news cards from the supplied HTML have been migrated into `data/news.json`.
- Public updates depend on GitHub API and Worker availability.
- Images must be publicly accessible HTTPS URLs. This version accepts image hyperlinks, not local file uploads.
- Admin credentials and GitHub token are server-side Worker secrets, not client-side code.
