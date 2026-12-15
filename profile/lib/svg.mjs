import { buildEmbeddedFontCss } from "./font.mjs";

export const CYCLE_SECONDS = 12;

export function escapeXml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function shortHash(input) {
  let h1 = 0x811c9dc5;
  let h2 = 0xdeadbeef;
  const s = String(input);
  for (let i = 0; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 = Math.imul(h2 ^ ch, 0x85ebca6b);
  }
  const combined = ((h1 >>> 0).toString(16).padStart(8, "0") +
    (h2 >>> 0).toString(16).padStart(8, "0"));
  return combined.slice(0, 7);
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function wrapText(text, maxChars) {
  const words = String(text ?? "").trim().split(/\s+/);
  const lines = [];
  let current = "";
  for (const w of words) {
    if (!current) {
      current = w;
    } else if (current.length + 1 + w.length <= maxChars) {
      current += " " + w;
    } else {
      lines.push(current);
      current = w;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export function formatCompactNumber(n) {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 10000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(n);
}

export function renderSampleBadge({ x, y, theme, textTracker }) {
  const label = "Sample data";
  textTracker.regular(label);
  const w = 96;
  const h = 22;
  return `<g class="fade-hold" style="animation-delay:0.25s">
    <rect x="${x - w}" y="${y}" width="${w}" height="${h}" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
    <text x="${x - w / 2}" y="${y + 14.5}" text-anchor="middle" font-family="'JetBrains Mono', monospace" font-size="10.5" font-weight="400" fill="${theme.secondary}">${escapeXml(label)}</text>
  </g>`;
}

export function createTextTracker() {
  const reg = [];
  const bold = [];
  return {
    regular(str) {
      reg.push(String(str ?? ""));
    },
    bold(str) {
      bold.push(String(str ?? ""));
    },
    getRegularText() {
      return reg.join("");
    },
    getBoldText() {
      return bold.join("");
    },
  };
}

const BASE_ANIMATION_CSS = `
  text {
    font-family: 'JetBrains Mono', ui-monospace, 'Cascadia Code', Consolas, monospace;
  }
  .sq {
    transform-box: fill-box;
    transform-origin: center;
    animation: sqPop ${CYCLE_SECONDS}s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
  }
  .drop-sq {
    transform-box: fill-box;
    transform-origin: center;
    animation: sqDrop ${CYCLE_SECONDS}s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
  }
  .tile-flip {
    transform-box: fill-box;
    transform-origin: center;
    animation: tileFlip ${CYCLE_SECONDS}s cubic-bezier(0.22, 1, 0.36, 1) infinite both;
  }
  .fade-hold {
    animation: fadeHold ${CYCLE_SECONDS}s ease-out infinite both;
  }
  .line-draw {
    animation: lineDraw ${CYCLE_SECONDS}s ease-out infinite both;
  }
  @keyframes sqPop {
    0% { opacity: 0; transform: scale(0.35); }
    4% { opacity: 1; transform: scale(1); }
    82% { opacity: 1; transform: scale(1); }
    90% { opacity: 0; transform: scale(0.4); }
    100% { opacity: 0; transform: scale(0.35); }
  }
  @keyframes sqDrop {
    0% { opacity: 0; transform: translateY(-20px) scale(0.85); }
    5% { opacity: 1; transform: translateY(0) scale(1); }
    82% { opacity: 1; transform: translateY(0) scale(1); }
    90% { opacity: 0; transform: translateY(8px) scale(0.85); }
    100% { opacity: 0; transform: translateY(-20px) scale(0.85); }
  }
  @keyframes tileFlip {
    0% { opacity: 0; transform: scaleX(0); }
    5% { opacity: 1; transform: scaleX(1); }
    82% { opacity: 1; transform: scaleX(1); }
    90% { opacity: 0; transform: scaleX(0); }
    100% { opacity: 0; transform: scaleX(0); }
  }
  @keyframes fadeHold {
    0% { opacity: 0; }
    5% { opacity: 1; }
    82% { opacity: 1; }
    90% { opacity: 0; }
    100% { opacity: 0; }
  }
  @keyframes lineDraw {
    0% { stroke-dashoffset: var(--len, 200); opacity: 0.2; }
    12% { stroke-dashoffset: 0; opacity: 1; }
    82% { stroke-dashoffset: 0; opacity: 1; }
    90% { stroke-dashoffset: var(--len, 200); opacity: 0; }
    100% { stroke-dashoffset: var(--len, 200); opacity: 0; }
  }
  @media (prefers-reduced-motion: reduce) {
    .sq, .drop-sq, .tile-flip, .fade-hold, .line-draw, .name-sq, .rand-sq, .streak-hi, .role-static, .role-cycle, .cursor-sq {
      animation: none !important;
      transform: none !important;
    }
    .sq, .drop-sq, .tile-flip, .fade-hold, .line-draw, .name-sq, .streak-hi, .role-static {
      opacity: 1 !important;
      stroke-dashoffset: 0 !important;
    }
    .rand-sq, .role-cycle, .cursor-sq {
      opacity: 0 !important;
    }
  }
`;

export async function wrapSvg({
  width,
  height,
  theme,
  extraCss = "",
  body,
  textTracker,
  title = "",
}) {
  const fontCss = await buildEmbeddedFontCss({
    regularText: textTracker.getRegularText(),
    boldText: textTracker.getBoldText(),
  });

  const titleEl = title ? `<title>${escapeXml(title)}</title>` : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(title)}">
  ${titleEl}
  <style>
    ${fontCss}
    ${BASE_ANIMATION_CSS}
    ${extraCss}
  </style>
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="16" fill="${theme.card}" stroke="${theme.border}" stroke-width="1.5"/>
  ${body}
</svg>
`;
}
