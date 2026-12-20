/**
 * cleanup.js — Normalize seniors.json
 * Fixes: generic names, hospital records, type correction, OOB coords, zip-based state correction
 *
 * Test mode:  node scripts/cleanup.js          → data/seniors.sample.json (50 records)
 * Full mode:  node scripts/cleanup.js --full   → data/seniors.json
 */

import { readFileSync, writeFileSync } from 'fs';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);

const FULL   = process.argv.includes('--full');
const INPUT  = 'data/seniors.json';
const OUTPUT = FULL ? 'data/seniors.json' : 'data/seniors.sample.json';
const ZIPS   = 'C:/Users/uthin/Desktop/home-depot/data/uszips.csv';

// ── Constants ─────────────────────────────────────────────────────────────────

// Records with these exact names (case-insensitive) have no identity — drop them
const GENERIC_NAMES = new Set([
  'assisted living', 'independent living', 'independent living center',
  'nursing home', 'senior center', 'retirement home', 'hospice',
  'memory care', 'skilled nursing facility', 'senior living',
  'adult care home', 'adult family home', 'group home', 'care home',
  'residential care', 'continuing care',
]);

// Records whose name contains these substrings are not care facilities — drop them
const DROP_NAME_CONTAINS = ['hospital', 'medical center', 'urgent care', 'clinic', 'er ', 'emergency'];

// US bounding box — anything outside this is not in the US
const US_BBOX = { minLat: 17.0, maxLat: 72.0, minLng: -180.0, maxLng: -60.0 };

// Type label map for fallback display names
const TYPE_LABELS = {
  nursing_home:    'Nursing Home',
  assisted_living: 'Assisted Living',
  hospice:         'Hospice',
  retirement_home: 'Retirement Home',
  senior_center:   'Senior Center',
};

// ── Load zip centroids ────────────────────────────────────────────────────────

console.log('Loading zip centroids...');
const zipLines = readFileSync(ZIPS, 'utf8').split('\n').slice(1); // skip header
const zips = [];
for (const line of zipLines) {
  if (!line.trim()) continue;
  // CSV columns: zip, lat, lng, city, state_id, ...
  const cols = line.split(',');
  const lat = parseFloat(cols[1]?.replace(/"/g, ''));
  const lng = parseFloat(cols[2]?.replace(/"/g, ''));
  const state = cols[4]?.replace(/"/g, '').trim();
  const city = cols[3]?.replace(/"/g, '').trim();
  if (isFinite(lat) && isFinite(lng) && state) {
    zips.push({ lat, lng, state, city });
  }
}
console.log(`Loaded ${zips.length} zip centroids`);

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

// Find nearest zip centroid — returns { state, city, dist }
function nearestZip(lat, lng) {
  let best = null;
  let bestDist = Infinity;
  for (const z of zips) {
    const d = distKm(lat, lng, z.lat, z.lng);
    if (d < bestDist) { bestDist = d; best = z; }
  }
  return best ? { state: best.state, city: best.city, dist: bestDist } : null;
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

const raw    = JSON.parse(readFileSync(INPUT, 'utf8'));
const sample = FULL ? raw : raw.slice(0, 50);

let dropped  = 0;
let changed  = 0;
let stateFix = 0;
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

  // 4. Drop out-of-bounds coords (Canada, ocean, etc)
  if (
    loc.lat < US_BBOX.minLat || loc.lat > US_BBOX.maxLat ||
    loc.lng < US_BBOX.minLng || loc.lng > US_BBOX.maxLng
  ) {
    console.log(`  DROP [${loc.id}] — out of US bounds: ${loc.lat}, ${loc.lng}`);
    dropped++; continue;
  }

  // 4b. Drop non-US zip formats (e.g. Canadian postal codes) confirmed by geo distance
  if (loc.zip && !/^\d{5}$/.test(loc.zip.trim())) {
    const nearest = nearestZip(loc.lat, loc.lng);
    if (!nearest || nearest.dist > 50) {
      console.log(`  DROP [${loc.id}] — non-US zip "${loc.zip}", nearest US zip ${nearest ? nearest.dist.toFixed(1) + 'km' : 'not found'}`);
      dropped++; continue;
    }
  }

  let record = { ...loc };
  const changes = [];

  // 5. Name-based type correction
  if (nameLower.includes('hospice') && record.type !== 'hospice') {
    changes.push(`type: ${record.type} → hospice`);
    record.type = 'hospice';
  }

  // 6. Name normalization
  const cleanName = titleCase(record.name.replace(/\s+/g, ' ').trim());
  if (cleanName !== record.name) {
    changes.push(`name normalized`);
    record.name = cleanName;
  }

  // 7. City/state fallback from address string
  if ((!record.city || !record.state) && record.address) {
    const { city, state } = extractCityState(record.address);
    if (city && !record.city)  { changes.push(`city from address: "${city}"`);   record.city  = city; }
    if (state && !record.state){ changes.push(`state from address: "${state}"`); record.state = state; }
  }

  // 8. Zip-based state correction
  const nearest = nearestZip(record.lat, record.lng);
  if (nearest) {
    if (record.state && record.state !== nearest.state && nearest.dist < 50) {
      // Only correct if we're confident (nearest zip within 50km)
      changes.push(`state: ${record.state} → ${nearest.state} (zip-based, ${nearest.dist.toFixed(1)}km)`);
      record.state = nearest.state;
      stateFix++;
    }
    // Fill missing city from nearest zip if still null
    if (!record.city && nearest.city) {
      changes.push(`city from zip: "${nearest.city}"`);
      record.city = nearest.city;
    }
    // Fill missing state from nearest zip if still null
    if (!record.state && nearest.state) {
      changes.push(`state from zip: "${nearest.state}"`);
      record.state = nearest.state;
    }
  }

  // 9. Name fallback using type + city/state if name is still generic-ish
  // (catches things like "Assisted Living Center" that slipped through)
  if (record.name.length < 6) {
    const label = TYPE_LABELS[record.type] || 'Care Facility';
    const place = record.city || record.state || 'Unknown';
    record.name = `${label} in ${place}`;
    changes.push(`name too short, replaced with: "${record.name}"`);
  }

  // 10. Flag incomplete records (no city AND no address) — still usable, just deprioritized
  if (!record.city && !record.address) {
    record.incomplete = true;
  }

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
