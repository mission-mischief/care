/**
 * missionmischief-seniors — Senior Center Fetcher
 * Source 1: Overpass API (OpenStreetMap) — fast, free, no key
 * Source 2: Children's Hospitals (Overpass)
 * Output: data/seniors.json
 *
 * Run: node scripts/fetch-seniors.js
 */

import fetch from 'node-fetch';
import { writeFileSync } from 'fs';

async function overpassFetch(query) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      body: query,
      headers: { 'Content-Type': 'text/plain' }
    });
    if (res.ok) return res;
    console.warn(`  ⚠ Overpass HTTP ${res.status} (attempt ${attempt}/3)`);
    if (attempt < 3) await new Promise(r => setTimeout(r, 15000 * attempt));
  }
  return null;
}

// --- Source 1: Overpass ---
async function fetchOverpass() {
  console.log('📍 Fetching from Overpass (OpenStreetMap)...');

  const query = `
    [out:json][timeout:120];
    area["ISO3166-1"="US"]->.usa;
    (
      node["amenity"="social_facility"]["social_facility"="senior"](area.usa);
      way["amenity"="social_facility"]["social_facility"="senior"](area.usa);
      node["amenity"="community_centre"]["community_centre"="senior"](area.usa);
      way["amenity"="community_centre"]["community_centre"="senior"](area.usa);
      node["amenity"="social_facility"]["social_facility"="group_home"]["social_facility:for"="senior"](area.usa);
    );
    out center tags;
  `;

  const res = await overpassFetch(query);
  if (!res) {
    console.warn('  ⚠ Overpass senior centers: all retries failed, skipping');
    return [];
  }

  const data = await res.json();
  const results = [];

  for (const el of data.elements) {
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    const tags = el.tags || {};
    if (!lat || !lng || !tags.name) continue;

    results.push({
      id: `senior_osm_${el.id}`,
      name: tags.name,
      type: 'senior_center',
      source: 'overpass',
      address: [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ') || '',
      city: tags['addr:city'] || '',
      state: tags['addr:state'] || '',
      zip: tags['addr:postcode'] || '',
      lat,
      lng,
      phone: tags.phone || tags['contact:phone'] || '',
      website: tags.website || tags['contact:website'] || '',
      lastUpdated: new Date().toISOString().split('T')[0]
    });
  }

  console.log(`  ✅ Overpass: ${results.length} senior centers`);
  return results;
}

// --- Source 2: Children's Hospitals (Overpass) ---
async function fetchChildrensHospitals() {
  console.log('📍 Fetching children\'s hospitals from Overpass...');

  const query = `
    [out:json][timeout:120];
    area["ISO3166-1"="US"]->.usa;
    (
      node["amenity"="hospital"]["name"~"children|pediatric|kids",i](area.usa);
      way["amenity"="hospital"]["name"~"children|pediatric|kids",i](area.usa);
    );
    out center tags;
  `;

  const res = await overpassFetch(query);
  if (!res) {
    console.warn("  ⚠ Overpass children's hospitals: all retries failed, skipping");
    return [];
  }

  const data = await res.json();
  const results = [];

  for (const el of data.elements) {
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    const tags = el.tags || {};
    if (!lat || !lng || !tags.name) continue;

    results.push({
      id: `senior_childrens_${el.id}`,
      name: tags.name,
      type: 'childrens_hospital',
      source: 'overpass',
      address: [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ') || '',
      city: tags['addr:city'] || '',
      state: (tags['addr:state'] || '').replace(/^US-/, ''),
      zip: tags['addr:postcode'] || '',
      lat,
      lng,
      phone: tags.phone || tags['contact:phone'] || '',
      website: tags.website || tags['contact:website'] || '',
      lastUpdated: new Date().toISOString().split('T')[0]
    });
  }

  console.log(`  ✅ Children's hospitals: ${results.length}`);
  return results;
}

// --- Merge + dedup ---
function merge(overpass, childrens) {
  const seen = new Set();
  const all = [...overpass, ...childrens];
  const deduped = [];

  for (const loc of all) {
    const key = `${loc.name.toLowerCase().replace(/\s+/g, '')}|${loc.city.toLowerCase()}|${loc.state.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(loc);
  }

  return deduped.sort((a, b) =>
    a.state.localeCompare(b.state) || a.city.localeCompare(b.city)
  );
}

async function main() {
  console.log('🍺 Mission Mischief — Senior Centers Fetcher');
  console.log('Sources: Overpass (OSM)');
  console.log('---');

  const overpass = await fetchOverpass();
  await new Promise(r => setTimeout(r, 10000));
  const childrens = await fetchChildrensHospitals();

  const merged = merge(overpass, childrens);

  writeFileSync('data/seniors.json', JSON.stringify(merged, null, 2));

  console.log('\n✅ Done');
  console.log(`   Overpass:   ${overpass.length}`);
  console.log(`   Children's: ${childrens.length}`);
  console.log(`   Merged:     ${merged.length} unique locations`);
  console.log('   Saved to:   data/seniors.json');
}

main().catch(err => { console.error(err); process.exit(1); });
