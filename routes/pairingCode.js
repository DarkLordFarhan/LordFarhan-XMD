const DEFAULT_PAIRING_READY_TIMEOUT_MS = 30000;

function requestPairingCodeWhenReady(sock, phoneNumber, { timeoutMs = DEFAULT_PAIRING_READY_TIMEOUT_MS, signal } = {}) {
    if (!sock?.ev || typeof sock.ev.on !== 'function' || typeof sock.requestPairingCode !== 'function') {
        return Promise.reject(new TypeError('A Baileys socket with pairing-code support is required.'));
    }
    if (!/^\d{10,15}$/.test(phoneNumber)) {
        return Promise.reject(new TypeError('Phone number must contain 10–15 digits, including country code.'));
    }
    if (sock.authState?.creds?.registered) {
        return Promise.reject(new Error('This WhatsApp session is already registered.'));
    }
    if (signal?.aborted) {
        return Promise.reject(signal.reason || new Error('Pair-code request was cancelled.'));
    }

    return new Promise((resolve, reject) => {
        let settled = false;
        let requestStarted = false;
        let timeout;

        const finish = (error, code) => {
            if (settled) return;
            settled = true;
            clearTimeout(timeout);
            sock.ev.removeListener?.('connection.update', onUpdate);
            signal?.removeEventListener('abort', onAbort);
            if (error) reject(error);
            else resolve(code);
        };

        const onAbort = () => finish(signal.reason || new Error('Pair-code request was cancelled.'));

        const onUpdate = ({ qr, connection, lastDisconnect } = {}) => {
            if (qr && !requestStarted) {
                requestStarted = true;
                Promise.resolve()
                    .then(() => sock.requestPairingCode(phoneNumber))
                    .then((code) => {
                        if (typeof code !== 'string' || !code.trim()) {
                            throw new Error('Baileys returned an empty pairing code.');
                        }
                        finish(null, code);
                    })
                    .catch((error) => finish(error));
                return;
            }

            if (connection === 'close' && !requestStarted) {
                const error = lastDisconnect?.error || new Error('WhatsApp disconnected before the pairing code was ready.');
                finish(error);
            }
        };

        timeout = setTimeout(() => {
            finish(new Error('Timed out waiting for WhatsApp to prepare a pairing code.'));
        }, timeoutMs);

        signal?.addEventListener('abort', onAbort, { once: true });
        sock.ev.on('connection.update', onUpdate);
    });
}

function getPairingErrorLogDetails(error) {
    const data = error?.data && typeof error.data === 'object' ? error.data : {};
    const attrs = data.attrs && typeof data.attrs === 'object' ? data.attrs : {};
    const typeCandidate = typeof error?.name === 'string'
        ? error.name
        : error instanceof Error ? error.constructor?.name : '';
    const errorType = /^[A-Za-z][A-Za-z0-9]{0,31}$/.test(typeCandidate) ? typeCandidate : 'unknown';
    const errorCode = [error?.code, error?.cause?.code]
        .map(value => typeof value === 'string' ? value.trim().toUpperCase() : '')
        .find(value => /^[A-Z][A-Z0-9_-]{0,39}$/.test(value)) || 'unknown';
    const statusCandidates = [error?.output?.statusCode, error?.statusCode, data.code, attrs.code];
    const statusCode = statusCandidates
        .map(value => typeof value === 'number' ? value : /^\d{3}$/.test(String(value ?? '')) ? Number(value) : NaN)
        .find(value => Number.isInteger(value) && value >= 100 && value <= 599);
    const reasonCandidates = [data.reason, attrs.reason, data.text, attrs.text];
    const reason = reasonCandidates
        .map(value => typeof value === 'string' ? value.trim().toLowerCase() : '')
        .find(value => /^[a-z][a-z_-]{0,47}$/.test(value));
    return {
        errorType,
        errorCode,
        statusCode: statusCode ?? 'unknown',
        reason: reason ?? 'unknown',
    };
}

module.exports = { requestPairingCodeWhenReady, DEFAULT_PAIRING_READY_TIMEOUT_MS, getPairingErrorLogDetails };
