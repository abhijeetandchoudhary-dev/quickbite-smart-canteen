import { getStore } from '@netlify/blobs';
import { buildInitialState } from '../../src/data/initialData.js';
import { applyQuickBiteAction, pickSharedState } from '../../src/utils/quickbiteEngine.js';

const STORE_NAME = 'quickbite';
const STATE_KEY = 'canteen-state';

async function loadSharedState(store) {
  const existing = await store.get(STATE_KEY, { type: 'json' });
  if (existing && Array.isArray(existing.menuItems) && Array.isArray(existing.slots)) {
    return existing;
  }
  const initial = pickSharedState(buildInitialState());
  await store.setJSON(STATE_KEY, initial);
  return initial;
}

export default async (req) => {
  const store = getStore({ name: STORE_NAME, consistency: 'strong' });

  if (req.method === 'GET') {
    const state = await loadSharedState(store);
    return Response.json(
      { ok: true, backend: 'netlify-blobs', state },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  if (req.method === 'POST') {
    let body;
    try {
      body = await req.json();
    } catch {
      return Response.json({ ok: false, error: 'Invalid JSON body' }, { status: 400 });
    }

    const { action, payload } = body || {};
    if (!action) {
      return Response.json({ ok: false, error: 'Missing action' }, { status: 400 });
    }

    const currentShared = await loadSharedState(store);
    // Provide placeholder local fields so shared transitions execute uniformly
    const workingState = {
      ...buildInitialState(),
      ...currentShared,
    };

    const { nextState, outcome } = applyQuickBiteAction(workingState, action, payload || {});
    const nextShared = pickSharedState(nextState);

    if (outcome?.ok || nextState !== workingState) {
      await store.setJSON(STATE_KEY, nextShared);
    }

    return Response.json(
      { ok: true, backend: 'netlify-blobs', outcome, state: nextShared },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return new Response('Method Not Allowed', { status: 405 });
};

export const config = {
  path: '/api/quickbite',
};
