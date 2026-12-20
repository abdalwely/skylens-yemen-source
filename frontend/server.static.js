// Skylens-Yemen — resilient static production server (default port 3100, SPA fallback).
// Never 502s: if the build folder is missing (pod restart wipes build artifacts),
// it serves a branded auto-refreshing page and rebuilds in the background.
const http = require("http");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const root = __dirname;
const build = path.join(root, "build");
const host = process.env.HOST || "0.0.0.0";
const port = Number(process.env.PORT) || 3100;
const pubDir = path.join(root, "public");
const indexFile = path.join(build, "index.html");

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".zip": "application/zip",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".map": "application/json",
  ".woff2": "font/woff2",
};

const STARTING_HTML = `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8" />
<meta http-equiv="refresh" content="6" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Skylens-Yemen | سكاي لينس</title>
<style>
  body{margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:#08090C;font-family:'Segoe UI',Tahoma,sans-serif}
  .ring{width:46px;height:46px;border-radius:50%;border:3px solid #232838;border-top-color:#E5A93C;animation:spin 1s linear infinite}
  @keyframes spin{to{transform:rotate(360deg)}}
  h1{color:#F4F4F5;font-size:22px;margin:0}
  p{color:#A1A1AA;font-size:13px;margin:0}
  .mono{font-family:monospace;font-size:10px;letter-spacing:3px;color:#71717A;text-transform:uppercase}
</style>
</head>
<body>
  <div class="ring"></div>
  <h1>سكاي لينس - اليمن</h1>
  <p>الموقع يُجهَّز الآن — سيتم التحميل تلقائياً خلال لحظات</p>
  <p class="mono">Skylens-Yemen · warming up</p>
</body>
</html>`;

let building = false;
function buildMissing() {
  return !fs.existsSync(indexFile);
}

function ensureBuild() {
  if (!buildMissing() || building) return;
  building = true;
  console.log(
    "[static-server] build missing — running npm run build in background...",
  );
  const child = spawn("npm", ["run", "build"], {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  child.on("exit", (code) => {
    building = false;
    console.log("[static-server] build finished with code", code);
  });
  child.on("error", (err) => {
    building = false;
    console.error("[static-server] build spawn error:", err.message);
  });
}

ensureBuild();
setInterval(ensureBuild, 30000);

function sendStarting(res) {
  res.writeHead(503, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "Retry-After": "6",
  });
  res.end(STARTING_HTML);
}

http
  .createServer((req, res) => {
    try {
      if (buildMissing()) {
        ensureBuild();
        return sendStarting(res);
      }
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      let file = path.resolve(build, `.${urlPath.startsWith("/") ? urlPath : `/${urlPath}`}`);
      const relativeFile = path.relative(build, file);
      if (relativeFile === ".." || relativeFile.startsWith(`..${path.sep}`) || path.isAbsolute(relativeFile)) {
        res.writeHead(403);
        return res.end();
      }
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        const pubFile = path.resolve(pubDir, `.${urlPath.startsWith("/") ? urlPath : `/${urlPath}`}`);
        const relativePublicFile = path.relative(pubDir, pubFile);
        if (
          relativePublicFile !== ".." &&
          !relativePublicFile.startsWith(`..${path.sep}`) &&
          !path.isAbsolute(relativePublicFile) &&
          fs.existsSync(pubFile) &&
          !fs.statSync(pubFile).isDirectory()
        ) {
          file = pubFile; // uploads & public assets not yet rebuilt into build/
        } else {
          file = indexFile; // SPA fallback
        }
      }
      const ext = path.extname(file).toLowerCase();
      res.writeHead(200, {
        "Content-Type": mime[ext] || "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "X-Frame-Options": "DENY",
        "Cache-Control":
          ext === ".html" || ext === ".zip"
            ? "no-cache"
            : "public, max-age=604800",
      });
      const stream = fs.createReadStream(file);
      stream.on("error", () => {
        if (!res.headersSent) sendStarting(res);
        else res.destroy();
      });
      stream.pipe(res);
    } catch (e) {
      if (!res.headersSent) sendStarting(res);
      else res.destroy();
    }
  })
  .listen(port, host, () =>
    console.log(`Skylens static server listening on ${host}:${port}`),
  );
