'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { dlBuffer } = require('../lib/dlmedia');
const publisher = require('../lib/auto-status-publisher');
const { parseVCardContacts } = require('../lib/vcard-contacts');
const { MAX_VCARD_BYTES } = require('../lib/auto-status-publisher');
const { createContactVerifier } = require('../lib/contact-verifier');

const contactVerifier = createContactVerifier({
    filePath: path.join(__dirname, '..', 'data', 'private', 'contacts-verification.json'),
});

// Private upload location on Enzonic; never copied into the GitHub repository.
const SERVER_VCF_PATH = path.join(__dirname, '..', 'data', 'private', 'contacts.vcf');

const { unwrapMessageContent } = require('../lib/message-utils');

function getDocumentMessage(message) {
    const content = unwrapMessageContent(message?.message);
    if (content?.documentMessage) return content.documentMessage;
    const quotedRaw = content?.extendedTextMessage?.contextInfo?.quotedMessage
        || content?.imageMessage?.contextInfo?.quotedMessage
        || content?.videoMessage?.contextInfo?.quotedMessage;
    const quoted = unwrapMessageContent(quotedRaw);
    return quoted?.documentMessage || null;
}

function getVideoMessage(message) {
    const content = message?.message || {};
    if (content.videoMessage) return content.videoMessage;
    const quoted = content.extendedTextMessage?.contextInfo?.quotedMessage
        || content.ephemeralMessage?.message?.extendedTextMessage?.contextInfo?.quotedMessage
        || content.viewOnceMessage?.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    return quoted?.videoMessage || null;
}

