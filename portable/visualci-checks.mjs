// Sample the rendered pixels, independently of mesh statistics.
export function checkPixels(rgba) {
  let lit = 0;
  const tones = new Set();
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i+3] < 32) continue;
    const peak = Math.max(rgba[i], rgba[i+1], rgba[i+2]);
    if (peak > 24) lit++;
    tones.add(peak);
  }
  if (lit < rgba.length / 400 || tones.size < 12) throw Error(`blank, black or flat canvas: ${lit} lit, ${tones.size} tones`);
}

// Both #27e6ff and #ff8548 have a peak channel of 255. Count both directions
// on the transparent overlay instead of measuring brightness variation there.
export function checkFlow(rgba) {
  let intake = 0, exhaust = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i+3] < 32) continue;
    if (rgba[i+2] - rgba[i] > 100 && rgba[i+1] > 150) intake++;
    if (rgba[i] - rgba[i+2] > 100 && rgba[i+1] > 70) exhaust++;
  }
  if (Math.min(intake,exhaust) < 32) throw Error(`Missing airflow: ${intake} intake, ${exhaust} exhaust pixels`);
}

export function checkRepeat(name, first, repeat) {
  if (!repeat || !first.equals(repeat)) throw Error(`${name}: non-identical PNG on fresh run`);
}

export function checkScene(layerCount, samples, airflow = false) {
  if (layerCount !== 2) throw Error('Expected separate WebGL and overlay layers');
  if (!samples.length) throw Error('Scene sample missing');
  samples.forEach((pixels,i) => airflow && i===1 ? checkFlow(pixels) : checkPixels(pixels));
  if (airflow && samples.length !== 2) throw Error('Missing airflow overlay');
  if (new Set(samples.map(p => Buffer.from(p).toString('base64'))).size !== samples.length)
    throw Error('Unexpected duplicate canvas');
}
