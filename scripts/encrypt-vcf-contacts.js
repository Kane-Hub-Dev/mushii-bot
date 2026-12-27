'use strict';

// Run locally from the MUSHII repository. This script performs no network
// operations and only writes an AES-256-GCM encrypted JSON envelope.
const fs = require('node:fs');
const path = require('node:path');
const { parseVCardContacts } = require('../lib/vcard-contacts');
const { encodePhoneNumbers } = require('../lib/encrypted-contacts');

const repoRoot = path.resolve(__dirname, '..');
const inputPath = process.argv[2];
const outputPath = process.argv[3]
    ? path.resolve(process.argv[3])
    : path.join(repoRoot, 'assets', 'private', 'status-contacts.enc.json');

function main() {
    if (!inputPath) {
        process.stderr.write('Usage: node scripts/encrypt-vcf-contacts.js "C:\\path\\contacts.vcf" [output.enc.json]\n');
        process.exitCode = 2;
        return;
    }

    try {
        const resolvedInputPath = path.resolve(inputPath);
        const samePath = process.platform === 'win32'
            ? resolvedInputPath.toLowerCase() === outputPath.toLowerCase()
            : resolvedInputPath === outputPath;
        if (samePath) {
            throw new Error('Input and output paths must be different.');
        }

        // The VCF is read locally. No VCF, names, or other fields are copied,
        // uploaded, logged, or written to an intermediate file.
        const input = fs.readFileSync(resolvedInputPath);
        const parsed = parseVCardContacts(input);
        const encrypted = encodePhoneNumbers(parsed.numbers);
        const serialized = JSON.stringify(encrypted.envelope, null, 2) + '\n';

        fs.mkdirSync(path.dirname(outputPath), { recursive: true });
        const temporaryPath = `${outputPath}.${process.pid}.${Date.now()}.tmp`;
        try {
            fs.writeFileSync(temporaryPath, serialized, {
                encoding: 'utf8',
                mode: 0o600,
                flag: 'wx',
            });
            fs.renameSync(temporaryPath, outputPath);
        } finally {
            try { fs.rmSync(temporaryPath, { force: true }); } catch {}
        }

        process.stdout.write('\nMUSHII contact encryption completed.\n');
        process.stdout.write(`VCF cards scanned: ${parsed.cards}\n`);
        process.stdout.write(`Unique valid phone numbers encrypted: ${encrypted.count}\n`);
        process.stdout.write(`Invalid phone fields skipped: ${parsed.skipped}\n`);
        process.stdout.write('Encrypted file saved successfully.\n\n');
        process.stdout.write('ONE-TIME ENCRYPTION KEY — copy it directly into Enzonic private environment variables. Do not commit or share it:\n');
        process.stdout.write(`${encrypted.keyHex}\n\n`);
        process.stdout.write('The key was not written to disk. Keep a secure backup; it cannot be recovered from the encrypted file.\n');
    } catch {
        process.stderr.write('Encryption failed. Check that the local VCF and output folder are accessible, and that the VCF contains valid phone numbers. No contact details were printed.\n');
        process.exitCode = 1;
    }
}

if (require.main === module) main();
