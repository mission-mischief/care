/**
 * cleanup.js — Normalize seniors.json
 * Fixes: generic names, hospital records, type correction, OOB coords, zip-based state correction
 *
 * Test mode:  node scripts/cleanup.js          → data/seniors.sample.json (50 records)
 * Full mode:  node scripts/cleanup.js --full   → data/seniors.json
 */

import { readFileSync, writeFileSync } from 'fs';

const FULL     = process.argv.includes('--full');
const INPUT    = 'data/seniors.json';
const OUTPUT   = FULL ? 'data/seniors.json' : 'data/seniors.sample.json';

// ── Constants ─────────────────────────────────────────────────────────────────

const GENERIC_NAMES = new Set([
  'assisted living', 'independent living', 'independent living center',
  'nursing home', 'senior center', 'retirement home', 'hospice',
  'memory care', 'skilled nursing facility', 'senior living',
  'adult care home', 'adult family home', 'group home', 'care home',
  'residential care', 'continuing care',
]);

const DROP_NAME_CONTAINS = ['hospital', 'medical center', 'urgent care', 'clinic', 'er ', 'emergency'];

const US_BBOX = { minLat: 17.0, maxLat: 72.0, minLng: -180.0, maxLng: -60.0 };

const TYPE_LABELS = {
  nursing_home:    'Nursing Home',
  assisted_living: 'Assisted Living',
  hospice:         'Hospice',
  retirement_home: 'Retirement Home',
  senior_center:   'Senior Center',
};

// ── Zip centroids ─────────────────────────────────────────────────────────────

function loadZips() {
  console.log('Loading zip centroids...');
  return parseZipCsv(readFileSync('data/uszips.csv', 'utf8'));
}

function parseZipCsv(csv) {
  const zips = [];
  for (const line of csv.split('\n').slice(1)) {
    if (!line.trim()) continue;
    const cols = line.split(',');
    const lat   = parseFloat(cols[1]?.replace(/"/g, ''));
    const lng   = parseFloat(cols[2]?.replace(/"/g, ''));
    const city  = cols[3]?.replace(/"/g, '').trim();
    const state = cols[4]?.replace(/"/g, '').trim();
    if (isFinite(lat) && isFinite(lng) && state) zips.push({ lat, lng, city, state });
  }
  console.log(`Loaded ${zips.length} zip centroids`);
  return zips;
}

// ── Haversine ─────────────────────────────────────────────────────────────────

function distKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function nearestZip(zips, lat, lng) {
  let best = null, bestDist = Infinity;
  for (const z of zips) {
    const d = distKm(lat, lng, z.lat, z.lng);
    if (d < bestDist) { bestDist = d; best = z; }
  }
  return best ? { ...best, dist: bestDist } : null;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function titleCase(str) {
  if (!str) return str;
  if (str !== str.toUpperCase()) return str.trim();
  return str.trim().toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
}

function extractCityState(address) {
  if (!address) return {};
  const match = address.match(/,\s*([^,]+),\s*([A-Z]{2})\s*\d{5}/);
  if (!match) return {};
  return { city: match[1].trim(), state: match[2] };
}

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  const zips   = loadZips();
  const raw    = JSON.parse(readFileSync(INPUT, 'utf8'));
  const sample = FULL ? raw : raw.slice(0, 50);

  let dropped = 0, changed = 0, stateFix = 0;
  const results = [];

  for (const loc of sample) {
    const nameLower = (loc.name || '').toLowerCase().trim();

    // 1. Drop no-name records
    if (!loc.name || !loc.name.trim()) {
      console.log(`  DROP [${loc.id}] — no name`);
      dropped++; continue;
    }

    // 2. Drop generic names
    if (GENERIC_NAMES.has(nameLower)) {
      console.log(`  DROP [${loc.id}] — generic name: "${loc.name}"`);
      dropped++; continue;
    }

    // 3. Drop non-care facilities (hospitals etc)
    if (DROP_NAME_CONTAINS.some(s => nameLower.includes(s))) {
      console.log(`  DROP [${loc.id}] — not a care facility: "${loc.name}"`);
      dropped++; continue;
    }

    // 4. Drop out-of-bounds coords
    if (loc.lat < US_BBOX.minLat || loc.lat > US_BBOX.maxLat ||
        loc.lng < US_BBOX.minLng || loc.lng > US_BBOX.maxLng) {
      console.log(`  DROP [${loc.id}] — out of US bounds: ${loc.lat}, ${loc.lng}`);
      dropped++; continue;
    }

    // 5. Drop non-US zip formats confirmed by geo distance
    if (loc.zip && !/^\d{5}$/.test(loc.zip.trim())) {
      const near = nearestZip(zips, loc.lat, loc.lng);
      if (!near || near.dist > 50) {
        console.log(`  DROP [${loc.id}] — non-US zip "${loc.zip}", nearest US zip ${near ? near.dist.toFixed(1) + 'km' : 'not found'}`);
        dropped++; continue;
      }
    }

    let record = { ...loc };
    const changes = [];

    // 6. Name-based type correction
    if (nameLower.includes('hospice') && record.type !== 'hospice') {
      changes.push(`type: ${record.type} → hospice`);
      record.type = 'hospice';
    }

    // 7. Name normalization
    const cleanName = titleCase(record.name.replace(/\s+/g, ' ').trim());
    if (cleanName !== record.name) { changes.push('name normalized'); record.name = cleanName; }

    // 8. City/state fallback from address string
    if ((!record.city || !record.state) && record.address) {
      const { city, state } = extractCityState(record.address);
      if (city  && !record.city)  { changes.push(`city from address: "${city}"`);   record.city  = city; }
      if (state && !record.state) { changes.push(`state from address: "${state}"`); record.state = state; }
    }

    // 9. Zip-based state correction + city/state fill
    const near = nearestZip(zips, record.lat, record.lng);
    if (near) {
      if (record.state && record.state !== near.state && near.dist < 50) {
        changes.push(`state: ${record.state} → ${near.state} (${near.dist.toFixed(1)}km)`);
        record.state = near.state;
        stateFix++;
      }
      if (!record.city  && near.city)  { changes.push(`city from zip: "${near.city}"`);   record.city  = near.city; }
      if (!record.state && near.state) { changes.push(`state from zip: "${near.state}"`); record.state = near.state; }
    }

    // 10. Name too short — replace with type + location
    if (record.name.length < 6) {
      const label = TYPE_LABELS[record.type] || 'Care Facility';
      const place = record.city || record.state || 'Unknown';
      record.name = `${label} in ${place}`;
      changes.push(`name too short, replaced: "${record.name}"`);
    }

    // 11. Flag incomplete
    if (!record.city && !record.address) record.incomplete = true;

    if (changes.length) {
      console.log(`  CHANGED [${record.id}]: ${changes.join(' | ')}`);
      changed++;
    }

    results.push(record);
  }

  writeFileSync(OUTPUT, JSON.stringify(results, null, 2));

  console.log(`\n--- ${FULL ? 'Full run' : 'Sample (50 records)'} ---`);
  console.log(`  Input:      ${sample.length} records`);
  console.log(`  Dropped:    ${dropped}`);
  console.log(`  Changed:    ${changed}`);
  console.log(`  State fixes:${stateFix}`);
  console.log(`  Output:     ${results.length} records → ${OUTPUT}`);
}

main().catch(err => { console.error(err); process.exit(1); });
