const assert = require('assert');
const { createSessionDeliveryStore } = require('../routes/sessionDeliveryStore');

async function run() {
    const store = createSessionDeliveryStore({ ttlMs: 80, maxEntries: 3 });
    const first = store.createPending();
    const second = store.createPending();

    assert.match(first, /^[a-f0-9]{64}$/);
    assert.match(second, /^[a-f0-9]{64}$/);
    assert.notStrictEqual(first, second, 'delivery tokens must be unique');
    assert.deepStrictEqual(store.get(first), { status: 'pending', session: null });

    assert.strictEqual(store.setReady(first, 'LordBot~session-value'), true);
    assert.deepStrictEqual(store.get(first), { status: 'ready', session: 'LordBot~session-value' });
    assert.strictEqual(store.setReady(second, ''), false, 'empty sessions must not be published');
    assert.deepStrictEqual(store.get(second), { status: 'pending', session: null });

    const failed = store.createPending();
    assert.strictEqual(store.setFailed(failed), true);
    assert.deepStrictEqual(store.get(failed), { status: 'failed', session: null });

    const evicted = store.createPending();
    assert.strictEqual(store.get(first), null, 'entry cap must evict the oldest token');
    assert.deepStrictEqual(store.get(evicted), { status: 'pending', session: null });

    await new Promise(resolve => setTimeout(resolve, 90));
    assert.strictEqual(store.get(evicted), null, 'expired session tokens must no longer resolve');
    console.log('Session delivery store tests passed.');
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
