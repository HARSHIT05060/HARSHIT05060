import {
  CYCLE_SECONDS,
  createTextTracker,
  escapeXml,
  formatCompactNumber,
  mulberry32,
  renderSampleBadge,
  shortHash,
  wrapText,
  wrapSvg,
} from "./svg.mjs";
import { renderIcon } from "./icons.mjs";
import { buildPixelTextGrid } from "./pixel-font.mjs";

const LANG_PALETTE = {
  light: ["#1D4ED8", "#2563EB", "#0284C7", "#D97706", "#475569", "#94A3B8"],
  dark: ["#3B82F6", "#38BDF8", "#6366F1", "#F59E0B", "#64748B", "#475569"],
};

const LIGHT_ICON_OVERRIDES = {
  "#F7DF1E": "#CA8A04",
  "#61DAFB": "#0284C7",
  "#94A3B8": "#0F172A",
};

const REPO_LANG_COLORS = {
  JavaScript: "#F59E0B",
  TypeScript: "#3178C6",
  Python: "#3572A5",
  Java: "#EA580C",
  HTML: "#E34C26",
  CSS: "#563D7C",
  PHP: "#4F5D95",
};

function renderSectionHeader({ title, subtitle, rightText, theme, textTracker, delay = 0.05 }) {
  textTracker.bold(title);
  if (subtitle) textTracker.regular(subtitle);
  if (rightText) textTracker.regular(rightText);

  const sq = `<rect class="sq" x="36" y="28" width="12" height="12" rx="3" fill="${theme.squares[3]}" style="animation-delay:${delay}s"/>
  <rect class="sq" x="52" y="28" width="12" height="12" rx="3" fill="${theme.squares[2]}" style="animation-delay:${(delay + 0.08).toFixed(2)}s"/>`;

  const titleEl = `<text x="76" y="39" font-size="13.5" font-weight="700" fill="${theme.text}" letter-spacing="0.8" class="fade-hold" style="animation-delay:${delay}s">${escapeXml(title)}</text>`;
  const subEl = subtitle
    ? `<text x="${76 + title.length * 8.9 + 14}" y="39" font-size="12" font-weight="400" fill="${theme.secondary}" class="fade-hold" style="animation-delay:${(delay + 0.08).toFixed(2)}s">${escapeXml(subtitle)}</text>`
    : "";
  const rightEl = rightText
    ? `<text x="1244" y="39" text-anchor="end" font-size="12" font-weight="400" fill="${theme.secondary}" class="fade-hold" style="animation-delay:${(delay + 0.1).toFixed(2)}s">${escapeXml(rightText)}</text>`
    : "";

  return `${sq}${titleEl}${subEl}${rightEl}`;
}

function buildMonogramCellColor(r, c, theme, mode) {
  // Corner L-brackets
  const isTopLeft = (r === 1 && (c === 1 || c === 2)) || (r === 2 && c === 1);
  const isTopRight = (r === 1 && (c === 18 || c === 19)) || (r === 2 && c === 19);
  const isBotLeft = (r === 19 && (c === 1 || c === 2)) || (r === 18 && c === 1);
  const isBotRight = (r === 19 && (c === 18 || c === 19)) || (r === 18 && c === 19);
  if (isTopRight) return { color: theme.warm, kind: "accent" };
  if (isTopLeft || isBotLeft || isBotRight) return { color: theme.squares[2], kind: "bracket" };

  // Bold geometric "H" (cols 3..8, rows 4..13)
  const inH =
    r >= 4 &&
    r <= 13 &&
    (c === 3 || c === 4 || c === 7 || c === 8 || ((c === 5 || c === 6) && (r === 8 || r === 9)));
  if (inH) {
    const shade = r <= 5 ? theme.squares[4] : theme.squares[3];
    return { color: mode === "light" ? theme.squares[4] : shade, kind: "letter" };
  }

  // Bold geometric "K" (cols 11..17, rows 4..13)
  const inKStem = r >= 4 && r <= 13 && (c === 11 || c === 12);
  const inKMid = (r === 8 || r === 9) && c === 13;
  const inKTopArm =
    (r === 7 && (c === 14 || c === 15)) ||
    (r === 6 && (c === 15 || c === 16)) ||
    (r === 5 && (c === 16 || c === 17)) ||
    (r === 4 && (c === 16 || c === 17));
  const inKBotArm =
    (r === 10 && (c === 14 || c === 15)) ||
    (r === 11 && (c === 15 || c === 16)) ||
    (r === 12 && (c === 16 || c === 17)) ||
    (r === 13 && (c === 16 || c === 17));

  if (inKStem || inKMid || inKTopArm || inKBotArm) {
    return { color: mode === "light" ? "#0284C7" : theme.accentSoft, kind: "letter" };
  }

  // Bottom 15-square activity bar (row 16, cols 3..17)
  if (r === 16 && c >= 3 && c <= 17) {
    if (c >= 16) return { color: theme.warm, kind: "bar" };
    const idx = Math.min(4, 1 + Math.floor(((c - 3) / 13) * 3.9));
    return { color: theme.squares[idx], kind: "bar" };
  }

  return { color: theme.squares[0], kind: "bg" };
}

