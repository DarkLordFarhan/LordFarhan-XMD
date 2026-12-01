const assert = require('assert');
const { EventEmitter } = require('events');
const { requestPairingCodeWhenReady, getPairingErrorLogDetails } = require('../routes/pairingCode');

function createSocket(requestPairingCode = async () => 'ABCD1234') {
    return {
        authState: { creds: { registered: false } },
        ev: new EventEmitter(),
        requestPairingCode,
    };
}

function testPairingErrorDetailsAreSanitized() {
    const details = getPairingErrorLogDetails({
        name: 'Boom',
        code: 'ECONNRESET',
        message: 'must not be logged',
        output: { statusCode: 400 },
        data: { attrs: { code: '400', text: 'bad-request', jid: '254712345678', pairingCode: 'ABCD1234' } },
    });
    assert.deepStrictEqual(details, { errorType: 'Boom', errorCode: 'ECONNRESET', statusCode: 400, reason: 'bad-request' });
    assert.ok(!JSON.stringify(details).includes('254712345678'));
    assert.ok(!JSON.stringify(details).includes('ABCD1234'));
    assert.deepStrictEqual(
        getPairingErrorLogDetails(Object.assign(new Error('Connection Failure'), { output: { statusCode: 405 }, data: { code: '405' } })),
        { errorType: 'Error', errorCode: 'unknown', statusCode: 405, reason: 'unknown' },
    );
    assert.deepStrictEqual(
        getPairingErrorLogDetails({ data: { attrs: { text: 'phone 254712345678 pairing ABCD1234' } } }),
        { errorType: 'unknown', errorCode: 'unknown', statusCode: 'unknown', reason: 'unknown' },
    );
}

async function testWaitsForQrReadinessAndRequestsOnce() {
    const requestedNumbers = [];
    const socket = createSocket(async (number) => {
        requestedNumbers.push(number);
        return 'ABCD1234';
    });

    const result = requestPairingCodeWhenReady(socket, '254712345678', { timeoutMs: 100 });
    socket.ev.emit('connection.update', { connection: 'connecting' });
    assert.deepStrictEqual(requestedNumbers, [], 'must not request while only connecting');

    socket.ev.emit('connection.update', { qr: 'qr-ready' });
    assert.strictEqual(await result, 'ABCD1234');
    socket.ev.emit('connection.update', { qr: 'duplicate-qr' });
    assert.deepStrictEqual(requestedNumbers, ['254712345678']);
    assert.strictEqual(socket.ev.listenerCount('connection.update'), 0, 'readiness listener should be removed');
}

async function testRejectsIfSocketClosesBeforeQr() {
    const socket = createSocket();
    const result = requestPairingCodeWhenReady(socket, '254712345678', { timeoutMs: 100 });
    socket.ev.emit('connection.update', { connection: 'close', lastDisconnect: { error: new Error('socket closed') } });
    await assert.rejects(result, /socket closed/);
    assert.strictEqual(socket.ev.listenerCount('connection.update'), 0);
}

async function testTimesOutWithoutQr() {
    const socket = createSocket();
    await assert.rejects(
        requestPairingCodeWhenReady(socket, '254712345678', { timeoutMs: 5 }),
        /Timed out waiting/,
    );
    assert.strictEqual(socket.ev.listenerCount('connection.update'), 0);
}

async function testRejectsInvalidNumber() {
    const socket = createSocket();
    await assert.rejects(requestPairingCodeWhenReady(socket, '+254 712 345 678'), /10–15 digits/);
    assert.strictEqual(socket.ev.listenerCount('connection.update'), 0);
}

async function testAbortsWhenBrowserCancelsRequest() {
    const socket = createSocket();
    const controller = new AbortController();
    const result = requestPairingCodeWhenReady(socket, '254712345678', {
        timeoutMs: 1000,
        signal: controller.signal,
    });
    controller.abort(new Error('browser cancelled'));
    await assert.rejects(result, /browser cancelled/);
    assert.strictEqual(socket.ev.listenerCount('connection.update'), 0);
}

async function testRejectsAnAlreadyAbortedRequest() {
    const socket = createSocket();
    const controller = new AbortController();
    controller.abort(new Error('already cancelled'));
    await assert.rejects(
        requestPairingCodeWhenReady(socket, '254712345678', { signal: controller.signal }),
        /already cancelled/,
    );
    assert.strictEqual(socket.ev.listenerCount('connection.update'), 0);
}

async function run() {
    testPairingErrorDetailsAreSanitized();
    await testWaitsForQrReadinessAndRequestsOnce();
    await testRejectsIfSocketClosesBeforeQr();
    await testTimesOutWithoutQr();
    await testRejectsInvalidNumber();
    await testAbortsWhenBrowserCancelsRequest();
    await testRejectsAnAlreadyAbortedRequest();
    console.log('Pairing-code readiness tests passed.');
}

run().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
