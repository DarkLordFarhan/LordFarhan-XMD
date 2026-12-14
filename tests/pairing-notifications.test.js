const assert = require('assert');
const { normalizeWhatsAppJid, sendPairingSuccessAlert, sendPairingSessionMessage } = require('../gift/notification');

async function run() {
    assert.strictEqual(normalizeWhatsAppJid('+1 (555) 555-0123'), '15555550123@s.whatsapp.net');
    assert.strictEqual(normalizeWhatsAppJid('15555550123:7@s.whatsapp.net'), '15555550123@s.whatsapp.net');
    assert.strictEqual(normalizeWhatsAppJid('12345'), null);

    const sent = [];
    const socket = { sendMessage: async (to, content) => sent.push({ to, content }) };
    assert.strictEqual(await sendPairingSuccessAlert(socket, '+1 555 555 0124', '15555550123@s.whatsapp.net'), true);
    assert.strictEqual(sent.length, 1);
    assert.strictEqual(sent[0].to, '15555550124@s.whatsapp.net');
    assert.ok(!/pairing code|session id|LordBot~/i.test(sent[0].content.text));

    assert.strictEqual(await sendPairingSuccessAlert(socket, '+1 555 555 0123', '15555550123@s.whatsapp.net'), false);
    assert.strictEqual(await sendPairingSuccessAlert(socket, '', '15555550123@s.whatsapp.net'), false);
    assert.strictEqual(sent.length, 1);

    await sendPairingSessionMessage(socket, '15555550123', 'LordBot~session-data');
    assert.strictEqual(sent.length, 2);
    assert.strictEqual(sent[1].to, '15555550123@s.whatsapp.net');
    assert.deepStrictEqual(sent[1].content, { text: 'LordBot~session-data' });
    await assert.rejects(
        () => sendPairingSessionMessage(socket, 'not-a-jid', 'LordBot~session-data'),
        /valid direct-message address/
    );
    assert.strictEqual(sent.length, 2, 'invalid linked JIDs must not be sent to');

    console.log('Pairing notification tests passed.');
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