export async function renderHeaderCard({ config, mode, theme }) {
  const width = 1280;
  const height = 420;
  const t = createTextTracker();

  const handleLabel = `> ${config.fullName} · @${config.username}`;
  const statusLabel = "MERN STACK";
  const roles = config.roles?.length ? config.roles : [config.role];
  t.regular(handleLabel);
  t.bold(statusLabel);
  t.bold(config.role);
  for (const r of roles) t.bold(r);
  const metaLine = `${config.location}  ·  github.com/${config.username}  ·  payroll-mu.vercel.app`;
  t.regular(metaLine);

  // 1. Left: 21x21 animated HK square-matrix developer emblem
  const mSize = 21;
  const mSq = 12.8;
  const mGap = 3.4;
  const mPitch = mSq + mGap;
  const mX = 43.5;
  const mY = 41.5;

  const emblemCells = [];
  for (let r = 0; r < mSize; r++) {
    for (let c = 0; c < mSize; c++) {
      const { color, kind } = buildMonogramCellColor(r, c, theme, mode);
      const x = (mX + c * mPitch).toFixed(1);
      const y = (mY + r * mPitch).toFixed(1);
      if (kind === "bg") {
        emblemCells.push(
          `<rect x="${x}" y="${y}" width="${mSq}" height="${mSq}" rx="3" fill="${color}" opacity="0.72"/>`
        );
      } else {
        const dist = Math.hypot(r - 9, c - 10);
        const delay = (0.12 + dist * 0.055).toFixed(3);
        emblemCells.push(
          `<rect class="sq" x="${x}" y="${y}" width="${mSq}" height="${mSq}" rx="3" fill="${color}" style="animation-delay:${delay}s"/>`
        );
      }
    }
  }

  // 2. Right: Name in 5x7 pixel font on 45x11 grid
  const cols = 45;
  const rows = 11;
  const nameGrid = buildPixelTextGrid(config.shortName, cols, rows);
  const nCell = 14;
  const nGap = 4;
  const nPitch = nCell + nGap;
  const nameX = 426;
  const nameY = 84;

  const rand = mulberry32(42060);
  const baseNameFill = mode === "dark" ? "#3B82F6" : "#2563EB";
  const sweepFill = mode === "dark" ? "#BAE6FD" : "#1E3A8A";

  const baseCells = [];
  const randOverlays = [];
  const nameCells = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = nameX + c * nPitch;
      const y = nameY + r * nPitch;
      baseCells.push(
        `<rect x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3" fill="${theme.squares[0]}"/>`
      );

      const roll = rand();
      if (roll > 0.34) {
        const shadeIdx = roll > 0.85 ? 3 : roll > 0.62 ? 2 : 1;
        const rDelay = (c * 0.015 + r * 0.02).toFixed(3);
        randOverlays.push(
          `<rect class="rand-sq" x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3" fill="${theme.squares[shadeIdx]}" opacity="0" style="animation-delay:${rDelay}s"/>`
        );
      }

      if (nameGrid[r][c]) {
        const nDelay = (c * 0.032).toFixed(3);
        nameCells.push(
          `<rect class="name-sq" x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3" fill="${baseNameFill}" style="animation-delay:${nDelay}s"/>`
        );
      }
    }
  }

  // 3. Animated 4-role cycler (inspired by previous README typing banner)
  const roleAnimations = roles.slice(0, 4).map((roleText, idx) => {
    const startPct = 10 + idx * 18;
    const inPct = startPct + 3;
    const outStartPct = startPct + 16;
    const outEndPct = startPct + 18;
    const animName = `roleSlot${idx}`;
    const kf = `@keyframes ${animName} {
      0%, ${startPct}% { opacity: 0; transform: translateY(6px); }
      ${inPct}%, ${outStartPct}% { opacity: 1; transform: translateY(0); }
      ${outEndPct}%, 100% { opacity: 0; transform: translateY(-6px); }
    }`;
    const el = `<text class="role-cycle" x="${nameX + 18}" y="324" font-size="19.5" font-weight="700" fill="${theme.text}" opacity="0" style="animation: ${animName} ${CYCLE_SECONDS}s ease-in-out infinite both;">${escapeXml(roleText)}</text>`;
    return { kf, el };
  });

  const extraCss = `
    .rand-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: randGraph ${CYCLE_SECONDS}s ease-out infinite both;
    }
    .name-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: nameSweep ${CYCLE_SECONDS}s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    .role-static {
      animation: roleStaticHide ${CYCLE_SECONDS}s linear infinite both;
    }
    .cursor-sq {
      animation: cursorBlink 1.1s steps(2, start) infinite;
    }
    ${roleAnimations.map((r) => r.kf).join("\n")}
    @keyframes roleStaticHide {
      0%, 100% { opacity: 0; }
    }
    @keyframes cursorBlink {
      0%, 49% { opacity: 1; }
      50%, 100% { opacity: 0.15; }
    }
    @keyframes randGraph {
      0% { opacity: 0; transform: scale(0.4); }
      4% { opacity: 0.95; transform: scale(1); }
      14% { opacity: 0.9; transform: scale(1); }
      24% { opacity: 0; transform: scale(0.75); }
      100% { opacity: 0; transform: scale(0.4); }
    }
    @keyframes nameSweep {
      0%, 10% { opacity: 0; transform: scale(0.35); fill: ${baseNameFill}; }
      15% { opacity: 1; transform: scale(1); fill: ${baseNameFill}; }
      22% { opacity: 1; transform: scale(1.1); fill: ${sweepFill}; }
      29%, 82% { opacity: 1; transform: scale(1); fill: ${baseNameFill}; }
      90%, 100% { opacity: 0; transform: scale(0.35); fill: ${baseNameFill}; }
    }
  `;

  const body = `
    <rect x="32" y="30" width="362" height="362" rx="16" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1.2"/>
    <g>${emblemCells.join("")}</g>

    <g class="fade-hold" style="animation-delay:0.1s">
      <rect x="${nameX}" y="44" width="10" height="10" rx="2.5" fill="${theme.accent}"/>
      <text x="${nameX + 18}" y="53.5" font-size="13" font-weight="400" fill="${theme.secondary}">${escapeXml(handleLabel)}</text>
      <rect x="1132" y="38" width="100" height="22" rx="6" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
      <text x="1182" y="53" text-anchor="middle" font-size="10.5" font-weight="700" fill="${theme.accent}" letter-spacing="0.7">${escapeXml(statusLabel)}</text>
    </g>

    <g>${baseCells.join("")}${randOverlays.join("")}${nameCells.join("")}</g>

    <g>
      <rect class="cursor-sq" x="${nameX}" y="311" width="10" height="16" rx="2.5" fill="${theme.accentSoft}" opacity="0"/>
      <text class="role-static" x="${nameX}" y="324" font-size="18.5" font-weight="700" fill="${theme.text}">${escapeXml(config.role)}</text>
      ${roleAnimations.map((r) => r.el).join("")}
    </g>

    <g class="fade-hold" style="animation-delay:0.9s">
      <rect x="${nameX}" y="348" width="10" height="10" rx="2.5" fill="${theme.accent}"/>
      <rect x="${nameX + 14}" y="348" width="10" height="10" rx="2.5" fill="${theme.warm}"/>
      <text x="${nameX + 34}" y="357.5" font-size="13.5" font-weight="400" fill="${theme.secondary}">${escapeXml(metaLine)}</text>
    </g>
  `;

  return wrapSvg({
    width,
    height,
    theme,
    extraCss,
    body,
    textTracker: t,
    title: `${config.fullName} - ${config.role}`,
  });
}

