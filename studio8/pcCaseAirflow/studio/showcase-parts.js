// Separate IDs preserve old profiles, including their historical geometry.
// Only `published` fields come from specifications. See docs/hardware/catalog.md.
function card(name, chip, type, source, specs, extra = {}) {
  const watts = specs.tdp_watts ?? extra.tdp_watts;
  return {
    name, chip, type, source, origin: 'Üretici', grade: 'C', dimensionUnit: 'mm',
    ...specs, published: Object.keys(specs),
    // Same illustrative cooling and game-load assumptions as hardware.js makeGpu.
    game_watts: Math.round(watts * 0.82), r_th: Math.max(0.05, 26 / (watts + 65)),
    flow: 0.022 + Math.min(500, watts) * 0.00006,
    calculated: ['game_watts', 'r_th', 'flow'],
    plug: 'top_assumed', rgb: false, reverse: false, ...extra,
  };
}

export function installShowcase(db) {
  const ryzen = 'https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/';
  for (const [id, name, socket, watts, tj_max, source] of [
    ['ryzen_5_9600x', 'AMD Ryzen 5 9600X', 'AM5', 65, 95, ryzen + 'amd-ryzen-5-9600x.html'],
    ['ryzen_9_9950x', 'AMD Ryzen 9 9950X', 'AM5', 170, 95, ryzen + 'amd-ryzen-9-9950x.html'],
    ['intel_ultra_9_285k', 'Intel Core Ultra 9 285K', 'LGA1851', 250, 105,
      'https://www.intel.com/content/www/us/en/products/sku/241060/intel-core-ultra-9-processor-285k-36m-cache-up-to-5-70-ghz/specifications.html'],
  ]) {
    // Thermal scenarios use AMD default TDP or Intel Maximum Turbo Power.
    db.cpu[id] = { name, socket, tdp_watts: watts, tj_max, source, game_watts: Math.round(0.7 * watts),
      published: ['socket', 'tdp_watts', 'tj_max'], calculated: ['game_watts'] };
  }
  db.gpu.showcase_5090_fe = card(
    'NVIDIA GeForce RTX 5090 Founders Edition · 32 GB', 'GeForce RTX 5090', 'pass',
    'https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5090/',
    { length: 304, breadth: 137, thick: 40, tdp_watts: 575, recommended: 1000, connector: '1× PCIe Gen 5 600 W' },
    { drawing: 'https://www.nvidia.com/en-us/geforce/news/small-form-factor-sff-ready/' },
  );
  db.gpu.showcase_5080_fe = card(
    'NVIDIA GeForce RTX 5080 Founders Edition · 16 GB', 'GeForce RTX 5080', 'pass',
    'https://www.nvidia.com/en-us/geforce/graphics-cards/50-series/rtx-5080/',
    { length: 304, breadth: 137, thick: 40, tdp_watts: 360, recommended: 850, connector: '1× PCIe Gen 5 ≥450 W' },
    { drawing: 'https://www.nvidia.com/en-us/geforce/news/small-form-factor-sff-ready/' },
  );
  // AIB power inputs below are chip-family scenarios, not ASUS board measurements.
  db.gpu.showcase_astral_oc = card(
    'ASUS ROG Astral GeForce RTX 5090 OC · ROG-ASTRAL-RTX5090-O32G-GAMING', 'GeForce RTX 5090', 'triple',
    'https://rog.asus.com/us/graphics-cards/graphics-cards/rog-astral/rog-astral-rtx5090-o32g-gaming/spec/',
    { length: 357.6, breadth: 149.3, thick: 76, recommended: 1000, connector: '1× 16-pin' },
    { tdp_watts: 575, rgb: true, reverse: true },
  );
  db.gpu.showcase_dual_4060 = card(
    'ASUS Dual GeForce RTX 4060 OC · DUAL-RTX4060-O8G', 'GeForce RTX 4060', 'dual',
    'https://www.asus.com/motherboards-components/graphics-cards/dual/dual-rtx4060-o8g/techspec/',
    { length: 227.2, breadth: 123.24, thick: 49.6, recommended: 550, connector: '1× 8-pin' },
    { tdp_watts: 115 },
  );
  db.gpu.showcase_pulse_9070xt = card(
    'SAPPHIRE PULSE Radeon RX 9070 XT · 11348-03-20G', 'Radeon RX 9070 XT', 'triple',
    'https://www.sapphiretech.com/en/consumer/pulse-radeon-rx-9070-xt-16g-gddr6',
    { length: 320, breadth: 120.25, thick: 61.6, tdp_watts: 304, recommended: 750, connector: '2× 8-pin' },
  );
  db.gpu.showcase_pro_6000 = card(
    'NVIDIA RTX PRO 6000 Blackwell Workstation Edition · 96 GB', 'RTX PRO 6000 Blackwell', 'pass',
    'https://www.elsa-jp.co.jp/wp-content/uploads/2025/03/Datasheet_NVIDIA_RTX_PRO_6000_Blackwell_Workstation_Edition.pdf',
    { length: 304.8, breadth: 137.2, slots: 2, tdp_watts: 600, recommended: 1200, connector: '1× CEM5 16-pin' },
    // Two nominal slot pitches: reserved envelope, physical thickness unknown.
    { thick: 2 * 20.32, calculated: ['game_watts', 'r_th', 'flow', 'thick'] },
  );
  for (const watts of [750, 850, 1200]) db.psu[`showcase_gx${watts}`] = {
    name: `Seasonic VERTEX GX-${watts} ATX 3.1 · ${watts} W`, form: 'ATX', watts, length: 160, eff: 'gold',
    source: 'https://seasonic.com/vertex-gx/', origin: 'Üretici', grade: 'C',
    published: ['form', 'watts', 'length', 'eff'],
  };
  db.ram.showcase_beast32 = {
    name: 'Kingston FURY Beast KF556C40BBK2-32 · DDR5-5600 · 2×16 GB',
    ddr: 5, speed: 5600, count: 2, height: 34.9,
    source: 'https://www.kingston.com/datasheets/KF556C40BBK2-32.pdf', origin: 'Üretici', grade: 'C',
    published: ['ddr', 'speed', 'count', 'height'],
  };
}
