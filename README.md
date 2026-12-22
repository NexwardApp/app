# Nexward app

The site at [nexward.tech](https://nexward.tech): an open map of licence plate reader cameras from OpenStreetMap, a
public records letter builder, a print sheet, and the panels for the Nexward coin on Solana.

## What is in it

- **Map.** Every camera tagged `surveillance:type=ALPR` in OpenStreetMap, worldwide, drawn with MapLibre. Search a city
  or a postcode and the page scans the ten kilometres around it: count, makers, cameras with a mapped facing.
- **Records letter.** Picks the access law for 62 jurisdictions and writes a request for the camera contracts,
  policies and audit logs of the area scanned, as text to copy or download.
- **Print sheet.** The scan as a poster, PNG or SVG, with its own typefaces embedded.
- **Coin panels.** Swap on the coin's bonding curve or its pool, lock and claim in the locker, weekly receipts read from
  their accounts. Wallets are found through Wallet Standard, so any Solana wallet in the browser works.

Every number on the page is read from the chain or from the dataset at load. The coin's address, its market and its fee
rates are read from the vault and the launch programs, so the page follows the chain without a new build. The vault and
locker are one program: [program](https://github.com/NexwardApp/program).

## Run it

```
pnpm install
pnpm dev
```

It needs no settings. The site reads Solana through public RPCs; `NEXT_PUBLIC_RPC_URL` takes others, separated by commas.
`NEXT_PUBLIC_CLUSTER=devnet` runs it on Solana's development network, as nexward.tech does today.

`pnpm cameras` rebuilds the dataset in `public/data/` from OpenStreetMap through Overpass. Run it at most once a day.

## Data

Camera data © OpenStreetMap contributors, available under the Open Database License. Map tiles by OpenFreeMap. Place
search by Nominatim.
