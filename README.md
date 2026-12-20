# Nexward app

The site at [nexward.tech](https://nexward.tech): an open map of licence plate reader cameras from OpenStreetMap, a
public records letter builder, a print sheet, and the panels for the Nexward coin on Robinhood Chain.

## What is in it

- **Map.** Every camera tagged `surveillance:type=ALPR` in OpenStreetMap, worldwide, drawn with MapLibre. Search a city
  or a postcode and the page scans the ten kilometres around it: count, makers, cameras with a mapped facing.
- **Records letter.** Picks the access law for 62 jurisdictions and writes a request for the camera contracts,
  policies and audit logs of the area scanned, as text to copy or download.
- **Print sheet.** The scan as a poster, PNG or SVG, with its own typefaces embedded.
- **Coin panels.** Swap through Uniswap's UniversalRouter, lock and claim in the locker, weekly receipts read from the
  vault. Wallets are found through EIP-6963, so any wallet in the browser works.

Every number on the page is read from the chain or from the dataset at load. The coin's address, its pool and its fee
rates are read from the vault and from Pons, so the page follows the chain without a new build.

## Run it

```
pnpm install
NEXT_PUBLIC_BEFORE_DEPLOY=1 pnpm dev
```

`NEXT_PUBLIC_BEFORE_DEPLOY=1` builds the site without a recorded vault: the map, the letters and the print sheet work
and the coin panels wait. With a recorded deployment in `src/deployments/`, build without it.

`pnpm cameras` rebuilds the dataset in `public/data/` from OpenStreetMap through Overpass. Run it at most once a day.

## Data

Camera data © OpenStreetMap contributors, available under the Open Database License. Map tiles by OpenFreeMap. Place
search by Nominatim.
