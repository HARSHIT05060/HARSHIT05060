import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import subsetFont from "subset-font";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FONTS_DIR = path.resolve(__dirname, "..", "fonts");

let regularBuf = null;
let boldBuf = null;

async function loadFonts() {
  if (!regularBuf) {
    regularBuf = await fs.readFile(path.join(FONTS_DIR, "JetBrainsMono-Regular.ttf"));
  }
  if (!boldBuf) {
    boldBuf = await fs.readFile(path.join(FONTS_DIR, "JetBrainsMono-Bold.ttf"));
  }
}

/**
 * Subset JetBrains Mono Regular and Bold strictly to the unique characters
 * rendered in a single SVG card and return embedded @font-face CSS.
 */
export async function buildEmbeddedFontCss({ regularText = "", boldText = "" }) {
  await loadFonts();

  const rules = [];
  const uniqueRegular = Array.from(new Set(regularText)).join("");
  const uniqueBold = Array.from(new Set(boldText)).join("");

  if (uniqueRegular.length > 0) {
    const woff2 = await subsetFont(regularBuf, uniqueRegular, { targetFormat: "woff2" });
    rules.push(`@font-face {
  font-family: "JetBrains Mono";
  font-style: normal;
  font-weight: 400;
  src: url("data:font/woff2;base64,${woff2.toString("base64")}") format("woff2");
}`);
  }

  if (uniqueBold.length > 0) {
    const woff2 = await subsetFont(boldBuf, uniqueBold, { targetFormat: "woff2" });
    rules.push(`@font-face {
  font-family: "JetBrains Mono";
  font-style: normal;
  font-weight: 700;
  src: url("data:font/woff2;base64,${woff2.toString("base64")}") format("woff2");
}`);
  }

  return rules.join("\n");
}
