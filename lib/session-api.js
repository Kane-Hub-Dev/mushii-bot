'use strict';

const crypto = require('crypto');

const ACCESS_WINDOW_MS = 5 * 60 * 1000;
const MAX_ACCESS_FAILURES = 5;
const MAX_TRACKED_ADDRESSES = 1000;
const PAIR_REQUEST_INTERVAL_MS = 30 * 1000;

function createSessionApi({ getToken, getState, getSocket, getAuthState, log = () => {}, now = Date.now }) {
    const failures = new Map();
    let lastPairRequestAt = 0;
    let pairingRequestInFlight = false;
    let pairingExpirationTimer = null;

    function authorize(req, res, next) {
        const address = req.ip || req.socket?.remoteAddress || 'unknown';
        const currentTime = now();
        for (const [key, record] of failures) {
            if (currentTime - record.startedAt >= ACCESS_WINDOW_MS) failures.delete(key);
        }

        const failure = failures.get(address);
        if (failure && failure.count >= MAX_ACCESS_FAILURES) {
            return res.status(429).json({ error: 'Too many failed access attempts. Try again later.' });
        }

        const expected = Buffer.from(String(getToken() || ''), 'utf8');
        const suppliedValue = String(req.get('authorization') || '').replace(/^Bearer\s+/i, '');
        const supplied = Buffer.from(suppliedValue, 'utf8');
        const valid = expected.length >= 32
            && expected.length === supplied.length
            && crypto.timingSafeEqual(expected, supplied);

        if (!valid) {
            const record = failure && currentTime - failure.startedAt < ACCESS_WINDOW_MS
                ? failure
                : { count: 0, startedAt: currentTime };
            record.count++;
            failures.delete(address);
            failures.set(address, record);
            if (failures.size > MAX_TRACKED_ADDRESSES) failures.delete(failures.keys().next().value);
            const status = record.count >= MAX_ACCESS_FAILURES ? 429 : 401;
            const error = status === 429
                ? 'Too many failed access attempts. Try again later.'
                : 'Session page is not configured or the access key is incorrect.';
            return res.status(status).json({ error });
        }

        failures.delete(address);
        next();
    }

    function status(req, res) {
        res.set('Cache-Control', 'no-store, private');
        res.set('Pragma', 'no-cache');
        return res.json({ ...getState() });
    }

    async function pair(req, res) {
        const suppliedNumber = req.body?.phoneNumber;
        if (typeof suppliedNumber !== 'string' || !/^\+?[0-9\s()-]+$/.test(suppliedNumber)) {
            return res.status(400).json({ error: 'Enter a valid phone number with country code (7–15 digits).' });
        }
        const phoneNumber = suppliedNumber.replace(/\D/g, '');
        if (phoneNumber.length < 7 || phoneNumber.length > 15) {
            return res.status(400).json({ error: 'Enter a valid phone number with country code (7–15 digits).' });
        }

        const socket = getSocket();
        const authState = getAuthState();
        if (!socket?.requestPairingCode || !authState) {
            return res.status(503).json({ error: 'WhatsApp is still starting. Try again in a moment.' });
        }
        if (!['awaiting_qr', 'pairing_code_ready'].includes(getState().phase)) {
            return res.status(503).json({ error: 'WhatsApp is not ready for pairing yet. Try again in a moment.' });
        }
        if (socket.user?.id || authState.creds?.registered) {
            return res.status(409).json({ error: 'MUSHII is already linked to a WhatsApp account.' });
        }
        if (pairingRequestInFlight) {
            return res.status(429).json({ error: 'A pairing request is already being processed.' });
        }
        const elapsed = now() - lastPairRequestAt;
        if (lastPairRequestAt && elapsed < PAIR_REQUEST_INTERVAL_MS) {
            return res.status(429).json({
                error: `Please wait ${Math.ceil((PAIR_REQUEST_INTERVAL_MS - elapsed) / 1000)} seconds before requesting another code.`
            });
        }

        pairingRequestInFlight = true;
        lastPairRequestAt = now();
        try {
            const code = String(await socket.requestPairingCode(phoneNumber) || '')
                .replace(/[^A-Z0-9]/gi, '')
                .toUpperCase();
            if (!/^[A-Z0-9]{6,12}$/.test(code)) throw new Error('Invalid pairing code response.');

            const state = getState();
            const formattedCode = code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
            state.pairingCode = formattedCode;
            state.phase = 'pairing_code_ready';
            state.pairingNumber = phoneNumber;
            state.error = null;
            if (pairingExpirationTimer) clearTimeout(pairingExpirationTimer);
            pairingExpirationTimer = setTimeout(() => {
                if (state.pairingCode !== formattedCode) return;
                state.pairingCode = null;
                state.pairingNumber = null;
                if (state.phase === 'pairing_code_ready') state.phase = 'awaiting_qr';
            }, 60 * 1000);
            pairingExpirationTimer.unref?.();
            res.set('Cache-Control', 'no-store, private');
            log('Pairing code generated through the protected MUSHII session page.');
            return res.json({ code: state.pairingCode });
        } catch {
            getState().error = 'Pairing code could not be generated. Try again later.';
            log('Pairing code request failed.');
            return res.status(502).json({ error: getState().error });
        } finally {
            pairingRequestInFlight = false;
        }
    }

    return { authorize, status, pair };
}

module.exports = { createSessionApi };