module.exports = {
    commands: ['autopost', 'autostatuspost'],
    description: 'Schedule daily video and rotating text WhatsApp statuses',
    usage: '.autopost video | text add <message> | time video/text HH:MM',
    permission: 'owner',
    group: false,
    private: true,

    run: async (sock, message, args, ctx) => {
        const send = typeof ctx.safeSend === 'function'
            ? (content, opts) => ctx.safeSend(content, opts)
            : (content, opts) => sock.sendMessage(ctx.jid || ctx.sender || message.key.remoteJid, content, opts);
        const reply = text => send({ text, contextInfo: ctx.contextInfo || {} }, { quoted: message });
        const state = publisher.getState();
        const section = (args[0] || 'status').toLowerCase();
        const action = (args[1] || '').toLowerCase();

        if (section === 'status' || section === 'help') {
            return reply([
                '🌱 *MUSHII Auto Status Publisher*',
                '',
                '📹 *Daily video:* ' + (state.videoEnabled && state.videoReady ? 'ON' : 'OFF') + ' — ' + state.videoTime + ' Kigali time' + (state.videoSource === 'fixed asset' ? ' (fixed project file)' : ''),
                '📝 *Today Action text:* ' + (state.textEnabled && state.texts.length ? 'ON' : 'OFF') + ' — ' + state.textTime + ' Kigali time',
                '💬 *Saved text messages:* ' + state.texts.length,
                '👥 *Imported VCF contacts:* ' + state.importedContacts,
                '🕒 *Timezone:* Africa/Kigali',
                '',
                '*Setup commands:*',
                '• Fixed video: add assets/auto-status/daily-video.mp4 to the project. It auto-enables and posts daily without a command.',
                '• Optional: reply to a video with .autopost video to save it under app data instead.',
                '• .autopost text add <message> — add a message to the Today Action rotation.',
                '• Upload data/private/contacts.vcf in Enzonic, preview with .autopost contacts preview-server, then import with .autopost contacts import-server.',
                '• Send/reply to a .vcf document with .autopost contacts import — import numbers privately.',
                '• .autopost contacts verify [1-200] — check the next batch for WhatsApp accounts; repeat to continue.',
                '• .autopost contacts verify status/reset — view progress or restart verification.',
                '• .autopost contacts status/clear — view or clear imported numbers.',
                '• .autopost time video 06:00 — change video posting time.',
                '• .autopost time text 11:00 — change text posting time.',
                '',
                '*Controls:*',
                '• .autopost video on/off',
                '• .autopost text on/off',
                '• .autopost text list/clear',
                '• .autopost video clear — remove the saved video.',
                '• .autopost test video/text — publish one immediately.',
                '• .autopost — show this panel.',
                '',
                'Video and text are separate daily Status posts. Scheduled posts resume after reconnect without repeating a post already recorded for that day.'
            ].join('\n'));
        }

        if (section === 'contacts') {
            if (action === 'verify') {
                const imported = global.mushiiImportedStatusContacts instanceof Set
                    ? [...global.mushiiImportedStatusContacts]
                    : [];

                if (args[2] === 'status') {
                    const status = contactVerifier.getStatus(imported);
                    return reply(
                        '🔎 *WhatsApp contact verification*\n' +
                        'Total imported numbers: *' + status.total + '*\n' +
                        'Checked so far: *' + status.checked + '*\n' +
                        'WhatsApp accounts found: *' + status.whatsapp + '*\n' +
                        'Not returned by WhatsApp directory: *' + status.notFound + '*\n' +
                        'Still unchecked: *' + status.remaining + '*\n' +
                        'State: *' + (status.complete ? 'COMPLETE' : 'IN PROGRESS') + '*'
                    );
                }

                if (args[2] === 'reset') {
                    const status = contactVerifier.reset(imported);
                    return reply(
                        '↩️ Verification progress reset. No imported contacts were deleted.\n' +
                        'Numbers ready to check: *' + status.total + '*'
                    );
                }

                if (imported.length === 0) {
                    return reply('❌ No imported VCF contacts are loaded. Run .autopost contacts status first.');
                }

                const batchSize = args[2] === undefined
                    ? contactVerifier.DEFAULT_BATCH_SIZE
                    : Number(args[2]);
                try {
                    const result = await contactVerifier.verifyNext(sock, imported, batchSize);
                    if (result.processed === 0 && result.complete) {
                        return reply(
                            '✅ Verification is already complete.\n' +
                            'Total checked: *' + result.checked + '*\n' +
                            'WhatsApp accounts found: *' + result.whatsapp + '*\n' +
                            'Not returned by WhatsApp directory: *' + result.notFound + '*'
                        );
                    }
                    return reply(
                        '🔎 *WhatsApp verification batch complete*\n' +
                        'Checked in this batch: *' + result.processed + '*\n' +
                        'Total checked: *' + result.checked + ' / ' + result.total + '*\n' +
                        'WhatsApp accounts found: *' + result.whatsapp + '*\n' +
                        'Not returned by WhatsApp directory: *' + result.notFound + '*\n' +
                        'New LID mappings cached: *' + result.mapped + '*\n' +
                        'Still unchecked: *' + result.remaining + '*\n\n' +
                        (result.complete
                            ? '✅ *Verification complete.*'
                            : 'Send *.autopost contacts verify ' + batchSize + '* again to check the next batch.') +
                        '\n\nNumbers not returned by the directory are not confirmed WhatsApp accounts; this is not proof that a number can never register.'
                    );
                } catch (error) {
                    return reply('❌ Contact verification stopped without advancing progress: ' + error.message);
                }
            }

            if (action === 'preview-server') {
                try {
                    const stat = fs.statSync(SERVER_VCF_PATH);
                    if (!stat.isFile()) {
                        return reply('❌ The server VCF path is not a regular file. Expected data/private/contacts.vcf.');
                    }
                    if (stat.size <= 0) {
                        return reply('❌ The uploaded VCF file is empty.');
                    }
                    if (stat.size > MAX_VCARD_BYTES) {
                        return reply('❌ VCF file is too large. Maximum supported size is 3 MB.');
                    }

                    const parsed = parseVCardContacts(fs.readFileSync(SERVER_VCF_PATH));
                    if (parsed.numbers.length === 0) {
                        return reply('❌ No valid phone numbers were found in data/private/contacts.vcf.');
                    }

                    const preview = publisher.previewContacts(parsed.numbers);
                    const limitStatus = preview.exceedsLimit
                        ? '⚠️ *This import exceeds the safety limit. No contacts were imported.*'
                        : '✅ *This import is within the safety limit.* Run .autopost contacts import-server to save it.';
                    return reply(
                        '📇 *Server VCF preview — nothing imported*\n' +
                        'VCF cards read: *' + parsed.cards + '*\n' +
                        'Unique valid numbers in file: *' + preview.valid + '*\n' +
                        'Already stored in MUSHII: *' + (preview.valid - preview.added) + '*\n' +
                        'New numbers to add: *' + preview.added + '*\n' +
                        'Current imported total: *' + preview.total + '*\n' +
                        'Projected total: *' + preview.projectedTotal + ' / ' + preview.limit + '*\n' +
                        'Invalid phone fields skipped: *' + parsed.skipped + '*\n\n' +
                        limitStatus
                    );
                } catch (error) {
                    if (error.code === 'ENOENT') {
                        return reply('❌ VCF file not found. Expected data/private/contacts.vcf in Enzonic File Manager.');
                    }
                    return reply('❌ Could not preview the server VCF: ' + error.message);
                }
            }

            if (['import-server', 'import-file', 'server'].includes(action)) {
                try {
                    const stat = fs.statSync(SERVER_VCF_PATH);
                    if (!stat.isFile()) {
                        return reply('❌ The server VCF path is not a regular file. Expected data/private/contacts.vcf.');
                    }
                    if (stat.size <= 0) {
                        return reply('❌ The uploaded VCF file is empty.');
                    }
                    if (stat.size > MAX_VCARD_BYTES) {
                        return reply('❌ VCF file is too large. Maximum supported size is 3 MB.');
                    }

                    const buffer = fs.readFileSync(SERVER_VCF_PATH);
                    const parsed = parseVCardContacts(buffer);
                    if (parsed.numbers.length === 0) {
                        return reply('❌ No valid phone numbers were found in data/private/contacts.vcf. Rwanda local numbers like 078XXXXXXX and international numbers like +25078XXXXXXX are supported.');
                    }

                    const result = publisher.importContacts(parsed.numbers);
                    const ignored = parsed.numbers.length - result.added;
                    return reply(
                        '✅ *Server VCF import complete*\n' +
                        'VCF cards read: *' + parsed.cards + '*\n' +
                        'Unique valid numbers found: *' + parsed.unique + '*\n' +
                        'New numbers added: *' + result.added + '*\n' +
                        'Total imported in MUSHII: *' + result.total + '*\n' +
                        'Duplicates already stored: *' + ignored + '*\n' +
                        'Invalid phone fields skipped: *' + parsed.skipped + '*\n\n' +
                        'Only normalized phone numbers are saved in MUSHII data; contact names are not imported. Numbers will enter the Status audience only when a verified WhatsApp LID mapping exists. The original VCF remains in Enzonic data/private/contacts.vcf.'
                    );
                } catch (error) {
                    if (error.code === 'ENOENT') {
                        return reply('❌ VCF file not found. Upload it in Enzonic File Manager to data/private/contacts.vcf, then run .autopost contacts import-server.');
                    }
                    return reply('❌ Could not import the server VCF: ' + error.message);
                }
            }

            if (action === 'status' || !action) {
                const current = publisher.getState();
                const imported = global.mushiiImportedStatusContacts instanceof Set
                    ? [...global.mushiiImportedStatusContacts]
                    : [];
                const verification = contactVerifier.getStatus(imported);
                delete global.mushiiStatusAudienceStats;

                let previewError = null;
                try {
                    // Build the exact current recipient list without publishing a Status.
                    await publisher.getStatusJidList(sock, { allowLiveLookup: false });
                } catch (error) {
                    previewError = error;
                }

                const audience = global.mushiiStatusAudienceStats || null;
                const ready = audience ? audience.importedReady : 0;
                const unresolved = audience ? audience.importedUnresolved : current.importedContacts;
                const plannedRecipients = audience ? audience.audienceRecipients : 'Unavailable';
                const addressLabel = audience?.addressingMode === 'LID'
                    ? 'LID mapping'
                    : audience?.addressingMode === 'phone'
                        ? 'phone-number addressing'
                        : 'not available';

                const lines = [
                    '👥 *MUSHII contacts and Status audience preview*',
                    'Imported from VCF: *' + current.importedContacts + '*',
                    'Verified by WhatsApp directory: *' + verification.whatsapp + '*',
                    'Not returned by directory: *' + verification.notFound + '*',
                    'Received from WhatsApp sync: *' + (audience?.syncedContacts ?? (global.mushiiStatusContacts instanceof Set ? global.mushiiStatusContacts.size : 0)) + '*',
                    'Imported numbers with usable recipient address: *' + ready + ' / ' + current.importedContacts + '*',
                    'Imported numbers not currently resolvable: *' + unresolved + '*',
                    'Addressing method: *' + addressLabel + '*',
                    'Currently resolvable cached Status recipients (excluding your account): *' + plannedRecipients + '*',
                    '',
                    'Directory verification and recipient mapping are different checks. Numbers not returned by the directory are not proven permanently inactive.',
                    'This is a fast cache-only preview. No Status was sent; the live publisher may resolve some additional WhatsApp-synced contacts at posting time. Contacts remain private in server data.'
                ];
                if (previewError && !audience) {
                    lines.push('', 'Audience preview unavailable: ' + previewError.message);
                }
                return reply(lines.join('\n'));
            }
            if (action === 'clear' || action === 'remove') {
                const cleared = publisher.clearImportedContacts();
                return reply('🗑️ Cleared imported VCF numbers. Total imported: ' + cleared.total + '. WhatsApp-synced contacts were not changed.');
            }
            if (action === 'import') {
                const document = getDocumentMessage(message);
                if (!document) {
                    return reply('📇 Send a .vcf file as a WhatsApp document with caption *.autopost contacts import*, or reply to the VCF document with *.autopost contacts import*.');
                }
                const fileName = String(document.fileName || '').toLowerCase();
                const mimeType = String(document.mimetype || '').toLowerCase();
                if (!fileName.endsWith('.vcf') && !['text/vcard', 'text/x-vcard', 'text/directory'].includes(mimeType)) {
                    return reply('❌ That document does not look like a VCF contact file. Please send a .vcf file as a document.');
                }
                if (Number(document.fileLength) > MAX_VCARD_BYTES) {
                    return reply('❌ VCF file is too large. Maximum supported size is 3 MB.');
                }
                try {
                    const buffer = await dlBuffer(document, 'document');
                    if (buffer.length > MAX_VCARD_BYTES) {
                        return reply('❌ VCF file is too large. Maximum supported size is 3 MB.');
                    }
                    const parsed = parseVCardContacts(buffer);
                    if (parsed.numbers.length === 0) {
                        return reply('❌ No valid phone numbers found in that VCF. Rwanda local numbers like 078XXXXXXX and international numbers like +25078XXXXXXX are supported.');
                    }
                    const result = publisher.importContacts(parsed.numbers);
                    return reply('✅ *VCF import complete*\nNew numbers added: *' + result.added + '*\nTotal imported: *' + result.total + '*\nDuplicate numbers ignored: *' + (parsed.numbers.length - result.added) + '*\nInvalid phone fields skipped: *' + parsed.skipped + '*\n\nMUSHII will use imported numbers only when WhatsApp/Baileys can resolve them to valid Status recipient IDs. Existing synced contacts and your WhatsApp session were not changed.');
                } catch (error) {
                    return reply('❌ Could not import the VCF: ' + error.message);
                }
            }
            return reply('Usage: .autopost contacts preview-server | import-server | import | verify [1-200] | verify status/reset | status | clear');
        }

        if (section === 'video') {
            if (action === 'on' || action === 'off') {
                try {
                    publisher.setEnabled('video', action === 'on');
                    return reply('✅ Daily video status is now ' + action.toUpperCase() + '.');
                } catch (error) {
                    return reply('❌ ' + error.message);
                }
            }
            if (action === 'clear' || action === 'remove') {
                if (publisher.getState().videoSource === 'fixed asset') {
                    return reply('📹 The fixed video is part of the project. Remove assets/auto-status/daily-video.mp4 from the repository to stop automatic posting.');
                }
                publisher.removeVideo();
                return reply('🗑️ Saved daily video removed. Automatic video posting is OFF.');
            }

            const videoMessage = getVideoMessage(message);
            if (!videoMessage) {
                return reply('📹 Reply to a WhatsApp video with .autopost video (or send a video with that caption). I will save it for the daily status.');
            }

            try {
                const buffer = await dlBuffer(videoMessage, 'video');
                const saved = publisher.saveVideo(buffer);
                return reply('✅ Daily video saved (' + (saved.bytes / 1024 / 1024).toFixed(1) + ' MB). It is enabled and scheduled for ' + publisher.getState().videoTime + ' Kigali time.');
            } catch (error) {
                return reply('❌ Could not save the video: ' + error.message);
            }
        }

        if (section === 'text') {
            if (action === 'add') {
                const text = args.slice(2).join(' ').trim();
                try {
                    const updated = publisher.addText(text);
                    return reply('✅ Added to the Today Action text rotation. There are now ' + updated.texts.length + ' saved message(s).');
                } catch (error) {
                    return reply('❌ ' + error.message);
                }
            }
            if (action === 'on' || action === 'off') {
                try {
                    publisher.setEnabled('text', action === 'on');
                    return reply('✅ Today Action text status is now ' + action.toUpperCase() + '.');
                } catch (error) {
                    return reply('❌ ' + error.message);
                }
            }
            if (action === 'clear' || action === 'remove') {
                publisher.clearTexts();
                return reply('🗑️ All saved Today Action text messages were removed. Automatic text posting is OFF.');
            }
            if (action === 'list') {
                const current = publisher.getState();
                if (!current.texts.length) return reply('No Today Action text messages saved yet. Use .autopost text add <message>.');
                return reply('*Saved Today Action texts:*\n' + current.texts.map((value, index) => (index + 1) + '. ' + value).join('\n'));
            }
            return reply('📝 Usage: .autopost text add <message>\nYou can add multiple messages; MUSHII rotates them each day at 11:00.');
        }

        if (section === 'time') {
            const kind = (args[1] || '').toLowerCase();
            const value = args[2] || '';
            try {
                publisher.setTime(kind, value);
                return reply('⏰ ' + kind + ' status time set to ' + value + ' Africa/Kigali.');
            } catch (error) {
                return reply('❌ ' + error.message + '\nUsage: .autopost time video 06:00 or .autopost time text 11:00.');
            }
        }

        if (section === 'views' || section === 'viewers') {
            const stats = publisher.getStatusViewStats();
            if (!stats) {
                return reply('👁️ No WhatsApp Status viewer receipts have reached MUSHII yet. A viewer must open the Status with their own Read receipts enabled for WhatsApp to report the view.');
            }
            const postedAt = new Date(stats.sentAt).toLocaleString('en-GB', { timeZone: 'Africa/Kigali' });
            return reply('👁️ *Latest ' + stats.kind + ' Status views*\nConfirmed viewer receipts received by MUSHII: *' + stats.viewerCount + '*\nPosted: ' + postedAt + ' (Africa/Kigali)\n\nOnly viewers whose Read receipts are enabled can be reported by WhatsApp.');
        }

        if (section === 'test') {
            const kind = action;
            try {
                const result = await publisher.postNow(kind, sock);
                const syncedContacts = Math.max(0, result.recipientCount - 1);
                const unresolved = Number(global.mushiiStatusUnresolvedContacts) || 0;
                const audienceNote = unresolved > 0
                    ? '\n⚠️ ' + unresolved + ' synced contact(s) still have no LID mapping. This list is not your full phone address book.'
                    : '';
                return reply('✅ WhatsApp acknowledged the test ' + kind + ' Status. Audience: ' + syncedContacts + ' synced contact(s) + your account.' + audienceNote + '\nCheck Updates → My Status.');
            } catch (error) {
                return reply('❌ ' + error.message);
            }
        }

        return reply('Unknown option. Send .autopost to see the setup and control commands.');
    },
};
