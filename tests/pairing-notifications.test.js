const assert = require('assert');
const {
    normalizeWhatsAppJid,
    normalizeSessionRecipient,
    getPairingSessionRecipients,
    sendPairingSuccessAlert,
    sendPairingSessionMessage
} = require('../gift/notification');

async function run() {
    assert.strictEqual(normalizeWhatsAppJid('+1 (555) 555-0123'), '15555550123@s.whatsapp.net');
    assert.strictEqual(normalizeWhatsAppJid('15555550123:7@s.whatsapp.net'), '15555550123@s.whatsapp.net');
    assert.strictEqual(normalizeWhatsAppJid('12345'), null);
    assert.strictEqual(normalizeSessionRecipient('1987654321:7@s.whatsapp.net'), '1987654321@s.whatsapp.net');
    assert.strictEqual(normalizeSessionRecipient('123456789012345678@lid'), '123456789012345678@lid');
    assert.strictEqual(normalizeSessionRecipient('not-a-jid'), null);

    let lookedUpNumber;
    const recipients = await getPairingSessionRecipients({
        user: { id: '15555550123:7@s.whatsapp.net', lid: '123456789012345678@lid' },
        onWhatsApp: async number => {
            lookedUpNumber = number;
            return [{ exists: true, jid: '15555550123@s.whatsapp.net' }];
        }
    }, '15555550123');
    assert.strictEqual(lookedUpNumber, '15555550123');
    assert.deepStrictEqual(recipients, [
        { jid: '15555550123@s.whatsapp.net', label: 'WhatsApp-resolved account' },
        { jid: '123456789012345678@lid', label: 'account LID fallback' }
    ]);

    const fallbackRecipients = await getPairingSessionRecipients({
        user: { id: '15555550123:7@s.whatsapp.net' },
        onWhatsApp: async () => { throw new Error('lookup unavailable'); }
    }, '15555550123');
    assert.deepStrictEqual(fallbackRecipients, [
        { jid: '15555550123@s.whatsapp.net', label: 'account JID' }
    ]);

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
    await sendPairingSessionMessage(socket, '123456789012345678@lid', 'LordBot~session-data');
    assert.strictEqual(sent.length, 3);
    assert.strictEqual(sent[2].to, '123456789012345678@lid');
    await assert.rejects(
        () => sendPairingSessionMessage(socket, 'not-a-jid', 'LordBot~session-data'),
        /valid direct-message address/
    );
    assert.strictEqual(sent.length, 3, 'invalid linked JIDs must not be sent to');

    console.log('Pairing notification tests passed.');
}

run().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
