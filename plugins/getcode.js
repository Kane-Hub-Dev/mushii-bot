'use strict';

const { fmt } = require('../lib/theme');
const config = require('../config');

module.exports = {
    commands: ['getcode', 'paircode', 'getpair', 'sessioncode', 'connectbot', 'sessionpage'],
    description: 'Open the protected MUSHII WhatsApp session page',
    usage: '.sessionpage',
    permission: 'owner',
    group: false,
    private: true,

    run: async (sock, message, args, ctx) => {
        const { reply, isOwner } = ctx;
        if (!isOwner) return reply(fmt('⛔ Only the primary MUSHII owner can open the session manager.'));

        const baseUrl = String(process.env.APP_URL || config.APP_URL || '').trim().replace(/\/$/, '');
        if (!baseUrl) {
            return reply(fmt(
                'The native MUSHII session page will be available after cloud hosting is configured.\n\n' +
                'Once deployed, open your MUSHII host URL followed by /session.'
            ));
        }

        return reply(fmt(
            '🌱 *MUSHII SESSION MANAGER*\n\n' +
            'Open the protected session page: ' + baseUrl + '/session\n\n' +
            'Use your private SESSION_PAGE_TOKEN to unlock QR and phone-number pairing. ' +
            'After linking, MUSHII sends the complete Session ID to the WhatsApp account you connected.\n\n' +
            'Never share your access key or Session ID.'
        ));
    }
};