export async function renderAboutCard({ config, theme }) {
  const width = 1280;
  const rowStep = 46;
  const startY = 92;
  const commits = config.about;
  const height = startY + commits.length * rowStep + 18;
  const t = createTextTracker();

  const header = renderSectionHeader({
    title: "ABOUT",
    subtitle: "git log --graph --oneline",
    rightText: `${commits.length} commits`,
    theme,
    textTracker: t,
  });

  const branchX = 64;
  const branchTop = startY;
  const branchBottom = startY + (commits.length - 1) * rowStep;
  const branchLen = Math.max(40, branchBottom - branchTop);

  const rows = commits.map((item, idx) => {
    const y = startY + idx * rowStep;
    const hash = shortHash(`${item.message}|${item.date}`);
    const isHead = idx === 0;
    const delay = (0.2 + idx * 0.32).toFixed(2);

    t.bold(hash);
    if (isHead) t.bold("(HEAD -> main)");
    t.regular(item.message);
    t.regular(item.date);

    const nodeColor = isHead ? theme.warm : theme.squares[3];
    const headBadge = isHead
      ? `<text x="170" y="${y + 4.5}" font-size="13.5" font-weight="700" fill="${theme.accentSoft}">(HEAD -&gt; main)</text>`
      : "";
    const msgX = isHead ? 302 : 170;

    return `<g class="fade-hold" style="animation-delay:${delay}s">
      <rect class="sq" x="${branchX - 7}" y="${y - 7}" width="14" height="14" rx="3.5" fill="${nodeColor}" stroke="${theme.card}" stroke-width="2" style="animation-delay:${delay}s"/>
      <text x="94" y="${y + 4.5}" font-size="14" font-weight="700" fill="${theme.accent}">${escapeXml(hash)}</text>
      ${headBadge}
      <text x="${msgX}" y="${y + 4.5}" font-size="14.5" font-weight="400" fill="${theme.text}">${escapeXml(item.message)}</text>
      <text x="1244" y="${y + 4.5}" text-anchor="end" font-size="13" font-weight="400" fill="${theme.secondary}">${escapeXml(item.date)}</text>
    </g>`;
  });

  const body = `
    ${header}
    <line class="line-draw" x1="${branchX}" y1="${branchTop}" x2="${branchX}" y2="${branchBottom}" stroke="${theme.squares[2]}" stroke-width="3" stroke-linecap="round" stroke-dasharray="${branchLen}" style="--len:${branchLen};animation-delay:0.15s"/>
    ${rows.join("")}
  `;

  return wrapSvg({
    width,
    height,
    theme,
    body,
    textTracker: t,
    title: "About - git log",
  });
}

