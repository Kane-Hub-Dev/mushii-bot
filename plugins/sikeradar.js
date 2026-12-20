'use strict';

const { fmt } = require('../lib/theme');
const { isPrimaryOwnerContext } = require('../lib/socket-authorization');
const { getDefaultRadar } = require('../lib/sike-discovery-radar');

module.exports = {
  commands: ['sikeradar'],
  description: 'Check or run SIKE daily creator-intelligence email',
  usage: '.sikeradar status | run',
  permission: 'owner',
  group: true,
  private: true,
  run: async (sock, message, args, ctx) => {
    const { jid, contextInfo } = ctx;
    const send = text => sock.sendMessage(jid, { text: fmt(text), contextInfo }, { quoted: message });

    if (!isPrimaryOwnerContext(ctx)) {
      return send('Only the primary MUSHII owner can control SIKE Discovery Radar.');
    }

    const action = String(args[0] || 'status').toLowerCase();
    const radar = getDefaultRadar();

    if (action === 'status') {
      const s = radar.getStatus();
      return send(
        '*SIKE DISCOVERY RADAR*\n\n' +
        'Scheduler: ' + (s.enabled ? 'ON' : 'OFF') + '\n' +
        'Ready: ' + (s.ready ? 'YES' : 'NO') + '\n' +
        'Daily time: ' + s.runTime + ' (' + s.timeZone + ')\n' +
        'Email: ' + (s.emailConfigured ? 'configured' : 'not configured') + '\n' +
        'Gemini: ' + (s.aiConfigured ? 'configured' : 'not configured') + '\n' +
        'Last sent: ' + (s.lastSentLocalDate || 'Never') + '\n' +
        'Last success: ' + (s.lastSuccessAt || 'Never') + '\n' +
        (s.lastError ? 'Last error: ' + s.lastError + '\n' : '') +
        '\nUse *.sikeradar run* to test the report.'
      );
    }

    if (action === 'run') {
      await send('SIKE Radar is collecting fresh stories, editing discoveries and GitHub resources. I will send the result here when the email attempt finishes.');
      radar.runNow().then(result => {
        const text = result.ok
          ? 'SIKE Radar email sent. Selected discoveries: ' + result.selected + '. Research sources: ' + result.sources + '.'
          : 'SIKE Radar could not send the email: ' + result.message;
        return sock.sendMessage(jid, { text: fmt(text) });
      }).catch(() => sock.sendMessage(jid, { text: 'SIKE Radar encountered an unexpected error. Check the server log.' }));
      return;
    }

    return send(
      '*SIKE DISCOVERY RADAR*\n\n' +
      '*.sikeradar status* — View scheduler and setup\n' +
      '*.sikeradar run* — Research now and send an email'
    );
  }
};
