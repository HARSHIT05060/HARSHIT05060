import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mulberry32 } from "./lib/svg.mjs";
import {
  renderAboutCard,
  renderFooterCard,
  renderHeaderCard,
  renderLanguagesCard,
  renderLinkCard,
  renderProjectCard,
  renderProjectsHeadingCard,
  renderStackCard,
  renderStatsCard,
  renderStreakCard,
} from "./lib/cards.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(__dirname, "config.json");
const DATA_PATH = path.join(__dirname, "data", "github.json");
const CARDS_DIR = path.join(__dirname, "cards");
const README_PATH = path.join(ROOT, "README.md");

function buildSampleData(config) {
  const rand = mulberry32(5060);
  const end = new Date("2026-12-15T00:00:00Z");
  // Align start to Sunday 52 weeks before end's week
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 52 * 7 - start.getUTCDay());

  const weeks = [];
  const cursor = new Date(start);
  let total = 0;

  for (let w = 0; w < 53; w++) {
    const week = [];
    for (let d = 0; d < 7; d++) {
      if (cursor > end) break;
      const dateStr = cursor.toISOString().slice(0, 10);
      // Plant a clean 14-day longest streak in week 34-35 and 4-day current streak at end
      const dayOffsetFromEnd = Math.round((end - cursor) / 86400000);
      let count = 0;
      if (w >= 34 && w <= 35) {
        count = 3 + Math.floor(rand() * 6);
      } else if (dayOffsetFromEnd >= 0 && dayOffsetFromEnd < 4) {
        count = 2 + Math.floor(rand() * 4);
      } else if (rand() > 0.42) {
        count = 1 + Math.floor(rand() * 7);
      }
      total += count;
      week.push({ date: dateStr, count });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    if (week.length > 0) weeks.push(week);
  }

  return {
    isSample: true,
    username: config.username,
    stats: {
      commits: 342,
      prs: 28,
      issues: 19,
      stars: 14,
      repos: 25,
      followers: 8,
    },
    languages: [
      { name: "JavaScript", percent: 52 },
      { name: "HTML", percent: 18 },
      { name: "CSS", percent: 14 },
      { name: "TypeScript", percent: 10 },
      { name: "Python", percent: 6 },
    ],
    calendar: {
      totalContributions: total,
      weeks,
    },
  };
}

