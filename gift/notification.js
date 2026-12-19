function normalizeWhatsAppJid(value) {
    if (typeof value !== 'string') return null;
    const localPart = value.trim().split('@')[0].split(':')[0];
    const digits = localPart.replace(/\D/g, '');
    if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
    return digits + '@s.whatsapp.net';
}

function normalizeSessionRecipient(value) {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    if (!trimmed.includes('@')) return normalizeWhatsAppJid(trimmed);

    const atIndex = trimmed.indexOf('@');
    const server = trimmed.slice(atIndex + 1).toLowerCase();
    if (!['s.whatsapp.net', 'c.us', 'lid'].includes(server)) return null;

    const user = trimmed.slice(0, atIndex).split(':')[0].split('_')[0];
    const digits = user.replace(/\D/g, '');
    if (server === 'lid') {
        if (!/^\d{1,20}$/.test(digits)) return null;
        return `${digits}@lid`;
    }
    if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
    return `${digits}@s.whatsapp.net`;
}

async function getPairingSessionRecipients(sock, phoneNumber) {
    const candidates = [];
    if (sock && typeof sock.onWhatsApp === 'function') {
        let timer;
        try {
            const lookup = await Promise.race([
                sock.onWhatsApp(phoneNumber),
                new Promise(resolve => { timer = setTimeout(() => resolve(null), 3000); })
            ]);
            const match = Array.isArray(lookup) && lookup.find(entry => entry?.exists && entry?.jid);
            const jid = normalizeSessionRecipient(match?.jid);
            if (jid) candidates.push({ jid, label: 'WhatsApp-resolved account' });
        } catch {
            // An optional contact lookup must never prevent the direct-JID fallback.
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    candidates.push(
        { jid: normalizeSessionRecipient(sock?.user?.id), label: 'account JID' },
        { jid: normalizeWhatsAppJid(phoneNumber), label: 'entered number' },
        { jid: normalizeSessionRecipient(sock?.user?.lid), label: 'account LID fallback' }
    );
    const seen = new Set();
    return candidates.filter(({ jid }) => {
        if (!jid || seen.has(jid)) return false;
        seen.add(jid);
        return true;
    });
}

async function sendPairingSessionMessage(sock, linkedJid, text) {
    const recipientJid = normalizeSessionRecipient(linkedJid);
    if (!recipientJid) throw new Error('The linked WhatsApp account has no valid direct-message address.');
    if (!sock || typeof sock.sendMessage !== 'function') throw new TypeError('A connected WhatsApp socket is required.');
    if (typeof text !== 'string' || !text.trim()) throw new TypeError('A non-empty session message is required.');
    return sock.sendMessage(recipientJid, { text });
}

const PAIRING_SUCCESS_TEXT = '✅ Pairing completed successfully for DLORD FARHAN MD.';

async function sendPairingSuccessAlert(sock, configuredNumber, linkedJid) {
    const recipientJid = normalizeWhatsAppJid(configuredNumber);
    const linkedNumberJid = normalizeWhatsAppJid(linkedJid || '');
    if (!recipientJid || recipientJid === linkedNumberJid) return false;
    if (!sock || typeof sock.sendMessage !== 'function') return false;
    await sock.sendMessage(recipientJid, { text: PAIRING_SUCCESS_TEXT });
    return true;
}

module.exports = {
    normalizeWhatsAppJid,
    normalizeSessionRecipient,
    getPairingSessionRecipients,
    sendPairingSuccessAlert,
    sendPairingSessionMessage
};
