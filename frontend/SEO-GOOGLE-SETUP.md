# Skylens Yemen — SEO and Google Search setup

This frontend package includes SEO improvements for the public website.

## Included changes
- Google Search Console HTML verification file copied to `public/`.
- Arabic homepage title and description focused on aerial drone photography and visual production in Yemen.
- Open Graph and Twitter large-image preview metadata.
- A 1200×630 social/search preview image at `public/images/skylens-yemen-og.jpg`.
- Organization and WebSite JSON-LD structured data.
- `robots.txt` pointing to the sitemap.
- A starter `sitemap.xml` for the public pages.
- Improved route-level metadata fallback in `src/components/PageSeo.jsx`.

## Deploy
1. Upload/commit the contents of this frontend folder to the same frontend project on Vercel.
2. Redeploy the frontend.
3. Verify these URLs after deployment:
   - `/googlecc3a467759069ef3.html`
   - `/robots.txt`
   - `/sitemap.xml`
   - `/images/skylens-yemen-og.jpg`
4. In Google Search Console, open the URL-prefix property for:
   `https://skylens-yemen-source-27bwf.vercel.app`
5. Choose HTML file verification and click Verify.
6. Submit `sitemap.xml` from the Sitemaps section.
7. Use URL Inspection for the homepage and request indexing.

## If you connect a custom domain
Replace `https://skylens-yemen-source-27bwf.vercel.app` with the final canonical domain in:
- `public/index.html`
- `public/robots.txt`
- `public/sitemap.xml`

Also update the site URL in the Google Search Console property.

## Important notes
- Google decides whether and when a thumbnail appears in search results; metadata and image accessibility improve eligibility but cannot guarantee a picture in every result.
- Social preview images (Open Graph/Twitter) are not a guarantee of a Google Search thumbnail.
- The site is a React single-page application. Route metadata is updated after React loads; for stronger per-route indexing and social previews, consider prerendering or server-side rendering later.
- No API, backend, database, authentication, or admin files were changed.