export async function renderStackCard({ config, mode, theme }) {
  const width = 1280;
  const cols = 8;
  const tileW = 136;
  const tileH = 104;
  const gap = 16;
  const xStart = 40;
  const yStart = 76;
  const rowsCount = Math.ceil(config.stack.length / cols);
  const height = yStart + rowsCount * tileH + Math.max(0, rowsCount - 1) * gap + 32;
  const t = createTextTracker();

  const header = renderSectionHeader({
    title: "STACK",
    subtitle: "tools & technologies",
    rightText: `${config.stack.length} tools`,
    theme,
    textTracker: t,
  });

  const tiles = config.stack.map((tool, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = xStart + col * (tileW + gap);
    const y = yStart + row * (tileH + gap);
    const delay = (0.14 + i * 0.08).toFixed(2);
    const accentShade = theme.squares[1 + (i % 3)];
    const rawColor = tool.color || theme.accent;
    const iconColor =
      mode === "light" ? LIGHT_ICON_OVERRIDES[rawColor] || rawColor : rawColor;

    t.regular(tool.name);

    const iconSvg = renderIcon(tool.icon, {
      x: x + (tileW - 32) / 2,
      y: y + 22,
      size: 32,
      color: iconColor,
    });

    return `<g class="tile-flip" style="animation-delay:${delay}s">
      <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="12" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1.2"/>
      <rect x="${x + tileW - 18}" y="${y + 10}" width="8" height="8" rx="2" fill="${accentShade}"/>
      ${iconSvg}
      <text x="${x + tileW / 2}" y="${y + 82}" text-anchor="middle" font-size="12.5" font-weight="400" fill="${theme.text}">${escapeXml(tool.name)}</text>
    </g>`;
  });

  const body = `${header}${tiles.join("")}`;
  return wrapSvg({
    width,
    height,
    theme,
    body,
    textTracker: t,
    title: "Tech Stack",
  });
}

export async function renderStatsCard({ stats, isSample, theme }) {
  const width = 630;
  const height = 340;
  const t = createTextTracker();

  const headerTitle = "STATS";
  t.bold(headerTitle);
  const header = `
    <rect class="sq" x="28" y="26" width="11" height="11" rx="3" fill="${theme.squares[3]}" style="animation-delay:0.05s"/>
    <rect class="sq" x="43" y="26" width="11" height="11" rx="3" fill="${theme.squares[2]}" style="animation-delay:0.12s"/>
    <text x="64" y="36" font-size="13.5" font-weight="700" fill="${theme.text}" letter-spacing="0.8" class="fade-hold" style="animation-delay:0.05s">${headerTitle}</text>
    ${isSample ? renderSampleBadge({ x: 602, y: 20, theme, textTracker: t }) : ""}
  `;

  const metrics = [
    { label: "Commits", value: stats.commits },
    { label: "PRs", value: stats.prs },
    { label: "Issues", value: stats.issues },
    { label: "Stars", value: stats.stars },
    { label: "Repos", value: stats.repos },
  ];

  const maxBlocks = 10;
  const scaleCeiling = Math.max(1200, ...metrics.map((m) => m.value));
  const blockW = 64;
  const blockH = 14;
  const blockGap = 4;
  const baseY = 278;
  const colPositions = [78, 196, 314, 432, 550];

  const towers = metrics.map((m, colIdx) => {
    const cx = colPositions[colIdx];
    const x = cx - blockW / 2;
    const count =
      m.value <= 0
        ? 1
        : Math.min(
            maxBlocks,
            Math.max(1, Math.round((Math.log10(m.value + 1) / Math.log10(scaleCeiling + 1)) * maxBlocks))
          );

    const valText = formatCompactNumber(m.value);
    t.bold(valText);
    t.regular(m.label);

    const blocks = [];
    for (let b = 0; b < maxBlocks; b++) {
      const y = baseY - (b + 1) * (blockH + blockGap);
      if (b < count) {
        const shadeIdx = Math.min(4, 1 + Math.floor((b / Math.max(1, maxBlocks - 1)) * 3.9));
        const delay = (0.18 + colIdx * 0.14 + b * 0.065).toFixed(2);
        blocks.push(
          `<rect class="drop-sq" x="${x}" y="${y}" width="${blockW}" height="${blockH}" rx="3.5" fill="${theme.squares[shadeIdx]}" style="animation-delay:${delay}s"/>`
        );
      } else {
        blocks.push(
          `<rect x="${x}" y="${y}" width="${blockW}" height="${blockH}" rx="3.5" fill="${theme.squares[0]}" opacity="0.55"/>`
        );
      }
    }

    const topY = baseY - count * (blockH + blockGap) - 10;
    const numDelay = (0.25 + colIdx * 0.14 + count * 0.065).toFixed(2);

    return `
      ${blocks.join("")}
      <text class="fade-hold" x="${cx}" y="${topY}" text-anchor="middle" font-size="15" font-weight="700" fill="${theme.text}" style="animation-delay:${numDelay}s">${escapeXml(valText)}</text>
      <text class="fade-hold" x="${cx}" y="306" text-anchor="middle" font-size="12.5" font-weight="400" fill="${theme.secondary}" style="animation-delay:${(0.15 + colIdx * 0.08).toFixed(2)}s">${escapeXml(m.label)}</text>
    `;
  });

  return wrapSvg({
    width,
    height,
    theme,
    body: `${header}${towers.join("")}`,
    textTracker: t,
    title: "GitHub Stats",
  });
}