async function loadProfileData(config) {
  try {
    const raw = await fs.readFile(DATA_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return { isSample: false, ...parsed };
  } catch {
    return buildSampleData(config);
  }
}

function shortFileHash(content) {
  return crypto.createHash("sha256").update(content).digest("hex").slice(0, 8);
}

function pictureTag({ baseName, alt, width = "100%", hashes = {} }) {
  const darkQ = hashes[`${baseName}-dark.svg`] ? `?v=${hashes[`${baseName}-dark.svg`]}` : "";
  const lightQ = hashes[`${baseName}-light.svg`] ? `?v=${hashes[`${baseName}-light.svg`]}` : "";
  return `<picture>
  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${baseName}-dark.svg${darkQ}" />
  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${baseName}-light.svg${lightQ}" />
  <img src="profile/cards/${baseName}-light.svg${lightQ}" alt="${alt}" width="${width}" />
</picture>`;
}

function buildReadme(config, hashes) {
  const projectRows = [];
  for (let i = 0; i < config.projects.length; i += 2) {
    const pair = config.projects.slice(i, i + 2);
    const links = pair
      .map((p, offset) => {
        const idx = i + offset + 1;
        return `<a href="${p.link}">${pictureTag({
          baseName: `project-${idx}`,
          alt: `${p.name}: ${p.description}`,
          width: "49%",
          hashes,
        })}</a>`;
      })
      .join("\n  ");
    projectRows.push(`<p align="center">\n  ${links}\n</p>`);
  }

  const linkWidth = config.links.length >= 5 ? "19%" : "23%";
  const linkRow = config.links
    .map((l, idx) => {
      return `<a href="${l.url}">${pictureTag({
        baseName: `link-${idx + 1}`,
        alt: `${l.name} (${l.handle})`,
        width: linkWidth,
        hashes,
      })}</a>`;
    })
    .join("\n  ");

  return `<p align="center">
${pictureTag({
  baseName: "header",
  alt: `${config.shortName} - ${config.role}`,
  width: "100%",
  hashes,
})}
</p>

<p align="center">
${pictureTag({
  baseName: "about",
  alt: `About ${config.shortName} as a git log`,
  width: "100%",
  hashes,
})}
</p>

<p align="center">
${pictureTag({
  baseName: "stack",
  alt: `Tech stack for ${config.shortName}`,
  width: "100%",
  hashes,
})}
</p>

<p align="center">
  ${pictureTag({
    baseName: "stats",
    alt: `GitHub stats for ${config.username}`,
    width: "49%",
    hashes,
  })}
  ${pictureTag({
    baseName: "languages",
    alt: `Top programming languages for ${config.username}`,
    width: "49%",
    hashes,
  })}
</p>

<p align="center">
${pictureTag({
  baseName: "streak",
  alt: `Contribution graph and streak stats for ${config.username}`,
  width: "100%",
  hashes,
})}
</p>

<p align="center">
${pictureTag({
  baseName: "projects-heading",
  alt: "Featured Projects",
  width: "100%",
  hashes,
})}
</p>

${projectRows.join("\n\n")}

<p align="center">
  ${linkRow}
</p>

<p align="center">
${pictureTag({
  baseName: "footer",
  alt: "git push origin main - Everything up-to-date",
  width: "100%",
  hashes,
})}
</p>
`;
}

function validateSvg(name, content) {
  if (!content.startsWith("<?xml") || !content.includes("<svg ") || !content.trim().endsWith("</svg>")) {
    throw new Error(`Invalid SVG envelope in ${name}`);
  }
  if (/<script\b/i.test(content)) {
    throw new Error(`Forbidden <script> tag found in ${name}`);
  }
  if (/:hover\b/i.test(content)) {
    throw new Error(`Forbidden :hover selector found in ${name}`);
  }
  if (/https?:\/\//i.test(content.replace(/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/g, ""))) {
    throw new Error(`External URL found in ${name}`);
  }
  if (!content.includes("data:font/woff2;base64,")) {
    throw new Error(`Missing embedded JetBrains Mono base64 font in ${name}`);
  }
  if (!content.includes("@keyframes") || !content.includes("prefers-reduced-motion")) {
    throw new Error(`Missing CSS keyframes or prefers-reduced-motion in ${name}`);
  }
}

async function main() {
  const readmeOnly = process.argv.includes("--readme-only");
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
  const hashes = {};

  if (readmeOnly) {
    const files = await fs.readdir(CARDS_DIR);
    for (const name of files) {
      if (!name.endsWith(".svg")) continue;
      const svg = await fs.readFile(path.join(CARDS_DIR, name), "utf8");
      hashes[name] = shortFileHash(svg);
    }
    const readme = buildReadme(config, hashes);
    await fs.writeFile(README_PATH, readme, "utf8");
    console.log(`Updated README.md with cache-busting hashes for ${Object.keys(hashes).length} SVG cards.`);
    return;
  }

  const data = await loadProfileData(config);

  await fs.mkdir(CARDS_DIR, { recursive: true });

  const outputs = [];

  for (const mode of ["light", "dark"]) {
    const theme = config.theme[mode];

    outputs.push({
      name: `header-${mode}.svg`,
      svg: await renderHeaderCard({ config, mode, theme }),
    });
    outputs.push({
      name: `about-${mode}.svg`,
      svg: await renderAboutCard({ config, theme }),
    });
    outputs.push({
      name: `stack-${mode}.svg`,
      svg: await renderStackCard({ config, mode, theme }),
    });
    outputs.push({
      name: `stats-${mode}.svg`,
      svg: await renderStatsCard({ stats: data.stats, isSample: data.isSample, theme }),
    });
    outputs.push({
      name: `languages-${mode}.svg`,
      svg: await renderLanguagesCard({
        languages: data.languages,
        isSample: data.isSample,
        mode,
        theme,
      }),
    });
    outputs.push({
      name: `streak-${mode}.svg`,
      svg: await renderStreakCard({
        calendar: data.calendar,
        isSample: data.isSample,
        mode,
        theme,
      }),
    });
    outputs.push({
      name: `projects-heading-${mode}.svg`,
      svg: await renderProjectsHeadingCard({ config, theme }),
    });

    for (let i = 0; i < config.projects.length; i++) {
      outputs.push({
        name: `project-${i + 1}-${mode}.svg`,
        svg: await renderProjectCard({ project: config.projects[i], index: i, theme }),
      });
    }

    for (let i = 0; i < config.links.length; i++) {
      outputs.push({
        name: `link-${i + 1}-${mode}.svg`,
        svg: await renderLinkCard({ link: config.links[i], index: i, theme }),
      });
    }

    outputs.push({
      name: `footer-${mode}.svg`,
      svg: await renderFooterCard({ config, theme }),
    });
  }

  for (const { name, svg } of outputs) {
    validateSvg(name, svg);
    await fs.writeFile(path.join(CARDS_DIR, name), svg, "utf8");
    hashes[name] = shortFileHash(svg);
  }

  const readme = buildReadme(config, hashes);
  await fs.writeFile(README_PATH, readme, "utf8");

  console.log(
    `Rendered and validated ${outputs.length} SVG cards (${data.isSample ? "sample data" : "real GitHub data"}) and wrote README.md.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
