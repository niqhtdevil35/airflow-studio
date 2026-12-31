// Runs in the page too. Sample the rendered pixels, independently of mesh statistics.
export function checkPixels(rgba) {
  let lit = 0;
  const tones = new Set();
  for (let i = 0; i < rgba.length; i += 4) {
    if (rgba[i+3] < 32) continue;
    const peak = Math.max(rgba[i], rgba[i+1], rgba[i+2]);
    if (peak > 24) lit++;
    tones.add(peak);
  }
  if (lit < rgba.length / 400 || tones.size < 12) throw Error('blank, black or flat canvas');
}

export function checkRepeat(name, first, repeat) {
  if (!repeat || !first.equals(repeat)) throw Error(`${name}: non-identical PNG on fresh run`);
}

export function checkScene(layerCount, samples) {
  if (layerCount !== 2) throw Error('Expected separate WebGL and overlay layers');
  if (!samples.length) throw Error('Scene sample missing');
  samples.forEach(checkPixels);
  if (new Set(samples.map(p => Buffer.from(p).toString('base64'))).size !== samples.length)
    throw Error('Unexpected duplicate canvas');
}
