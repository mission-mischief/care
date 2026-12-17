/**
 * missionmischief-seniors — Senior Center Fetcher
 * Source 1: Overpass API (OpenStreetMap) — fast, free, no key
 * Source 2: Eldercare Locator API (HHS/ACL) — authoritative US federal data, no key
 * Output: data/seniors.json
 *
 * Run: node scripts/fetch-seniors.js
 */

import fetch from 'node-fetch';
import { writeFileSync } from 'fs';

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

  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    body: query,
    headers: { 'Content-Type': 'text/plain' }
  });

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

// --- Source 2: Eldercare Locator API ---
// Federally funded, covers all Area Agencies on Aging + senior centers
// Docs: https://eldercare.acl.gov/Public_Site/About_Locator.aspx
async function fetchEldercare() {
  console.log('📍 Fetching from Eldercare Locator (HHS/ACL)...');

  const results = [];

  // Eldercare Locator search endpoint — query by zip code ranges
  // No API key needed, public federal data
  // Strategy: query all US zip codes in batches via their search API
  // We use state-level queries via their service_type filter

  const states = [
    'AL','AK','AZ','AR','CA','CO','CT','DE','FL','GA',
    'HI','ID','IL','IN','IA','KS','KY','LA','ME','MD',
    'MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ',
    'NM','NY','NC','ND','OH','OK','OR','PA','RI','SC',
    'SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'
  ];

  const sleep = ms => new Promise(r => setTimeout(r, ms));

  for (const state of states) {
    try {
      // Eldercare Locator JSON endpoint
      const url = `https://eldercare.acl.gov/Public_Site/Index.aspx?action=search&State=${state}&ServiceType=800&ResultsPerPage=500&format=json`;
      const res = await fetch(url, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'MissionMischief/1.0 (community discovery game; contact@missionmischief.online)'
        }
      });

      if (!res.ok) {
        console.warn(`  ⚠ Eldercare ${state}: HTTP ${res.status}`);
        continue;
      }

      const text = await res.text();

      // Eldercare returns HTML or JSON depending on endpoint — try JSON parse
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        // If HTML returned, skip — Overpass covers the gap
        console.warn(`  ⚠ Eldercare ${state}: non-JSON response, skipping`);
        continue;
      }

      const agencies = data?.Results || data?.results || [];

      for (const agency of agencies) {
        if (!agency.Latitude || !agency.Longitude) continue;

        results.push({
          id: `senior_eldercare_${agency.AgencyID || agency.id || Math.random().toString(36).slice(2)}`,
          name: agency.AgencyName || agency.name || '',
          type: 'senior_center',
          source: 'eldercare',
          address: agency.Address1 || '',
          city: agency.City || '',
          state: agency.State || state,
          zip: agency.Zip || '',
          lat: parseFloat(agency.Latitude),
          lng: parseFloat(agency.Longitude),
          phone: agency.Phone || '',
          website: agency.Website || '',
          lastUpdated: new Date().toISOString().split('T')[0]
        });
      }

      process.stdout.write(`  ${state}: ${agencies.length} agencies\n`);
      await sleep(300);

    } catch (err) {
      console.warn(`  ⚠ Eldercare ${state}: ${err.message}`);
    }
  }

  console.log(`  ✅ Eldercare: ${results.length} senior centers`);
  return results;
}

// --- Source 3: Children's Hospitals (Overpass) ---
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

  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST',
    body: query,
    headers: { 'Content-Type': 'text/plain' }
  });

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
function merge(overpass, eldercare, childrens) {
  const seen = new Set();
  const all = [...overpass, ...eldercare, ...childrens];
  const deduped = [];

  for (const loc of all) {
    // Dedup by name+city combo — same center may appear in both sources
    const key = `${loc.name.toLowerCase().replace(/\s+/g, '')}|${loc.city.toLowerCase()}|${loc.state.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    deduped.push(loc);
  }

  // Sort by state then city for clean diffs in git
  return deduped.sort((a, b) =>
    a.state.localeCompare(b.state) || a.city.localeCompare(b.city)
  );
}

async function main() {
  console.log('🍺 Mission Mischief — Senior Centers Fetcher');
  console.log('Sources: Overpass (OSM) + Eldercare Locator (HHS/ACL)');
  console.log('---');

  const [overpass, eldercare, childrens] = await Promise.all([
    fetchOverpass(),
    fetchEldercare(),
    fetchChildrensHospitals()
  ]);

  const merged = merge(overpass, eldercare, childrens);

  writeFileSync('data/seniors.json', JSON.stringify(merged, null, 2));

  console.log('\n✅ Done');
  console.log(`   Overpass:   ${overpass.length}`);
  console.log(`   Eldercare:  ${eldercare.length}`);
  console.log(`   Children's: ${childrens.length}`);
  console.log(`   Merged:     ${merged.length} unique locations`);
  console.log('   Saved to:   data/seniors.json');
}

main().catch(err => { console.error(err); process.exit(1); });
