'use strict';

const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');
const { fmt } = require('../lib/theme');
const { AccountManager } = require('../lib/account-manager');
const { createAccountSession } = require('../lib/account-session');
const config = require('../config');

let manager;
let notificationSocket;

function ownerJid() {
    const number = String(config.OWNER_NUMBER || process.env.OWNER_NUMBER || '').replace(/\D/g, '');
    return number ? number + '@s.whatsapp.net' : '';
}

function getManager() {
    if (manager) return manager;
    manager = new AccountManager({
        maxConcurrentStarts: 1,
        minStartIntervalMs: 5000,
        createSession: ({ account, authDir, accountDir, settingsStore, options, onStatus }) => createAccountSession({
            account, authDir, accountDir, settingsStore, pairingNumber: options?.pairingNumber, onStatus,
            onQr: (qr, current) => {
                if (options?.pairingNumber || !notificationSocket || !ownerJid()) return;
                QRCode.toBuffer(qr, { type: 'png', width: 480, margin: 2 })
                    .then(image => notificationSocket.sendMessage(ownerJid(), {
                        image,
                        caption: fmt('📲 *MUSHII account pairing*\n\nAccount: *' + current.label + '*\nNumber: +' + current.number + '\n\nOpen WhatsApp → Linked devices → Link a device, then scan this QR.\n\nYour primary session is unchanged.')
                    }))
                    .catch(error => console.error('[Accounts] QR delivery failed:', error.message));
            },
            onPairingCode: (code, current) => {
                if (!notificationSocket || !ownerJid()) return;
                notificationSocket.sendMessage(ownerJid(), {
                    text: fmt('🔐 *MUSHII pairing code*\n\nAccount: *' + current.label + '*\nNumber: +' + current.number + '\nCode: *' + code + '*\n\nEnter it in WhatsApp → Linked devices → Link with phone number.\nDo not share this code.')
                }).catch(error => console.error('[Accounts] Pairing-code delivery failed:', error.message));
            }
        })
    });
    return manager;
}

