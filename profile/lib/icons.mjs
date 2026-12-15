import * as simpleIcons from "simple-icons";

const CUSTOM_ICONS = {
  customJava: {
    type: "stroke",
    paths: [
      "M5 11h11v4a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5v-4z",
      "M16 12h2.2a2.3 2.3 0 0 1 0 4.6H16",
      "M4 21h14",
      "M8.5 7.5c0-1.3 1.4-1.7 1.4-3",
      "M12 7.5c0-1.3 1.4-1.7 1.4-3",
    ],
  },
  customLinkedin: {
    type: "fill",
    path: "M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z",
  },
  customResume: {
    type: "stroke",
    paths: [
      "M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z",
      "M14 2v5h5",
      "M9 13h6",
      "M9 17h4",
      "M9 9h2",
    ],
  },
  fallbackCode: {
    type: "stroke",
    paths: ["M8 7l-5 5 5 5", "M16 7l5 5-5 5", "M13.5 5l-3 14"],
  },
};

/**
 * Render an icon into an SVG <g> centered inside a box at (x, y) of width/height `size`.
 */
export function renderIcon(iconKey, { x, y, size, color }) {
  const scale = size / 24;
  const si = simpleIcons[iconKey];
  if (si?.path) {
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})"><path d="${si.path}" fill="${color}"/></g>`;
  }

  const custom = CUSTOM_ICONS[iconKey] || CUSTOM_ICONS.fallbackCode;
  if (custom.type === "fill") {
    return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})"><path d="${custom.path}" fill="${color}"/></g>`;
  }

  const strokePaths = custom.paths
    .map(
      (d) =>
        `<path d="${d}" fill="none" stroke="${color}" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"/>`
    )
    .join("");
  return `<g transform="translate(${x}, ${y}) scale(${scale.toFixed(4)})">${strokePaths}</g>`;
}
