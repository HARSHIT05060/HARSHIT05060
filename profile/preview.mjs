import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CARDS_DIR = path.join(__dirname, "cards");
const CONFIG_PATH = path.join(__dirname, "config.json");
const PORT = Number(process.env.PORT || 3456);

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildSectionHtml(config, mode) {
  const suffix = mode === "dark" ? "dark" : "light";
  const projPairs = [];
  for (let i = 0; i < config.projects.length; i += 2) {
    const pair = config.projects.slice(i, i + 2);
    const items = pair
      .map((p, off) => {
        const idx = i + off + 1;
        return `<a href="${escapeHtml(p.link)}" target="_blank" rel="noreferrer" style="display:inline-block;width:49%;"><img src="/cards/project-${idx}-${suffix}.svg" alt="${escapeHtml(p.name)}" style="width:100%;display:block;" /></a>`;
      })
      .join("\n");
    projPairs.push(`<div class="row-pair">${items}</div>`);
  }

  const linkWidth = config.links.length >= 5 ? "19%" : "23.5%";
  const linkItems = config.links
    .map(
      (l, i) =>
        `<a href="${escapeHtml(l.url)}" target="_blank" rel="noreferrer" style="display:inline-block;width:${linkWidth};"><img src="/cards/link-${i + 1}-${suffix}.svg" alt="${escapeHtml(l.name)}" style="width:100%;display:block;" /></a>`
    )
    .join("\n");

  return `
    <div class="gh-readme gh-${mode}">
      <div class="gh-badge">${mode.toUpperCase()} MODE · GitHub README Width (896px)</div>
      <div class="stack">
        <img src="/cards/header-${suffix}.svg" alt="Header" class="full" />
        <img src="/cards/about-${suffix}.svg" alt="About" class="full" />
        <img src="/cards/stack-${suffix}.svg" alt="Stack" class="full" />
        <div class="row-pair">
          <img src="/cards/stats-${suffix}.svg" alt="Stats" style="width:49%;display:block;" />
          <img src="/cards/languages-${suffix}.svg" alt="Languages" style="width:49%;display:block;" />
        </div>
        <img src="/cards/streak-${suffix}.svg" alt="Streak" class="full" />
        <img src="/cards/projects-heading-${suffix}.svg" alt="Projects" class="full" />
        ${projPairs.join("\n")}
        <div class="row-links">${linkItems}</div>
        <img src="/cards/footer-${suffix}.svg" alt="Footer" class="full" />
      </div>
    </div>
  `;
}

function buildHtml(config) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(config.shortName)} · GitHub Profile Cards Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background: #161b22;
      color: #f0f6fc;
    }
    header {
      position: sticky;
      top: 0;
      z-index: 10;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 12px 24px;
      background: rgba(22, 27, 34, 0.92);
      backdrop-filter: blur(8px);
      border-bottom: 1px solid #30363d;
    }
    .tabs { display: flex; gap: 8px; }
    button {
      padding: 7px 14px;
      border-radius: 6px;
      border: 1px solid #30363d;
      background: #21262d;
      color: #e6edf3;
      cursor: pointer;
      font-size: 13px;
      font-weight: 600;
    }
    button.active {
      background: #2563eb;
      border-color: #2563eb;
      color: #ffffff;
    }
    main {
      padding: 28px 16px 64px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 32px;
    }
    .gh-readme {
      width: 100%;
      max-width: 944px;
      padding: 24px;
      border-radius: 10px;
      border: 1px solid #30363d;
    }
    .gh-light { background: #ffffff; color: #1f2328; border-color: #d0d7de; }
    .gh-dark { background: #0d1117; color: #e6edf3; border-color: #30363d; }
    .gh-badge {
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.04em;
      margin-bottom: 16px;
      opacity: 0.72;
    }
    .stack {
      display: flex;
      flex-direction: column;
      gap: 14px;
      max-width: 896px;
      margin: 0 auto;
    }
    .full { width: 100%; display: block; }
    .row-pair {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 1.5%;
    }
    .row-links {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1.5%;
    }
    .hidden { display: none; }
  </style>
</head>
<body>
  <header>
    <div><strong>${escapeHtml(config.username)}</strong> · Local SVG Profile Preview</div>
    <div class="tabs">
      <button id="btn-both" class="active" onclick="setMode('both')">Light &amp; Dark</button>
      <button id="btn-dark" onclick="setMode('dark')">Dark Only</button>
      <button id="btn-light" onclick="setMode('light')">Light Only</button>
    </div>
  </header>
  <main>
    <div id="wrap-dark" style="width:100%;display:flex;justify-content:center;">${buildSectionHtml(config, "dark")}</div>
    <div id="wrap-light" style="width:100%;display:flex;justify-content:center;">${buildSectionHtml(config, "light")}</div>
  </main>
  <script>
    function setMode(mode) {
      const darkEl = document.getElementById('wrap-dark');
      const lightEl = document.getElementById('wrap-light');
      darkEl.classList.toggle('hidden', mode === 'light');
      lightEl.classList.toggle('hidden', mode === 'dark');
      for (const id of ['both', 'dark', 'light']) {
        document.getElementById('btn-' + id).classList.toggle('active', id === mode);
      }
    }
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const urlPath = (req.url || "/").split("?")[0];
    if (urlPath === "/") {
      const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(buildHtml(config));
      return;
    }

    if (urlPath.startsWith("/cards/") && urlPath.endsWith(".svg")) {
      const filename = path.basename(urlPath);
      const filePath = path.join(CARDS_DIR, filename);
      const svg = await fs.readFile(filePath, "utf8");
      res.writeHead(200, {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(svg);
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
  } catch (err) {
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end(err.message);
  }
});

server.listen(PORT, () => {
  console.log(`Profile preview running at http://localhost:${PORT}`);
});