function allocate100Squares(languages) {
  if (!languages?.length) {
    return [{ name: "JavaScript", count: 100 }];
  }
  const top = languages.slice(0, 5);
  const topSum = top.reduce((s, l) => s + l.percent, 0);
  const buckets = top.map((l) => ({ name: l.name, exact: l.percent }));
  const remainder = Math.max(0, 100 - topSum);
  if (remainder >= 0.5) {
    buckets.push({ name: "Other", exact: remainder });
  } else if (topSum > 0) {
    const scale = 100 / topSum;
    for (const b of buckets) b.exact *= scale;
  }

  const floored = buckets.map((b) => ({
    name: b.name,
    count: Math.floor(b.exact),
    frac: b.exact - Math.floor(b.exact),
  }));
  let diff = 100 - floored.reduce((s, b) => s + b.count, 0);
  const byFrac = [...floored].sort((a, b) => b.frac - a.frac);
  let i = 0;
  while (diff > 0 && byFrac.length > 0) {
    byFrac[i % byFrac.length].count += 1;
    diff -= 1;
    i += 1;
  }
  return floored.filter((b) => b.count > 0);
}

export async function renderLanguagesCard({ languages, isSample, mode, theme }) {
  const width = 630;
  const height = 340;
  const t = createTextTracker();
  const palette = LANG_PALETTE[mode];

  const headerTitle = "LANGUAGES";
  t.bold(headerTitle);
  const header = `
    <rect class="sq" x="28" y="26" width="11" height="11" rx="3" fill="${theme.squares[3]}" style="animation-delay:0.05s"/>
    <rect class="sq" x="43" y="26" width="11" height="11" rx="3" fill="${theme.squares[2]}" style="animation-delay:0.12s"/>
    <text x="64" y="36" font-size="13.5" font-weight="700" fill="${theme.text}" letter-spacing="0.8" class="fade-hold" style="animation-delay:0.05s">${headerTitle}</text>
    ${isSample ? renderSampleBadge({ x: 602, y: 20, theme, textTracker: t }) : ""}
  `;

  const buckets = allocate100Squares(languages);
  const cells = [];
  for (let idx = 0; idx < buckets.length; idx++) {
    const color = palette[idx % palette.length];
    for (let k = 0; k < buckets[idx].count; k++) {
      cells.push(color);
    }
  }
  while (cells.length < 100) cells.push(theme.squares[0]);

  const gridX = 32;
  const gridY = 68;
  const sq = 20;
  const gap = 4;
  const pitch = sq + gap;

  const gridRects = [];
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = gridX + c * pitch;
    const y = gridY + r * pitch;
    const delay = (0.12 + i * 0.022).toFixed(3);
    gridRects.push(
      `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="4" fill="${theme.squares[0]}" opacity="0.45"/>` +
        `<rect class="sq" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="4" fill="${cells[i]}" style="animation-delay:${delay}s"/>`
    );
  }

  const legendX = 304;
  const legendStartY = 82;
  const legendStep = 38;
  const legendItems = buckets.map((b, idx) => {
    const y = legendStartY + idx * legendStep;
    const color = palette[idx % palette.length];
    const pct = `${b.count}%`;
    const delay = (0.25 + idx * 0.14).toFixed(2);
    t.regular(b.name);
    t.bold(pct);

    return `<g class="fade-hold" style="animation-delay:${delay}s">
      <rect x="${legendX}" y="${y - 12}" width="15" height="15" rx="3.5" fill="${color}"/>
      <text x="${legendX + 26}" y="${y}" font-size="14" font-weight="400" fill="${theme.text}">${escapeXml(b.name)}</text>
      <text x="598" y="${y}" text-anchor="end" font-size="14" font-weight="700" fill="${theme.text}">${escapeXml(pct)}</text>
    </g>`;
  });

  const noteText = "1 square = 1% of codebase";
  t.regular(noteText);
  const note = `<text class="fade-hold" x="304" y="302" font-size="11.5" font-weight="400" fill="${theme.secondary}" style="animation-delay:0.8s">${escapeXml(noteText)}</text>`;

  return wrapSvg({
    width,
    height,
    theme,
    body: `${header}${gridRects.join("")}${legendItems.join("")}${note}`,
    textTracker: t,
    title: "Top Languages",
  });
}

