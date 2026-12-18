const assert = require('assert');
const express = require('express');
const pairRoute = require('../routes/pair');

async function run() {
    const app = express();
    app.use('/code', pairRoute);
    const server = app.listen(0, '127.0.0.1');

    try {
        await new Promise((resolve, reject) => {
            server.once('listening', resolve);
            server.once('error', reject);
        });
        const baseUrl = `http://127.0.0.1:${server.address().port}`;

        const malformed = await fetch(`${baseUrl}/code/session/not-a-token`);
        assert.strictEqual(malformed.status, 404);
        assert.match(malformed.headers.get('cache-control') || '', /no-store/);
        assert.deepStrictEqual(await malformed.json(), { status: 'not_found' });

        const unknown = await fetch(`${baseUrl}/code/session/${'a'.repeat(64)}`);
        assert.strictEqual(unknown.status, 410);
        assert.match(unknown.headers.get('cache-control') || '', /no-store/);
        assert.deepStrictEqual(await unknown.json(), { status: 'expired' });

        console.log('Session delivery route tests passed.');
    } finally {
        server.closeAllConnections?.();
        await new Promise(resolve => server.close(resolve));
    }
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
