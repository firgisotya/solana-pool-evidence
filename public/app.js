const byId = id => document.getElementById(id);
const money = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2
});
let snapshot;

function node(tag, value, className) {
  const item = document.createElement(tag);
  if (value !== undefined) item.textContent = value;
  if (className) item.className = className;
  return item;
}

function metric(label, value) {
  const wrap = node('span', undefined, 'row-metric');
  wrap.append(node('span', label), node('strong', value == null ? 'Unavailable' : money.format(value)));
  return wrap;
}

function render() {
  const query = byId('query').value.trim().toLowerCase();
  const sort = byId('sort').value;
  const filtered = snapshot.pools.filter(pool =>
    [pool.name, pool.dex, pool.address].some(value => value.toLowerCase().includes(query))
  ).sort((a, b) => (sort === 'state' ? a.state.localeCompare(b.state)
    : (b[sort] ?? -1) - (a[sort] ?? -1)) || a.address.localeCompare(b.address));
  const rows = byId('pools');
  byId('match-count').textContent = filtered.length + ' of ' + snapshot.pools.length + ' pools';
  rows.replaceChildren();
  if (!filtered.length) {
    rows.append(node('p', 'No pools match this view.', 'empty'));
    return;
  }
  for (const pool of filtered) {
    const row = node('details');
    const summary = node('summary');
    const pair = node('span', undefined, 'pair');
    pair.append(node('strong', pool.name), node('span', pool.dex));
    const tag = node('span', pool.state, 'tag ' + ({
      'Account present': 'present', 'Account absent': 'absent', Unverified: 'unknown'
    })[pool.state]);
    summary.append(pair, metric('Liquidity', pool.liquidity), metric('24h volume', pool.volume), tag);
    const details = node('div', undefined, 'record');
    const address = node('p', 'Pool address · ' + pool.address);
    if (snapshot.mode === 'live' && pool.state === 'Account present') {
      const link = node('a', 'Open in Solana Explorer');
      link.href = 'https://explorer.solana.com/address/' + encodeURIComponent(pool.address);
      details.append(address, node('p', 'Owner program · ' + pool.owner), link);
    } else {
      details.append(address);
    }
    row.append(summary, details);
    rows.append(row);
  }
}

async function load() {
  const refresh = byId('refresh');
  refresh.disabled = true;
  byId('status').textContent = 'Loading pool data…';
  try {
    const result = await fetch('/api/snapshot');
    const data = await result.json();
    if (!result.ok) throw new Error(data.error);
    snapshot = data;
    byId('result').hidden = false;
    byId('attribution').hidden = data.mode !== 'live';
    byId('pool-count').textContent = data.pools.length;
    byId('present').textContent = data.rpcState === 'available'
      ? data.pools.filter(pool => pool.state === 'Account present').length : '—';
    byId('slot').textContent = data.slot?.toLocaleString('en-US') ?? '—';
    byId('status').textContent = data.mode === 'demo' ? 'Demo mode · Synthetic examples'
      : 'Observed ' + new Date(data.observedAt).toLocaleString() +
        (data.rpcState === 'unavailable' ? ' · Solana RPC unavailable. Account records remain unverified.' : '');
    render();
  } catch (error) {
    byId('status').textContent = (snapshot ? 'Showing the previous snapshot. ' : '') +
      (error.message || 'Snapshot unavailable.');
  } finally {
    refresh.disabled = false;
  }
}

byId('query').addEventListener('input', render);
byId('sort').addEventListener('change', render);
byId('refresh').addEventListener('click', load);
byId('export').addEventListener('click', () => {
  const link = document.createElement('a');
  const url = URL.createObjectURL(new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' }));
  link.href = url;
  link.download = 'solana-pool-snapshot.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
load();