function formatShortDate(isoDate) {
  if (!isoDate) return "—";
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

export function computeStreaks(weeks) {
  const days = weeks.flat();
  let longest = { length: 0, start: null, end: null, dates: new Set() };
  let curLen = 0;
  let curStart = null;
  let curDates = [];

  for (const d of days) {
    if (d.count > 0) {
      if (curLen === 0) curStart = d.date;
      curLen += 1;
      curDates.push(d.date);
      if (curLen > longest.length) {
        longest = {
          length: curLen,
          start: curStart,
          end: d.date,
          dates: new Set(curDates),
        };
      }
    } else {
      curLen = 0;
      curStart = null;
      curDates = [];
    }
  }

  let current = { length: 0, start: null, end: null };
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].count === 0) idx -= 1;
  while (idx >= 0 && days[idx].count > 0) {
    if (current.end === null) current.end = days[idx].date;
    current.start = days[idx].date;
    current.length += 1;
    idx -= 1;
  }

  return { longest, current, days };
}

export async function renderStreakCard({ calendar, isSample, mode, theme }) {
  const width = 1280;
  const height = 292;
  const t = createTextTracker();
  const weeks = calendar.weeks;
  const { longest, current } = computeStreaks(weeks);

  const header = renderSectionHeader({
    title: "STREAK",
    subtitle: "year contribution graph",
    rightText: isSample ? "" : `${calendar.totalContributions} contributions`,
    theme,
    textTracker: t,
  });

  const sampleBadge = isSample ? renderSampleBadge({ x: 1244, y: 22, theme, textTracker: t }) : "";

  const graphX = 36;
  const graphY = 92;
  const sq = 13;
  const gap = 3.5;
  const pitch = sq + gap;

  const maxCount = Math.max(4, ...weeks.flat().map((d) => d.count));
  const levelFor = (cnt) => {
    if (cnt <= 0) return 0;
    if (maxCount <= 8) return Math.min(4, Math.ceil((cnt / maxCount) * 4));
    if (cnt <= 2) return 1;
    if (cnt <= 5) return 2;
    if (cnt <= 10) return 3;
    return 4;
  };

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthLabels = [];
  let lastMonth = -1;
  weeks.forEach((week, col) => {
    const first = week[0];
    if (!first?.date) return;
    const m = new Date(`${first.date}T00:00:00Z`).getUTCMonth();
    if (m !== lastMonth && col < weeks.length - 2) {
      lastMonth = m;
      const label = months[m];
      t.regular(label);
      monthLabels.push(
        `<text class="fade-hold" x="${(graphX + col * pitch).toFixed(1)}" y="80" font-size="11" font-weight="400" fill="${theme.secondary}" style="animation-delay:${(0.1 + col * 0.015).toFixed(2)}s">${label}</text>`
      );
    }
  });

  const longestOrder = new Map();
  let orderIdx = 0;
  for (const w of weeks) {
    for (const d of w) {
      if (longest.dates.has(d.date)) {
        longestOrder.set(d.date, orderIdx++);
      }
    }
  }

  const streakColor = theme.warm;
  const streakStroke = mode === "dark" ? "#FEF3C7" : "#92400E";
  const dayRects = [];
  const streakOverlays = [];

  weeks.forEach((week, col) => {
    week.forEach((day, row) => {
      const x = (graphX + col * pitch).toFixed(1);
      const y = (graphY + row * pitch).toFixed(1);
      const lvl = levelFor(day.count);
      const delay = (0.1 + col * 0.022 + row * 0.012).toFixed(3);
      dayRects.push(
        `<rect class="sq" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${theme.squares[lvl]}" style="animation-delay:${delay}s"/>`
      );

      if (longestOrder.has(day.date)) {
        const sIdx = longestOrder.get(day.date);
        const sDelay = (1.55 + sIdx * 0.045).toFixed(3);
        streakOverlays.push(
          `<rect class="streak-hi" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="3" fill="${streakColor}" stroke="${streakStroke}" stroke-width="1.2" style="animation-delay:${sDelay}s"/>`
        );
      }
    });
  });

  t.regular("Less");
  t.regular("More");
  t.regular("Longest streak");
  const legendY = 234;
  const legendSquares = theme.squares
    .map(
      (c, i) =>
        `<rect x="${74 + i * 16}" y="${legendY - 10}" width="12" height="12" rx="2.5" fill="${c}"/>`
    )
    .join("");
  const graphLegend = `<g class="fade-hold" style="animation-delay:0.5s">
    <text x="36" y="${legendY}" font-size="11" font-weight="400" fill="${theme.secondary}">Less</text>
    ${legendSquares}
    <text x="158" y="${legendY}" font-size="11" font-weight="400" fill="${theme.secondary}">More</text>
    <rect x="220" y="${legendY - 10}" width="12" height="12" rx="2.5" fill="${streakColor}" stroke="${streakStroke}" stroke-width="1.2"/>
    <text x="238" y="${legendY}" font-size="11" font-weight="400" fill="${theme.secondary}">Longest streak</text>
  </g>`;

  const statsX = 944;
  const firstDate = weeks[0]?.[0]?.date;
  const lastWeek = weeks[weeks.length - 1] || [];
  const lastDate = lastWeek[lastWeek.length - 1]?.date;

  const cardsData = [
    {
      title: "Total Contributions",
      value: `${calendar.totalContributions}`,
      sub: `${formatShortDate(firstDate)} – ${formatShortDate(lastDate)}`,
      shade: theme.squares[3],
    },
    {
      title: "Current Streak",
      value: `${current.length} days`,
      sub: current.length > 0 ? `${formatShortDate(current.start)} – ${formatShortDate(current.end)}` : "No active streak",
      shade: theme.accentSoft,
    },
    {
      title: "Longest Streak",
      value: `${longest.length} days`,
      sub: longest.length > 0 ? `${formatShortDate(longest.start)} – ${formatShortDate(longest.end)}` : "—",
      shade: theme.warm,
    },
  ];

  const metricBoxes = cardsData.map((item, idx) => {
    const y = 72 + idx * 66;
    const delay = (0.4 + idx * 0.2).toFixed(2);
    t.regular(item.title);
    t.bold(item.value);
    t.regular(item.sub);

    return `<g class="fade-hold" style="animation-delay:${delay}s">
      <rect x="${statsX}" y="${y}" width="300" height="56" rx="10" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
      <rect x="${statsX + 12}" y="${y + 16}" width="8" height="24" rx="2.5" fill="${item.shade}"/>
      <text x="${statsX + 30}" y="${y + 23}" font-size="11.5" font-weight="400" fill="${theme.secondary}">${escapeXml(item.title)}</text>
      <text x="${statsX + 30}" y="${y + 42}" font-size="13" font-weight="400" fill="${theme.secondary}">${escapeXml(item.sub)}</text>
      <text x="${statsX + 286}" y="${y + 34}" text-anchor="end" font-size="16" font-weight="700" fill="${theme.text}">${escapeXml(item.value)}</text>
    </g>`;
  });

  const extraCss = `
    .streak-hi {
      transform-box: fill-box;
      transform-origin: center;
      animation: streakGlow ${CYCLE_SECONDS}s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
    }
    @keyframes streakGlow {
      0%, 8% { opacity: 0; transform: scale(0.5); }
      14% { opacity: 1; transform: scale(1.15); }
      20%, 82% { opacity: 1; transform: scale(1); }
      90%, 100% { opacity: 0; transform: scale(0.5); }
    }
  `;

  return wrapSvg({
    width,
    height,
    theme,
    extraCss,
    body: `${header}${sampleBadge}${monthLabels.join("")}${dayRects.join("")}${streakOverlays.join("")}${graphLegend}${metricBoxes.join("")}`,
    textTracker: t,
    title: "Contribution Streak",
  });
}

