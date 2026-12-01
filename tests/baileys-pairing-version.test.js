const assert = require('assert');
const fs = require('fs');
const path = require('path');

const entryPath = require.resolve('@whiskeysockets/baileys');
const packageRoot = path.resolve(path.dirname(entryPath), '..');
const packageInfo = JSON.parse(fs.readFileSync(path.join(packageRoot, 'package.json'), 'utf8'));
assert.strictEqual(packageInfo.name, 'baileys', 'the npm alias must match the package used in the supplied ZIP');
assert.strictEqual(packageInfo.version, '6.7.21', 'the pairing site must use the exact Baileys version from the supplied ZIP');

const source = fs.readFileSync(path.join(packageRoot, 'lib', 'Socket', 'socket.js'), 'utf8');
const start = source.indexOf('const requestPairingCode = async (phoneNumber, customPairingCode) => {');
const end = source.indexOf('async function generatePairingKey()', start);
assert.ok(start >= 0 && end > start, 'Baileys pairing request function should be present');
const pairingFunction = source.slice(start, end);
assert.ok(pairingFunction.includes('await sendNode({'), 'keep the ZIP version’s pairing request send behavior');
assert.ok(pairingFunction.includes('return authState.creds.pairingCode;'), 'return the generated code without waiting for WhatsApp IQ acknowledgement');
assert.ok(!pairingFunction.includes('await query({'), 'do not replace the ZIP’s fire-and-forget request with a blocking acknowledgement query');
assert.ok(pairingFunction.includes('content: getPlatformId(browser[1])'), 'preserve the platform helper used by stock Baileys 6.7.21');

console.log('Baileys ZIP-version pairing-flow tests passed.');
