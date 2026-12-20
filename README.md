# Mission Mischief — Senior Care Locator

A community data project that aggregates senior care facilities across the United States into a single, clean JSON dataset. Built for use in [Mission Mischief](https://missionmischief.online), a community discovery game that connects players with real local resources.

## What it does

Two scripts build and clean `data/seniors.json` — a deduplicated, geo-tagged list of US senior care facilities:

- **Nursing homes**
- **Assisted living facilities**
- **Hospices**
- **Retirement homes**
- **Senior centers**

## Usage

```bash
# Fetch fresh data from OpenStreetMap (state by state, resumes on interrupt)
npm run fetch

# Clean the data (normalize names, fix states, drop junk)
npm run clean

# Or do both in one shot
npm run build
```

Output is written to `data/seniors.json`.

## How it works

**fetch-seniors.js** queries the [Overpass API](https://overpass-api.de/) state by state using bounding boxes, saves a checkpoint after each state so it can resume if interrupted, and writes raw results to `data/seniors.json`.

**cleanup.js** post-processes the raw data:
- Drops records with no name or generic names ("Assisted Living", etc.)
- Drops hospitals and clinics that slipped in via OSM tags
- Drops anything outside the US bounding box
- Drops non-US zip formats confirmed by geo distance
- Corrects facility type when name contains "hospice"
- Normalizes ALL CAPS names to title case
- Fills missing city/state from address string or nearest zip centroid
- Corrects wrong state assignments using zip-based geo lookup (50km threshold)
- Flags records with no city and no address as `incomplete: true`

## Data

| Field | Description |
|---|---|
| `id` | Stable identifier |
| `name` | Facility name |
| `type` | `nursing_home`, `assisted_living`, `hospice`, `retirement_home`, `senior_center` |
| `source` | Always `osm` |
| `address` | Street address (may be null) |
| `city` | City (may be null for rural facilities) |
| `state` | Two-letter state code |
| `zip` | 5-digit zip (may be null) |
| `lat` / `lng` | Coordinates |
| `phone` | Phone number (may be null) |
| `website` | Website URL (may be null) |
| `incomplete` | `true` if no city and no address |
| `lastUpdated` | Date fetched |

## Refresh schedule

The GitHub Action runs monthly on the 1st at 6AM UTC — fetch + clean + commit.

## Data Sources

**OpenStreetMap via Overpass API**
- Data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
- Licensed under the [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/)
- Queried via the [Overpass API](https://overpass-api.de/)

**US ZIP Code Data**
- Provided by [SimpleMaps](https://simplemaps.com/data/us-zips)
- Used for geo-based state correction and city fill during cleanup
- Licensed under [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/)

## License

MIT © 2026 [Loyal9 LLC](https://loyal9.com)
