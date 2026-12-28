const { test } = require('node:test');
const assert = require('node:assert/strict');
const enableService = require('../extension/advanced-services/enable-service.js');

const DRIVE = { userSymbol: 'Drive', version: 'v3', serviceId: 'drive' };
const GMAIL = { userSymbol: 'Gmail', version: 'v1', serviceId: 'gmail' };

test('adds the dependencies section when the manifest has none', () => {
  const manifest = JSON.parse(enableService('{ "timeZone": "Asia/Kolkata" }', DRIVE));
  assert.deepEqual(manifest, { timeZone: 'Asia/Kolkata', dependencies: { enabledAdvancedServices: [DRIVE] } });
});

test('keeps the services and libraries the manifest already has', () => {
  const before = { dependencies: { libraries: [{ userSymbol: 'Lib' }], enabledAdvancedServices: [DRIVE] } };
  const manifest = JSON.parse(enableService(JSON.stringify(before), GMAIL));
  assert.deepEqual(manifest.dependencies, { libraries: [{ userSymbol: 'Lib' }], enabledAdvancedServices: [DRIVE, GMAIL] });
});

test('leaves a manifest that already enables the service unchanged', () => {
  const before = JSON.stringify({ dependencies: { enabledAdvancedServices: [DRIVE] } });
  assert.equal(enableService(before, DRIVE), before);
});

test("keeps the manifest's indentation, and uses two spaces when it has none", () => {
  assert.equal(enableService('{\n\t"timeZone": "Asia/Kolkata"\n}\n', DRIVE).split('\n')[1], '\t"timeZone": "Asia/Kolkata",');
  assert.equal(enableService('{}', DRIVE).split('\n')[1], '  "dependencies": {');
  assert.ok(enableService('{}', DRIVE).endsWith('}\n'));
});

test('throws on a manifest that is not valid JSON', () => {
  assert.throws(() => enableService('{ "timeZone": ', DRIVE), SyntaxError);
});
