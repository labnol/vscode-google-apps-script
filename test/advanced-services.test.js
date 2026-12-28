const { test } = require('node:test');
const assert = require('node:assert/strict');
const ask = require('./tsserver.js');

const DRIVE_ENABLED = JSON.stringify({
  dependencies: { enabledAdvancedServices: [{ userSymbol: 'Drive', version: 'v3', serviceId: 'drive' }] },
});

/**
 * The advanced-service warnings for Code.js, as "line:column message".
 * @param {string} code content of Code.js
 * @param {Record<string, string>} files the other files in the folder, by path
 * @returns {Promise<string[]>}
 */
async function warnings(code, files) {
  const diagnostics = await ask({ 'Code.js': code, ...files }, 'Code.js', 'semanticDiagnosticsSync');
  return diagnostics
    .filter((diagnostic) => diagnostic.source === 'apps-script')
    .map(({ start, text }) => `${start.line}:${start.offset} ${text}`);
}

test('warns about an advanced service the manifest does not enable', async () => {
  assert.deepEqual(await warnings('Drive.Files.list();\n', { 'appsscript.json': '{}' }), [
    '1:1 Drive is an advanced service that appsscript.json does not enable, so this fails when the script runs.',
  ]);
});

test('warns about an advanced service the bundled types do not cover', async () => {
  const found = await warnings('function send() {\n  Chat.Spaces.Messages.create({}, "spaces/1");\n}\n', {
    'appsscript.json': '{}',
  });
  assert.match(found.join(), /^2:3 Chat is an advanced service/);
});

test('warns once for each service in a file', async () => {
  const code = 'Drive.Files.list();\nDrive.Files.get("id");\nGmail.Users.Labels.list("me");\n';
  const found = await warnings(code, { 'appsscript.json': '{}' });
  assert.deepEqual(
    found.map((warning) => warning.split(' ').slice(0, 2).join(' ')),
    ['1:1 Drive', '3:1 Gmail']
  );
});

test('accepts an advanced service the manifest enables', async () => {
  assert.deepEqual(await warnings('Drive.Files.list();\n', { 'appsscript.json': DRIVE_ENABLED }), []);
});

test('accepts a name the code declares itself', async () => {
  const code = 'const Drive = { Files: { list() {} } };\nDrive.Files.list();\n';
  assert.deepEqual(await warnings(code, { 'appsscript.json': '{}' }), []);
});

test('stays quiet when no manifest covers the file', async () => {
  assert.deepEqual(await warnings('Drive.Files.list();\n', { '.clasp.json': '{}' }), []);
});
