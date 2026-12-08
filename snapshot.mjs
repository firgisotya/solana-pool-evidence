const publicKey = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const rpcDefault = 'https://api.mainnet-beta.solana.com';

function marketNumber(value) {
  if (value == null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

export function normalize(payload) {
  if (!Array.isArray(payload.data)) throw new Error('Invalid CoinGecko response');
  const dexes = new Map((payload.included ?? []).filter(x => x.type === 'dex')
    .map(x => [x.id, x.attributes?.name]));
  const unique = new Map();
  for (const item of payload.data) {
    const attrs = item.attributes;
    if (!publicKey.test(attrs?.address ?? '') || unique.has(attrs.address)) continue;
    const dexId = item.relationships?.dex?.data?.id;
    unique.set(attrs.address, {
      address: attrs.address,
      name: attrs.name ?? attrs.address,
      dex: dexes.get(dexId) ?? dexId ?? 'Unknown DEX',
      liquidity: marketNumber(attrs.reserve_in_usd),
      volume: marketNumber(attrs.volume_usd?.h24),
      transactions: attrs.transactions?.h24 ?? null
    });
  }
  return [...unique.values()].slice(0, 20);
}

async function getJson(fetcher, url, options = {}) {
  const response = await fetcher(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(9000) });
  if (!response.ok) throw new Error('Provider HTTP ' + response.status);
  return response.json();
}

export async function collect(env = process.env, fetcher = fetch) {
  if (!env.COINGECKO_API_KEY) {
    throw Object.assign(new Error('CoinGecko API key missing'), {
      publicMessage: 'Live data requires a server-side CoinGecko API key.'
    });
  }
  if (env.COINGECKO_API_PLAN && !['demo', 'pro'].includes(env.COINGECKO_API_PLAN)) {
    throw new Error('Invalid CoinGecko API plan');
  }
  const demoPlan = env.COINGECKO_API_PLAN === 'demo';
  const base = demoPlan ? 'https://api.coingecko.com' : 'https://pro-api.coingecko.com';
  const header = demoPlan ? 'x-cg-demo-api-key' : 'x-cg-pro-api-key';
  const market = await getJson(fetcher, base + '/api/v3/onchain/networks/solana/trending_pools?include=dex', {
    headers: { [header]: env.COINGECKO_API_KEY }
  });
  const pools = normalize(market);
  let slot = null;
  let rpcState = pools.length ? 'available' : 'empty';
  let accounts = [];
  if (pools.length) {
    try {
      const data = await getJson(fetcher, env.SOLANA_RPC_URL || rpcDefault, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0', id: 1, method: 'getMultipleAccounts',
          params: [pools.map(pool => pool.address),
            { commitment: 'finalized', encoding: 'base64', dataSlice: { offset: 0, length: 0 } }]
        })
      });
      slot = data.result?.context?.slot;
      accounts = data.result?.value;
      if (!Number.isSafeInteger(slot) || !Array.isArray(accounts) || accounts.length !== pools.length ||
          !accounts.every(item => item === null || publicKey.test(item?.owner ?? ''))) {
        throw new Error('Invalid Solana response');
      }
    } catch {
      rpcState = 'unavailable';
      slot = null;
      accounts = [];
    }
  }
  return {
    mode: 'live', observedAt: new Date().toISOString(), slot, rpcState,
    pools: pools.map((pool, index) => ({
      ...pool,
      state: rpcState !== 'available' ? 'Unverified' : accounts[index] === null ? 'Account absent' : 'Account present',
      owner: accounts[index]?.owner ?? null
    }))
  };
}

export function demo() {
  const examples = [
    ['SOL / USDC', 'Orchard AMM', 8130000, 21100000, 'Account present'],
    ['SOL / USDC', 'North Pier', 3260000, 8900000, 'Account present'],
    ['JUP / SOL', 'Orchard AMM', 986500, 4690000, 'Account present'],
    ['JUP / SOL', 'Cinder Exchange', 254000, 718000, 'Account absent'],
    ['BONK / SOL', 'North Pier', 295000, 1880000, 'Account present'],
    ['USDC / USDT', 'Cinder Exchange', 2910000, 724600, 'Account present']
  ];
  return {
    mode: 'demo', observedAt: new Date().toISOString(), slot: null, rpcState: 'demo',
    pools: examples.map(([name, dex, liquidity, volume, state], index) => ({
      address: 'demo-pool-' + (index + 1), name, dex, liquidity, volume, state, owner: null, transactions: null
    }))
  };
}