export async function renderProjectsHeadingCard({ config, theme }) {
  const width = 1280;
  const height = 84;
  const t = createTextTracker();

  const squares = [0, 1, 2, 3].map((i) => {
    const shade = theme.squares[1 + i];
    const delay = (0.08 + i * 0.08).toFixed(2);
    return `<rect class="sq" x="${36 + i * 16}" y="35" width="12" height="12" rx="3" fill="${shade}" style="animation-delay:${delay}s"/>`;
  });

  const heading = "PROJECTS";
  const sub = "selected repositories · click any card to open";
  const count = `${config.projects.length} repos`;
  t.bold(heading);
  t.regular(sub);
  t.regular(count);

  const body = `
    ${squares.join("")}
    <text class="fade-hold" x="114" y="46" font-size="15" font-weight="700" fill="${theme.text}" letter-spacing="1" style="animation-delay:0.15s">${heading}</text>
    <text class="fade-hold" x="214" y="46" font-size="12.5" font-weight="400" fill="${theme.secondary}" style="animation-delay:0.25s">${escapeXml(sub)}</text>
    <text class="fade-hold" x="1244" y="46" text-anchor="end" font-size="12.5" font-weight="400" fill="${theme.secondary}" style="animation-delay:0.3s">${escapeXml(count)}</text>
  `;

  return wrapSvg({
    width,
    height,
    theme,
    body,
    textTracker: t,
    title: "Projects",
  });
}

