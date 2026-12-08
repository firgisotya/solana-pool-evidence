import { collect } from './snapshot.mjs';

export function createSnapshotHandler(loadSnapshot = collect) {
  return async function snapshotHandler(request) {
    const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
    if (request.method !== 'GET') {
      return Response.json({ error: 'Method not allowed.' }, { status: 405, headers: { ...headers, Allow: 'GET' } });
    }

    try {
      const snapshot = await loadSnapshot();
      if (snapshot.rpcState === 'available') {
        headers['Netlify-CDN-Cache-Control'] = 'public, s-maxage=60';
        headers['Vercel-CDN-Cache-Control'] = 'public, s-maxage=60';
        headers['Cache-Control'] = 'public, max-age=0, must-revalidate';
      }
      return Response.json(snapshot, { headers });
    } catch (error) {
      return Response.json({
        error: error.publicMessage ?? 'The data source is unavailable. Try again in a moment.'
      }, { status: 503, headers });
    }
  };
}

export const snapshotHandler = createSnapshotHandler();
