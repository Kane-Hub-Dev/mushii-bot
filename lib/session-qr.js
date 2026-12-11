'use strict';

function createSessionQrRenderer({ state, toDataUrl, options = {} } = {}) {
    if (!state || typeof toDataUrl !== 'function') throw new TypeError('QR state and renderer are required.');
    let generation = 0;
    return {
        async render(qr) {
            const requestGeneration = ++generation;
            state.phase = 'awaiting_qr';
            state.error = null;
            try {
                const dataUrl = await toDataUrl(qr, options);
                if (requestGeneration !== generation || state.phase !== 'awaiting_qr') return false;
                state.qrDataUrl = dataUrl;
                return true;
            } catch (error) {
                if (requestGeneration === generation && state.phase === 'awaiting_qr') {
                    state.error = 'Could not render the WhatsApp QR code: ' + error.message;
                }
                return false;
            }
        },
        invalidate() {
            generation += 1;
            state.qrDataUrl = null;
        }
    };
}

module.exports = { createSessionQrRenderer };
