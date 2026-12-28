const { test } = require('node:test');
const assert = require('node:assert/strict');
const askTsserver = require('./ask-tsserver.js');
const { SOURCE } = require('../typescript-plugin/advanced-services');

const manifestWith = (dependencies) => ({ 'appsscript.json': JSON.stringify({ dependencies }) });
const EMPTY_MANIFEST = { 'appsscript.json': '{}' };

/**
 * The advanced-service warnings for a file, as "line:column Service".
 * @param {string} code content of the file
 * @param {Record<string, string>} files the other files in the folder, by path
 * @param {string} [name] name of the file that holds the code
 * @returns {Promise<string[]>}
 */
async function warnings(code, files, name = 'Code.js') {
  const diagnostics = await askTsserver({ [name]: code, ...files }, name, 'semanticDiagnosticsSync');
  return diagnostics
    .filter((diagnostic) => diagnostic.source === SOURCE)
    .map(({ start, text }) => `${start.line}:${start.offset} ${text.split(' ')[0]}`);
}

test('warns about an advanced service the manifest does not enable', async () => {
  const diagnostics = await askTsserver(
    { 'Code.js': 'Drive.Files.list();\n', ...EMPTY_MANIFEST },
    'Code.js',
    'semanticDiagnosticsSync'
  );
  assert.equal(
    diagnostics.find((diagnostic) => diagnostic.source === SOURCE).text,
    'Drive is an advanced service that appsscript.json does not enable, so this fails when the script runs.'
  );
});

test('warns about an advanced service the bundled types do not cover', async () => {
  const code = 'function send() {\n  Chat.Spaces.Messages.create({}, "spaces/1");\n}\n';
  assert.deepEqual(await warnings(code, EMPTY_MANIFEST), ['2:3 Chat']);
});

test('warns once for each service in a file', async () => {
  const code = 'Drive.Files.list();\nDrive.Files.get("id");\nGmail.Users.Labels.list("me");\n';
  assert.deepEqual(await warnings(code, EMPTY_MANIFEST), ['1:1 Drive', '3:1 Gmail']);
});

test('warns in strict TypeScript, where the service is written Drive!', async () => {
  assert.deepEqual(await warnings('Drive!.Files!.list();\n', EMPTY_MANIFEST, 'Code.ts'), ['1:1 Drive']);
});

test('accepts an advanced service the manifest enables', async () => {
  const manifest = manifestWith({ enabledAdvancedServices: [{ userSymbol: 'Drive', version: 'v3', serviceId: 'drive' }] });
  assert.deepEqual(await warnings('Drive.Files.list();\n', manifest), []);
});

test('accepts a library the manifest names like a service', async () => {
  const manifest = manifestWith({ libraries: [{ userSymbol: 'Chat', libraryId: 'abc', version: '1' }] });
  assert.deepEqual(await warnings('Chat.Spaces.list();\n', manifest), []);
});

test('accepts a name the code declares itself', async () => {
  const code = 'const Drive = { Files: { list() {} } };\nDrive.Files.list();\n';
  assert.deepEqual(await warnings(code, EMPTY_MANIFEST), []);
});

test('accepts a global that another file of the project defines', async () => {
  const files = { 'Tasks.js': 'const Tasks = { add() {} };\n', 'Chat.js': 'const Chat = { send() {} };\n' };
  const code = 'Tasks.add(1);\nChat.send("hello");\nnew Calendar.Widget();\n';
  assert.deepEqual(await warnings(code, { ...files, ...EMPTY_MANIFEST }), []);
});

test('accepts a guarded read', async () => {
  assert.deepEqual(await warnings('Drive?.Files.list();\n', EMPTY_MANIFEST), []);
});

test('stays quiet when no manifest covers the file', async () => {
  assert.deepEqual(await warnings('Drive.Files.list();\n', { '.clasp.json': '{}' }), []);
});
