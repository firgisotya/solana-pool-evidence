import assert from 'node:assert/strict';
import test from 'node:test';
import { collect } from './snapshot.mjs';

const address = 'So11111111111111111111111111111111111111112';
const owner = '11111111111111111111111111111111';
const market = {
  data: [
    { attributes: { address, name: 'Sample pair', reserve_in_usd: '900', volume_usd: { h24: null } } },
    { attributes: { address, name: 'Duplicate' } },
    { attributes: { address: 'invalid', name: 'Invalid' } }
  ]
};
const env = { COINGECKO_API_KEY: 'fake-test-key', COINGECKO_API_PLAN: 'pro' };
const json = payload => new Response(JSON.stringify(payload));

test('links market data to one finalized account without sending the CoinGecko key to Solana', async () => {
  const calls = [];
  const report = await collect(env, async (url, options) => {
    calls.push({ url, options });
    return calls.length === 1 ? json(market) : json({ result: { context: { slot: 123 }, value: [{ owner }] } });
  });
  assert.equal(calls[0].options.headers['x-cg-pro-api-key'], env.COINGECKO_API_KEY);
  assert.equal(calls[1].options.headers['x-cg-pro-api-key'], undefined);
  const rpc = JSON.parse(calls[1].options.body);
  assert.equal(rpc.method, 'getMultipleAccounts');
  assert.deepEqual(rpc.params[0], [address]);
  assert.equal(rpc.params[1].commitment, 'finalized');
  assert.equal(report.slot, 123);
  assert.equal(report.pools.length, 1);
  assert.equal(report.pools[0].state, 'Account present');
  assert.equal(report.pools[0].volume, null);
  assert.equal(JSON.stringify(report).includes(env.COINGECKO_API_KEY), false);
});

test('distinguishes missing accounts from an unavailable RPC', async () => {
  for (const [result, expected] of [
    [{ result: { context: { slot: 123 }, value: [null] } }, 'Account absent'],
    [{ error: { message: 'Rate limited' } }, 'Unverified']
  ]) {
    const report = await collect(env, async url => json(url.includes('coingecko') ? market : result));
    assert.equal(report.pools[0].state, expected);
  }
});

test('empty market results avoid an RPC call and missing credentials are reported', async () => {
  let calls = 0;
  const report = await collect(env, async () => {
    calls++;
    return json({ data: [] });
  });
  assert.equal(calls, 1);
  assert.deepEqual(report.pools, []);
  await assert.rejects(collect({}), /key missing/);
});
