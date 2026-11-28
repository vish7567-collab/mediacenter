# Ambalappara Gram Panchayat - News Gallery

A static HTML/CSS news gallery prepared for GitHub and Cloudflare Pages.

## Deploy using GitHub + Cloudflare Pages

1. Sign in to GitHub and create a new repository, for example `ambalappara-news-gallery`.
2. Upload `index.html` to the repository root and commit the changes.
3. Sign in to Cloudflare and open **Workers & Pages**.
4. Select **Create application** → **Pages** → **Connect to Git**.
5. Authorize GitHub and select the `ambalappara-news-gallery` repository.
6. For a plain static HTML site:
   - Framework preset: **None**
   - Build command: leave empty
   - Build output directory: `/` (or `.` if Cloudflare requests a relative directory)
7. Select **Save and Deploy**.
8. Cloudflare will provide a `*.pages.dev` URL. Open it to view the site.

## Notes

- No PHP, database, or build step is required.
- Images and links in the supplied code still point to their original external URLs.
- To update the gallery, edit `index.html` in GitHub and commit; Cloudflare Pages will redeploy automatically.
