# Solana Pool Evidence

An evidence dashboard for analysts and developers comparing Solana pools. It pairs indexed pool liquidity and volume with finalized account existence and program ownership. Use the account status to see which records the RPC can verify, then export an annotated JSON snapshot for review.

## Run locally

Use Node.js 22 or later. No packages need to be installed.

```sh
node --test snapshot.test.mjs
node server.mjs --demo
```

Open `http://127.0.0.1:4180`. Demo mode labels all examples as synthetic. For live mode, copy `.env.example` to `.env` and set the CoinGecko key locally. Set `COINGECKO_API_PLAN=pro` for the hackathon Analyst key or `demo` for a qualifying Demo key.

```sh
node --env-file=.env server.mjs
```

The live server caches successful snapshots for one minute. To use a dedicated Solana node, set `SOLANA_RPC_URL` to a trusted mainnet URL. The CoinGecko credential is sent only to the configured CoinGecko API host. On deployment, set the environment variables server-side and use the host-assigned `PORT` and an appropriate `HOST`.

## Hosting

- **Netlify:** Import this repository. `netlify.toml` publishes `public/` and deploys `/api/snapshot` as a Netlify Function. Set `COINGECKO_API_KEY` and `COINGECKO_API_PLAN=pro` in Netlify's environment-variable settings with Functions access. Use `SOLANA_RPC_URL` only if replacing the default public Solana endpoint.
- **Vercel:** This repository includes the static output and snapshot function configuration. Automatic Git deployments are disabled because Netlify is the production target. Keep the production CoinGecko credential in Netlify.

## How CoinGecko API is used

CoinGecko provides the list of trending Solana pools, DEX attribution, liquidity, 24-hour volume, and optional transaction metrics. The dashboard derives its rows and sortable values from those records. Missing data is displayed as unavailable. Live views credit CoinGecko with a link. [CoinGecko on-chain data guide](https://www.coingecko.com/learn/how-to-pull-crypto-prices-from-dexs)

## How Solana is used

The server batches the indexed pool addresses in one Solana mainnet `getMultipleAccounts` request at finalized commitment. It reports the slot and owner program. A successful null result means the account was absent at that slot. An unavailable RPC marks the entries unverified. Account existence does not establish pool reserves, legitimacy or safety. [Solana RPC documentation](https://solana.com/developers/docs/rpc/http/getmultipleaccounts)

## Long Tail submission

Track **Analytics, Data & Media**. The project was built during the December 2026 build window. The [public demo](https://solana-pool-evidence.netlify.app/) runs on Netlify. The source is in the [public GitHub repository](https://github.com/firgisotya/solana-pool-evidence). Publishing a link-viewable video up to three minutes is pending. Submit this project in one track. The organizer also asks builders to share their work on X and tag `@coingecko_api` and `@superteam`. [Track rules](https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data) · [Builder Kit checklist](https://faint-thicket-5vqq.here.now/start/index.html)

Host tests cover simulated provider responses. The live browser check used the CoinGecko Analyst key and returned 20 pools. Solana RPC reported that all 20 accounts existed at finalized slot 478854835. The desktop and mobile views showed the same data, filtering exposed the selected pool's owner program and explorer link, and the downloaded JSON matched the snapshot.

![Desktop live snapshot showing liquidity, volume, and account statuses](evidence/live-1440.png)

![Mobile live snapshot showing a selected pool and its program owner](evidence/live-390.png)

Suggested demo sequence: open the live snapshot, compare two indexed pools, expand the program owner and account record, then export the JSON and show its slot and account status.
