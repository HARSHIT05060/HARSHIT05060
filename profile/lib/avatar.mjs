import sharp from "sharp";

const LIGHT_SHADES = [
  "#F1E2DD", // 0: empty / background
  "#F9DCD6", // 1: lightest highlight
  "#F5B8B0", // 2
  "#EE887F", // 3
  "#E6504B", // 4
  "#D9141A", // 5
  "#9A0B10", // 6
  "#4A0508", // 7: darkest shadow / hair
];

const DARK_SHADES = [
  "#24100F", // 0: empty / background
  "#3B090C", // 1: darkest shadow / hair
  "#5A0D12", // 2
  "#841016", // 3
  "#B51319", // 4
  "#E1141A", // 5
  "#FF5A5E", // 6
  "#FF9295", // 7: brightest highlight
];

function colorDist(r1, g1, b1, r2, g2, b2) {
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

function luma(r, g, b) {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/**
 * Load an avatar image, tightly crop around the head (hair to chin/collar),
 * downsample to 40x40, mask out plain background via border flood-fill,
 * and return a 40x40 matrix of shade levels (0 = bg, 1..7 = face shades).
 */
export async function buildAvatarGrid(imagePath, gridSize = 40) {
  const img = sharp(imagePath).rotate();
  const meta = await img.metadata();
  const width = meta.width;
  const height = meta.height;

  // Sample original image at modest resolution to locate hair/head bounding box
  const probeW = 160;
  const probeH = Math.max(160, Math.round((height / width) * probeW));
  const { data: probe } = await img
    .clone()
    .resize(probeW, probeH)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Estimate background RGB from top corners
  let bgR = 0, bgG = 0, bgB = 0, bgCount = 0;
  for (let y = 0; y < 10; y++) {
    for (let x = 0; x < 10; x++) {
      for (const sx of [x, probeW - 1 - x]) {
        const idx = (y * probeW + sx) * 3;
        bgR += probe[idx];
        bgG += probe[idx + 1];
        bgB += probe[idx + 2];
        bgCount++;
      }
    }
  }
  bgR /= bgCount;
  bgG /= bgCount;
  bgB /= bgCount;

  // Find top of head and horizontal bounds in upper 55% of image
  let topY = probeH;
  let minX = probeW;
  let maxX = 0;
  const scanMaxY = Math.round(probeH * 0.55);

  for (let y = 0; y < scanMaxY; y++) {
    for (let x = 0; x < probeW; x++) {
      const idx = (y * probeW + x) * 3;
      const dist = colorDist(probe[idx], probe[idx + 1], probe[idx + 2], bgR, bgG, bgB);
      if (dist > 28) {
        if (y < topY) topY = y;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }

  // Fallback if background detection finds nothing
  if (topY >= probeH || maxX <= minX) {
    topY = Math.round(probeH * 0.06);
    minX = Math.round(probeW * 0.25);
    maxX = Math.round(probeW * 0.75);
  }

  const scaleX = width / probeW;
  const scaleY = height / probeH;
  const headWidthPx = (maxX - minX) * scaleX;
  const headCenterPx = ((minX + maxX) / 2) * scaleX;
  const hairTopPx = topY * scaleY;

  // Tight square crop from slightly above hair to chin/collar
  const cropSize = Math.min(
    width,
    height,
    Math.max(Math.round(headWidthPx * 1.38), Math.round(height * 0.52))
  );
  const padTop = Math.round(cropSize * 0.05);
  const cropTop = Math.max(0, Math.min(height - cropSize, Math.round(hairTopPx - padTop)));
  const cropLeft = Math.max(0, Math.min(width - cropSize, Math.round(headCenterPx - cropSize / 2)));

  const { data: pixels } = await img
    .clone()
    .extract({ left: cropLeft, top: cropTop, width: cropSize, height: cropSize })
    .resize(gridSize, gridSize, { kernel: "lanczos3" })
    .sharpen({ sigma: 0.7 })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Re-estimate background RGB from top corners of cropped 40x40
  let cBgR = 0, cBgG = 0, cBgB = 0, cCnt = 0;
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 3; x++) {
      for (const sx of [x, gridSize - 1 - x]) {
        const idx = (y * gridSize + sx) * 3;
        cBgR += pixels[idx];
        cBgG += pixels[idx + 1];
        cBgB += pixels[idx + 2];
        cCnt++;
      }
    }
  }
  cBgR /= cCnt;
  cBgG /= cCnt;
  cBgB /= cCnt;

  // Flood-fill outer plain background from borders
  const isBg = Array.from({ length: gridSize }, () => Array(gridSize).fill(false));
  const queue = [];

  const maybePush = (r, c) => {
    if (r < 0 || r >= gridSize || c < 0 || c >= gridSize || isBg[r][c]) return;
    const idx = (r * gridSize + c) * 3;
    const pr = pixels[idx];
    const pg = pixels[idx + 1];
    const pb = pixels[idx + 2];
    const lum = luma(pr, pg, pb);
    const sat = Math.max(pr, pg, pb) - Math.min(pr, pg, pb);
    const dist = colorDist(pr, pg, pb, cBgR, cBgG, cBgB);
    if ((dist < 42 && lum > 155) || (sat <= 24 && lum >= 152)) {
      isBg[r][c] = true;
      queue.push([r, c]);
    }
  };

  for (let i = 0; i < gridSize; i++) {
    maybePush(0, i);
    maybePush(i, 0);
    maybePush(i, gridSize - 1);
  }

  let head = 0;
  while (head < queue.length) {
    const [r, c] = queue[head++];
    maybePush(r - 1, c);
    maybePush(r + 1, c);
    maybePush(r, c - 1);
    maybePush(r, c + 1);
  }

  // Collect foreground luminances for percentile contrast stretch
  const fgLumas = [];
  const rawLuma = Array.from({ length: gridSize }, () => Array(gridSize).fill(0));
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      const idx = (r * gridSize + c) * 3;
      const y = luma(pixels[idx], pixels[idx + 1], pixels[idx + 2]);
      rawLuma[r][c] = y;
      if (!isBg[r][c]) fgLumas.push(y);
    }
  }

  fgLumas.sort((a, b) => a - b);
  const lowY = fgLumas[Math.floor(fgLumas.length * 0.04)] ?? 20;
  const highY = fgLumas[Math.floor(fgLumas.length * 0.96)] ?? 240;
  const span = Math.max(20, highY - lowY);

  // Produce both light (dark ink = 7) and dark (bright ink = 7) 7-shade grids
  const lightGrid = Array.from({ length: gridSize }, () => Array(gridSize).fill(0));
  const darkGrid = Array.from({ length: gridSize }, () => Array(gridSize).fill(0));

  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      if (isBg[r][c]) continue;
      const norm = Math.max(0, Math.min(1, (rawLuma[r][c] - lowY) / span));
      // Light mode: darker pixel -> higher shade index (7 = darkest)
      const lightLevel = 1 + Math.min(6, Math.floor((1 - norm) * 6.99));
      // Dark mode: brighter pixel -> higher shade index (7 = brightest)
      const darkLevel = 1 + Math.min(6, Math.floor(norm * 6.99));
      lightGrid[r][c] = lightLevel;
      darkGrid[r][c] = darkLevel;
    }
  }

  return {
    gridSize,
    lightGrid,
    darkGrid,
    lightShades: LIGHT_SHADES,
    darkShades: DARK_SHADES,
  };
}
