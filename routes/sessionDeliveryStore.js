const crypto = require('crypto');

const DEFAULT_TTL_MS = 15 * 60 * 1000;
const DEFAULT_MAX_ENTRIES = 500;

function createSessionDeliveryStore({ ttlMs = DEFAULT_TTL_MS, maxEntries = DEFAULT_MAX_ENTRIES } = {}) {
    const entries = new Map();

    function prune(now = Date.now()) {
        for (const [token, entry] of entries) {
            if (entry.expiresAt <= now) entries.delete(token);
        }
        while (entries.size >= maxEntries) {
            const oldestToken = entries.keys().next().value;
            if (!oldestToken) break;
            entries.delete(oldestToken);
        }
    }

    function createPending() {
        const now = Date.now();
        prune(now);
        let token;
        do {
            token = crypto.randomBytes(32).toString('hex');
        } while (entries.has(token));
        entries.set(token, { status: 'pending', session: null, expiresAt: now + ttlMs });
        return token;
    }

    function setReady(token, session) {
        const entry = entries.get(token);
        if (!entry) return false;
        if (entry.expiresAt <= Date.now()) {
            entries.delete(token);
            return false;
        }
        if (typeof session !== 'string' || !session) return false;
        entry.status = 'ready';
        entry.session = session;
        return true;
    }

    function setFailed(token) {
        const entry = entries.get(token);
        if (!entry || entry.expiresAt <= Date.now()) {
            if (entry) entries.delete(token);
            return false;
        }
        entry.status = 'failed';
        entry.session = null;
        return true;
    }

    function get(token) {
        const entry = entries.get(token);
        if (!entry) return null;
        if (entry.expiresAt <= Date.now()) {
            entries.delete(token);
            return null;
        }
        return { status: entry.status, session: entry.session };
    }

    function remove(token) {
        return entries.delete(token);
    }

    return { createPending, setReady, setFailed, get, remove };
}

module.exports = { createSessionDeliveryStore };