export async function renderProjectCard({ project, index, theme }) {
  const width = 630;
  const height = 210;
  const t = createTextTracker();

  const descLines = wrapText(project.description, 56).slice(0, 2);
  t.bold(project.name);
  t.regular("↗");
  for (const line of descLines) t.regular(line);
  t.regular(project.language);
  for (const tag of project.tags) t.regular(tag);

  const delayBase = 0.12 + index * 0.1;
  const langColor = REPO_LANG_COLORS[project.language] || theme.accent;

  const deco = [];
  for (let i = 0; i < 4; i++) {
    deco.push(
      `<rect class="sq" x="${28 + i * 14}" y="28" width="10" height="10" rx="2.5" fill="${theme.squares[1 + ((index + i) % 4)]}" style="animation-delay:${(delayBase + i * 0.06).toFixed(2)}s"/>`
    );
  }

  const descSvg = descLines
    .map(
      (line, idx) =>
        `<text x="28" y="${102 + idx * 23}" font-size="14" font-weight="400" fill="${theme.secondary}">${escapeXml(line)}</text>`
    )
    .join("");

  let tagCursor = 598;
  const tagSvgs = [];
  for (let i = project.tags.length - 1; i >= 0; i--) {
    const label = project.tags[i];
    const pillW = Math.max(54, label.length * 8.2 + 20);
    const px = tagCursor - pillW;
    tagSvgs.unshift(`<g class="sq" style="animation-delay:${(delayBase + 0.25 + i * 0.08).toFixed(2)}s">
      <rect x="${px}" y="156" width="${pillW}" height="26" rx="6" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
      <text x="${px + pillW / 2}" y="173" text-anchor="middle" font-size="11.5" font-weight="400" fill="${theme.text}">${escapeXml(label)}</text>
    </g>`);
    tagCursor = px - 8;
  }

  const body = `
    ${deco.join("")}
    <g class="fade-hold" style="animation-delay:${delayBase.toFixed(2)}s">
      <text x="28" y="68" font-size="20" font-weight="700" fill="${theme.text}">${escapeXml(project.name)}</text>
      <text x="598" y="66" text-anchor="end" font-size="18" font-weight="400" fill="${theme.accent}">↗</text>
      ${descSvg}
    </g>
    <g class="fade-hold" style="animation-delay:${(delayBase + 0.2).toFixed(2)}s">
      <rect x="28" y="163" width="12" height="12" rx="3" fill="${langColor}"/>
      <text x="48" y="173.5" font-size="13" font-weight="400" fill="${theme.text}">${escapeXml(project.language)}</text>
    </g>
    ${tagSvgs.join("")}
  `;

  return wrapSvg({
    width,
    height,
    theme,
    body,
    textTracker: t,
    title: `${project.name} - ${project.description}`,
  });
}

export async function renderLinkCard({ link, index, theme }) {
  const width = 244;
  const height = 90;
  const t = createTextTracker();

  t.bold(link.name);
  t.regular(link.handle);

  const delay = (0.1 + index * 0.1).toFixed(2);
  const iconColor = link.color || theme.accent;
  const iconSvg = renderIcon(link.icon, {
    x: 24,
    y: 31,
    size: 26,
    color: iconColor,
  });

  const body = `
    <g class="sq" style="animation-delay:${delay}s">
      <rect x="14" y="21" width="46" height="46" rx="11" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
      ${iconSvg}
    </g>
    <g class="fade-hold" style="animation-delay:${(0.16 + index * 0.1).toFixed(2)}s">
      <text x="72" y="42" font-size="14.5" font-weight="700" fill="${theme.text}">${escapeXml(link.name)}</text>
      <text x="72" y="62" font-size="11" font-weight="400" fill="${theme.secondary}">${escapeXml(link.handle)}</text>
      <rect x="218" y="16" width="9" height="9" rx="2.5" fill="${theme.squares[2]}"/>
    </g>
  `;

  return wrapSvg({
    width,
    height,
    theme,
    body,
    textTracker: t,
    title: `${link.name} - ${link.handle}`,
  });
}

export async function renderFooterCard({ config, theme }) {
  const width = 1280;
  const height = 114;
  const t = createTextTracker();

  const cmd = "$ git push origin main";
  const doneMsg = "Everything up-to-date";
  const quote = config.quote ? `"${config.quote}"` : "";
  t.bold(cmd);
  t.bold(doneMsg);
  if (quote) t.regular(quote);

  const barCount = 32;
  const barX = 36;
  const barY = 58;
  const sq = 20;
  const gap = 6;

  const progressSquares = [];
  for (let i = 0; i < barCount; i++) {
    const x = barX + i * (sq + gap);
    const delay = (0.35 + i * 0.045).toFixed(3);
    const shadeIdx = Math.min(4, 1 + Math.floor((i / (barCount - 1)) * 3.9));
    progressSquares.push(
      `<rect x="${x}" y="${barY}" width="${sq}" height="${sq}" rx="4" fill="${theme.squares[0]}" opacity="0.55"/>` +
        `<rect class="sq" x="${x}" y="${barY}" width="${sq}" height="${sq}" rx="4" fill="${theme.squares[shadeIdx]}" style="animation-delay:${delay}s"/>`
    );
  }

  const doneDelay = (0.35 + barCount * 0.045 + 0.15).toFixed(2);
  const quoteEl = quote
    ? `<text class="fade-hold" x="1244" y="38" text-anchor="end" font-size="12" font-weight="400" fill="${theme.secondary}" style="animation-delay:0.4s">${escapeXml(quote)}</text>`
    : "";

  const body = `
    <text class="fade-hold" x="36" y="40" font-size="15" font-weight="700" fill="${theme.text}" style="animation-delay:0.1s">${escapeXml(cmd)}</text>
    ${quoteEl}
    ${progressSquares.join("")}
    <g class="fade-hold" style="animation-delay:${doneDelay}s">
      <rect x="896" y="${barY + 2}" width="16" height="16" rx="4" fill="${theme.accent}"/>
      <text x="922" y="${barY + 15.5}" font-size="15" font-weight="700" fill="${theme.text}">${escapeXml(doneMsg)}</text>
    </g>
  `;

  return wrapSvg({
    width,
    height,
    theme,
    body,
    textTracker: t,
    title: "git push origin main - Everything up-to-date",
  });
}
