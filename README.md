# Mission Mischief — Senior & Children's Care Locator

A community data project that aggregates senior centers and children's hospitals across the United States into a single, clean JSON dataset. Built for use in [Mission Mischief](https://missionmischief.online), a community discovery game that connects players with real local resources.

## What it does

The fetch script queries public data sources to build `data/seniors.json` — a deduplicated, geo-tagged list of:

- **Senior centers** — social facilities and community centres tagged for seniors
- **Children's hospitals** — pediatric hospitals across the US

## Usage

```bash
npm run fetch
```

Output is written to `data/seniors.json`.

## Data Sources

**OpenStreetMap via Overpass API**
- Data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
- Licensed under the [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/)
- Queried via the [Overpass API](https://overpass-api.de/)

## License

MIT © 2026 [Loyal9 LLC](https://loyal9.com)
