/* CLI：生成一个世界并写到 assets/worldgen/<seed>/。
   用法：
     node worldgen/cli.js --seed 1926-coastal-837291
     node worldgen/cli.js --region mining --count 3
     node worldgen/cli.js --seed 1926-manor-404040 --out D:/tmp/wg */
const fs = require('fs'), path = require('path');
const Seed = require('./seed.js');
const World = require('./world-generator.js');

const args = process.argv.slice(2);
const get = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const seed = get('seed', '');
const region = get('region', '');
const count = +(get('count', 1));
const outRoot = get('out', path.join(__dirname, '..', 'assets', 'worldgen'));

function safeName(s) { return String(s).replace(/[^a-zA-Z0-9._-]/g, '_'); }

function run(seedText) {
  const t0 = Date.now();
  const world = World.generate(seedText);
  const dir = path.join(outRoot, safeName(world.raw));
  fs.mkdirSync(dir, { recursive: true });
  const index = [];
  for (const m of world.maps) {
    if (!m.svg) continue;
    const file = safeName(m.id) + '.svg';
    fs.writeFileSync(path.join(dir, file), m.svg);
    index.push({
      id: m.id, name: m.name, layer: m.layer, file,
      grid: m.grid, gridW: m.gridW, gridH: m.gridH,
      rooms: m.rooms, walkable: m.walkable, objects: m.objects, portals: m.portals, entry: m.entry,
    });
  }
  const meta = {
    id: 'wg-' + safeName(world.raw),
    seed: world.raw, era: world.era, region: world.region, season: world.season,
    economy: world.economy, population: world.population, name: world.name,
    buildings: world.settlement.buildings.map(b => ({ id: b.id, name: b.name, kind: b.kind, interiorId: b.interiorId, x: b.x, y: b.y, w: b.w, h: b.h })),
    maps: index,
    validation: world.validation,
    ms: Date.now() - t0,
  };
  fs.writeFileSync(path.join(dir, 'world.json'), JSON.stringify(meta, null, 2));
  const v = world.validation;
  console.log(`${world.raw.padEnd(22)} ${world.name.padEnd(8)} maps=${index.length} `
    + (v.ok ? 'OK' : 'FAIL ' + v.errors.slice(0, 3).join(' | '))
    + (v.warnings.length ? ` warn=${v.warnings.length}` : '') + ` ${meta.ms}ms`);
  return { world, meta, dir };
}

const seeds = [];
if (seed) seeds.push(seed);
for (let i = 0; i < count; i++) seeds.push(Seed.randomSeed(region || undefined));
const results = seeds.map(run);

fs.writeFileSync(path.join(outRoot, 'index.json'), JSON.stringify(
  results.map(r => ({ id: r.meta.id, seed: r.meta.seed, name: r.meta.name, region: r.meta.region, maps: r.meta.maps.length, ok: r.meta.validation.ok })),
  null, 2));
