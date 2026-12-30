const fs = require("fs/promises");
const path = require("path");

function escapeXml(value) {
  return String(value).replace(/[<>&"']/g, (char) => ({
    "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;",
  })[char]);
}

function toSiteUrl(base, route) {
  const url = new URL(route.replace(/^\//, ""), `${base}/`);
  return url.toString();
}

async function getJson(apiBase, route) {
  const response = await fetch(`${apiBase}/api${route}`, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`API ${route} returned HTTP ${response.status}`);
  return response.json();
}

async function loadLocalEnv() {
  try {
    const envText = await fs.readFile(path.join(__dirname, "..", ".env"), "utf8");
    for (const line of envText.split(/\r?\n/)) {
      const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (!match || process.env[match[1]] !== undefined) continue;
      let value = match[2];
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
        value = value.slice(1, -1);
      }
      process.env[match[1]] = value;
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

async function main() {
  await loadLocalEnv();
  const rawSiteUrl = process.env.SITE_URL || process.env.REACT_APP_SITE_URL || "https://www.skylensyemen.com";
  const rawApiUrl = process.env.SITEMAP_API_URL || process.env.REACT_APP_BACKEND_URL;
  if (!rawSiteUrl || !rawApiUrl) {
    throw new Error("Set SITE_URL and SITEMAP_API_URL (or REACT_APP_BACKEND_URL) before generating the sitemap.");
  }

  const site = new URL(rawSiteUrl);
  if (site.hostname === "skylensyemen.com") site.hostname = "www.skylensyemen.com";
  const api = new URL(rawApiUrl);
  if (site.hostname === "your-domain.example" || api.hostname === "YOUR_PROJECT_REF.supabase.co") {
    throw new Error("Replace the example domain values with the real public website and backend URLs.");
  }
  if (!/^https?:$/.test(site.protocol) || !/^https?:$/.test(api.protocol)) {
    throw new Error("SITE_URL and backend URL must use HTTP or HTTPS.");
  }
  const base = site.origin + site.pathname.replace(/\/+$/, "");
  const apiBase = api.origin.replace(/\/+$/, "");

  const [portfolio, projects, countries, cities] = await Promise.all([
    getJson(apiBase, "/portfolio"),
    getJson(apiBase, "/projects"),
    getJson(apiBase, "/countries"),
    getJson(apiBase, "/cities"),
  ]);
  for (const [name, value] of Object.entries({ portfolio, projects, countries, cities })) {
    if (!Array.isArray(value)) throw new Error(`API ${name} response is not an array.`);
  }

  const routes = new Set([
    "/", "/portfolio", "/projects", "/services", "/about", "/contact", "/locations", "/cities",
  ]);
  portfolio.forEach((item) => item?.slug && routes.add(`/portfolio/${encodeURIComponent(item.slug)}`));
  projects.forEach((item) => item?.slug && routes.add(`/projects/${encodeURIComponent(item.slug)}`));
  countries.forEach((item) => item?.slug && routes.add(`/locations/country/${encodeURIComponent(item.slug)}`));
  cities.forEach((item) => item?.slug && routes.add(`/cities/${encodeURIComponent(item.slug)}`));

  const urls = [...routes].map((route) => `  <url><loc>${escapeXml(toSiteUrl(base, route))}</loc></url>`).join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  const publicDir = path.join(__dirname, "..", "public");
  const sitemapPath = path.join(publicDir, "sitemap.xml");
  const robotsPath = path.join(publicDir, "robots.txt");
  const tempPath = `${sitemapPath}.tmp`;
  await fs.writeFile(tempPath, xml, "utf8");
  await fs.rename(tempPath, sitemapPath);

  const robots = (await fs.readFile(robotsPath, "utf8")).split(/\r?\n/).filter((line) => !/^Sitemap:/i.test(line));
  robots.push(`Sitemap: ${toSiteUrl(base, "/sitemap.xml")}`);
  await fs.writeFile(robotsPath, `${robots.filter(Boolean).join("\n")}\n`, "utf8");
  console.log(`Generated ${routes.size} sitemap URLs for ${base}`);
}

main().catch((error) => {
  console.error("Sitemap generation failed:", error.message);
  process.exitCode = 1;
});
