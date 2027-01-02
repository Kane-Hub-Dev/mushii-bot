#!/usr/bin/env node
'use strict';

const { createPasswordHash } = require('../lib/studio-web');

function readHidden(prompt) {
  return new Promise((resolve, reject) => {
    if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
      reject(new Error('Run this script in an interactive terminal so the password is not echoed.'));
      return;
    }
    let value = '';
    const stdin = process.stdin;
    const onData = chunk => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\u0003') { cleanup(); reject(new Error('Cancelled.')); return; }
        if (char === '\r' || char === '\n') { cleanup(); process.stdout.write('\n'); resolve(value); return; }
        if (char === '\u007f' || char === '\b') value = value.slice(0, -1);
        else if (char >= ' ' && char !== '\u007f') value += char;
      }
    };
    const cleanup = () => { stdin.off('data', onData); stdin.setRawMode(false); stdin.pause(); };
    process.stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}

(async () => {
  try {
    const first = await readHidden('New MUSHII Studio owner password (12+ characters): ');
    const second = await readHidden('Confirm owner password: ');
    if (first !== second) throw new Error('Passwords do not match.');
    process.stdout.write('\nSTUDIO_OWNER_PASSWORD_HASH=' + await createPasswordHash(first) + '\n');
    process.stdout.write('Copy the hash into your hosting provider’s server-side environment variables. Do not commit it.\n');
  } catch (error) {
    process.stderr.write('\n' + error.message + '\n');
    process.exitCode = 1;
  }
})();
