# SkyLens Yemen — SEO deployment notes

This frontend uses React Router (client-side rendering) and includes route-level metadata through `src/components/PageSeo.jsx`. The canonical public host is `https://www.skylensyemen.com/`, matching the preferred host reported by Google Search Console.

## SEO changes in this package
- Consistent `www` canonical URL in the HTML shell and route-level metadata.
- Arabic homepage title and description, robots directives, Open Graph and Twitter preview metadata.
- Organization and WebSite JSON-LD structured data.
- `robots.txt` references the canonical sitemap URL and disallows private admin/API paths.
- `sitemap.xml` lists the seven public top-level pages.
- Existing route-level SEO metadata remains in place for the homepage, services, portfolio, locations, cities, about, contact, and detail pages.
- Removed references to a PNG favicon that is not present; the existing SVG favicon is used.

## Deploy
1. Deploy the contents of the `frontend` directory to the existing frontend hosting project. Do not replace or redeploy the backend for these frontend SEO changes.
2. Confirm that these URLs load successfully:
   - `https://www.skylensyemen.com/`
   - `https://www.skylensyemen.com/robots.txt`
   - `https://www.skylensyemen.com/sitemap.xml`
   - `https://www.skylensyemen.com/favicon.svg`
   - `https://www.skylensyemen.com/images/skylens-yemen-og.jpg`
3. In Google Search Console, inspect the `www` homepage and each important public route, then request indexing where appropriate.
4. Submit `https://www.skylensyemen.com/sitemap.xml` in the Sitemaps report. If the old non-www sitemap is already submitted, it can remain temporarily; after confirming the new sitemap is processed, remove the old entry if desired.

## Important
- These changes improve technical metadata and sitemap consistency; they do not guarantee ranking or immediate indexing.
- This is a React single-page application. Route metadata is updated after JavaScript loads. For stronger initial HTML per-route SEO and social previews, prerendering or server-side rendering is a future improvement.
- No backend, API, database, authentication, or admin functionality was changed.