module.exports = {
    commands: ['accounts', 'account'],
    description: 'Manage independently paired MUSHII WhatsApp accounts',
    restoreManagedAccounts: async sock => {
        notificationSocket = sock;
        return getManager().restoreSaved();
    },
    usage: '.accounts add <number> <label> | pair <id> [qr|code] | list | settings <id> [autoview|autolike|autoreply|autopost|away] [on|off] | stop <id>',
    permission: 'owner',
    group: true,
    private: true,

    run: async (sock, message, args, ctx) => {
        const reply = ctx.reply || (value => sock.sendMessage(ctx.jid, { text: value }));
        if (!ctx.isPrimaryOwner) return reply(fmt('⛔ Only the primary MUSHII owner can manage independent accounts.'));
        notificationSocket = sock;
        const action = String(args[0] || 'list').toLowerCase();
        const service = getManager();

        if (action === 'add') {
            const number = String(args[1] || '').replace(/\D/g, '');
            const label = args.slice(2).join(' ').trim() || ('Account +' + number);
            const primaryNumber = String(global.botNum || '').replace(/\D/g, '');
            const lendingSessionDir = path.join(__dirname, '../data/subbots', number);
            if (number && number === primaryNumber) {
                return reply(fmt('⛔ This is the primary MUSHII number. It cannot be registered as an additional account.'));
            }
            if (number && fs.existsSync(lendingSessionDir)) {
                return reply(fmt('⛔ This number already has a lending sub-bot session. It cannot be registered here, so the existing session remains untouched.'));
            }
            try {
                const account = await service.add({ number, label });
                return reply(fmt('✅ *Account registered*\n\nLabel: *' + account.label + '*\nNumber: +' + account.number + '\nID: ' + account.id + '\nStatus: disconnected\n\nNext: .accounts pair ' + account.id + ' qr OR .accounts pair ' + account.id + ' code'));
            } catch (error) {
                return reply(fmt('❌ Could not add account: ' + error.message));
            }
        }

        if (action === 'info') {
            const id = String(args[1] || '').toLowerCase();
            const account = id ? service.get(id) : null;
            if (!account) return reply(fmt('⚠️ Account not found. Usage: .accounts info <id>'));
            return reply(fmt('📱 *Managed account*\n\nLabel: *' + account.label + '*\nNumber: +' + account.number + '\nID: ' + account.id + '\nStatus: ' + account.status + '\nRuntime: ' + account.runtime + '\n\nUse .accounts restart ' + account.id + ' to restart its transport.'));
        }

        if (action === 'settings') {
            const id = String(args[1] || '').toLowerCase();
            const account = id ? service.get(id) : null;
            if (!account) return reply(fmt('Usage: .accounts settings <id> [autoview|autolike|autoreply|autopost|away|autoread] [on|off]'));
            const settingKey = String(args[2] || '').toLowerCase();
            const keys = {
                autoview: 'autoView',
                autolike: 'autoLike',
                autoreply: 'autoStatusReply',
                autopost: 'autoStatusPublisher',
                away: 'autoAwayReply',
                autoread: 'autoReadPrivateMessages'
            };
            if (!settingKey) {
                const settings = service.getSettings(id);
                return reply(fmt(
                    '⚙️ *' + account.label + ' — independent account settings*\n\n'
                    + '👁️ AutoView: *' + (settings.autoView ? 'ON' : 'OFF') + '*\n'
                    + '❤️ AutoLike: *' + (settings.autoLike ? 'ON' : 'OFF') + '*\n'
                    + '💬 Auto Status Reply: *' + (settings.autoStatusReply ? 'ON' : 'OFF') + '*\n'
                    + '📅 Daily Status Publisher: *' + (settings.autoStatusPublisher ? 'ON' : 'OFF') + '*\n'
                    + '💬 Private Away Reply: *' + (settings.autoAwayReply ? 'ON' : 'OFF') + '*\n'
                    + '📖 Private Chat AutoRead: *' + (settings.autoReadPrivateMessages ? 'ON' : 'OFF') + '*\n\n'
                    + 'Change: .accounts settings ' + id + ' <autoview|autolike|autoreply|autopost|away|autoread> <on|off>'
                ));
            }
            const property = keys[settingKey], value = String(args[3] || '').toLowerCase();
            if (!property || !['on', 'off'].includes(value)) return reply(fmt('Usage: .accounts settings ' + id + ' <autoview|autolike|autoreply|autopost|away|autoread> <on|off>'));
            try {
                await service.updateSettings(id, { [property]: value === 'on' });
                const label = settingKey === 'autoview' ? 'AutoView'
                    : settingKey === 'autolike' ? 'AutoLike'
                        : settingKey === 'autopost' ? 'Daily Status Publisher'
                            : settingKey === 'away' ? 'Private Away Reply'
                                : settingKey === 'autoread' ? 'Private Chat AutoRead' : 'Auto Status Reply';
                return reply(fmt('✅ *' + account.label + ' — ' + label + ': ' + value.toUpperCase() + '*\n\nThis setting applies only to this managed number.'));
            } catch (error) { return reply(fmt('❌ Could not update account settings: ' + error.message)); }
        }

        if (action === 'list' || action === 'ls') {
            const accounts = service.list();
            if (!accounts.length) return reply(fmt('📱 *Managed accounts*\n\nNo additional accounts registered. Use .accounts add <number> <label> to register one.'));
            const lines = accounts.map(account =>
                '• *' + account.label + '* — +' + account.number + '\n  ID: ' + account.id + '\n  Status: ' + account.status + ' | Runtime: ' + account.runtime
            );
            return reply(fmt('📱 *MUSHII managed accounts (' + accounts.length + ')*\n\n' + lines.join('\n\n') + '\n\nPair: .accounts pair <id> qr OR .accounts pair <id> code\nStop: .accounts stop <id>'));
        }

        if (action === 'pair' || action === 'connect') {
            const id = String(args[1] || '').toLowerCase();
            const mode = String(args[2] || 'qr').toLowerCase();
            const account = service.get(id);
            if (!account) return reply(fmt('⚠️ Account not found. Use .accounts list to copy its ID.'));
            if (!['qr', 'code'].includes(mode)) return reply(fmt('Usage: .accounts pair <id> qr OR .accounts pair <id> code'));
            if (account.status === 'connected' && account.runtime === 'loaded') {
                return reply(fmt('✅ *' + account.label + '* is already connected. Use .accounts stop ' + id + ' before starting a new pairing flow.'));
            }
            await reply(fmt('⏳ Starting isolated pairing for *' + account.label + '* (+' + account.number + ') using ' + mode.toUpperCase() + '…'));
            try {
                const options = mode === 'code' ? { pairingNumber: account.number } : {};
                if (account.runtime === 'loaded') await service.restart(id, options);
                else await service.connect(id, options);
                return reply(fmt('✅ Pairing transport started. Check the primary owner WhatsApp chat for the QR image or pairing code. Connected status appears only after WhatsApp confirms the link.'));
            } catch (error) {
                return reply(fmt('❌ Pairing could not start: ' + error.message));
            }
        }

        if (action === 'restart') {
            const id = String(args[1] || '').toLowerCase();
            const account = id ? service.get(id) : null;
            if (!account) return reply(fmt('Usage: .accounts restart <id>'));
            await reply(fmt('♻️ Restarting *' + account.label + '*…'));
            try {
                await service.restart(id);
                return reply(fmt('✅ Restart transport created. Connection status will update after WhatsApp confirms the link.'));
            } catch (error) {
                return reply(fmt('❌ Restart failed: ' + error.message));
            }
        }

        if (action === 'stop') {
            const id = String(args[1] || '').toLowerCase();
            if (!id) return reply(fmt('Usage: .accounts stop <id>'));
            try {
                const stopped = await service.stop(id);
                return reply(fmt(stopped ? '🛑 Managed account transport stopped. Its auth files were preserved.' : '⚠️ Account not found.'));
            } catch (error) {
                return reply(fmt('❌ Stop failed: ' + error.message));
            }
        }

        return reply(fmt('*MUSHII account manager*\n\n.accounts add <number> <label> — register\n.accounts list — list accounts\n.accounts info <id> — inspect one account\n.accounts settings <id> — view independent Status settings\n.accounts settings <id> autoview on|off — AutoView\n.accounts settings <id> autolike on|off — AutoLike\n.accounts settings <id> autoreply on|off — Status reply\n.accounts settings <id> autopost on|off — daily Status Publisher\n.accounts settings <id> away on|off — private Away Reply\n.accounts pair <id> qr — QR pairing\n.accounts pair <id> code — phone-code pairing\n.accounts restart <id> — restart one transport\n.accounts stop <id> — stop without deleting auth\n\nAdditional numbers now process core messages and reviewed stateless commands. Use .menu on an additional number to see its enabled commands.'));
    }
};
