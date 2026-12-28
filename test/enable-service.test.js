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

test('writes two-space JSON that ends with a newline', () => {
  assert.equal(enableService('{}', DRIVE).split('\n')[1], '  "dependencies": {');
  assert.ok(enableService('{}', DRIVE).endsWith('}\n'));
});
