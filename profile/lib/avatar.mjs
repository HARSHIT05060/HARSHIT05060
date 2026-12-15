import sharp from "sharp";

function colorDist(r1, g1, b1, r2, g2, b2) {
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

/**
 * Load the avatar photo, locate the head & shoulders cleanly, crop to a
 * balanced square studio portrait, and return a base64 JPEG data URI.
 */
export async function buildAvatarPortrait(imagePath, outputPx = 440) {
  const img = sharp(imagePath).rotate();
  const meta = await img.metadata();
  const width = meta.width;
  const height = meta.height;

  const probeW = 160;
  const probeH = Math.max(160, Math.round((height / width) * probeW));
  const { data: probe } = await img
    .clone()
    .resize(probeW, probeH)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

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

  const cropSize = Math.min(
    width,
    height,
    Math.max(Math.round(headWidthPx * 1.55), Math.round(height * 0.58))
  );
  const padTop = Math.round(cropSize * 0.08);
  const cropTop = Math.max(0, Math.min(height - cropSize, Math.round(hairTopPx - padTop)));
  const cropLeft = Math.max(0, Math.min(width - cropSize, Math.round(headCenterPx - cropSize / 2)));

  const jpegBuffer = await img
    .clone()
    .extract({ left: cropLeft, top: cropTop, width: cropSize, height: cropSize })
    .resize(outputPx, outputPx, { kernel: "lanczos3" })
    .sharpen({ sigma: 0.5 })
    .jpeg({ quality: 92, mozjpeg: true })
    .toBuffer();

  return {
    size: outputPx,
    dataUri: `data:image/jpeg;base64,${jpegBuffer.toString("base64")}`,
  };
}
