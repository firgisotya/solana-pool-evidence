import assert from 'node:assert/strict';
import test from 'node:test';
import { createSnapshotHandler, snapshotHandler } from './snapshot-response.mjs';
import netlifyHandler, { config } from './netlify/functions/snapshot.mjs';
import vercelHandler from './api/snapshot.mjs';

const url = 'https://example.com/api/snapshot';

test('both hosts expose the same snapshot contract', () => {
  assert.equal(config.path, '/api/snapshot');
  assert.equal(netlifyHandler, snapshotHandler);
  assert.equal(vercelHandler.fetch, snapshotHandler);
});

test('only complete live snapshots are eligible for CDN caching', async () => {
  const request = new Request(url);
  for (const rpcState of ['available', 'unavailable']) {
    const snapshot = { mode: 'live', rpcState, pools: [] };
    const handle = createSnapshotHandler(async () => snapshot);
    const response = await handle(request);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), snapshot);
    assert.equal(response.headers.has('Netlify-CDN-Cache-Control'), rpcState === 'available');
    assert.equal(response.headers.has('Vercel-CDN-Cache-Control'), rpcState === 'available');
  }
});

test('provider details stay private and unsupported methods do not fetch', async () => {
  let calls = 0;
  const handle = createSnapshotHandler(async () => {
    calls++;
    throw new Error('Provider-specific detail');
  });
  const blocked = await handle(new Request(url, { method: 'POST' }));
  assert.equal(blocked.status, 405);
  assert.equal(calls, 0);
  const failed = await handle(new Request(url));
  assert.equal(failed.status, 503);
  assert.equal(failed.headers.get('Cache-Control'), 'no-store');
  assert.doesNotMatch(await failed.text(), /Provider-specific detail/);
});
