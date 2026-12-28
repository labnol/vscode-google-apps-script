const { test } = require('node:test');
const assert = require('node:assert/strict');
const askTsserver = require('./ask-tsserver.js');

/**
 * What the TypeScript server says `SpreadsheetApp` is, in a folder that holds `files`.
 * @param {Record<string, string>} files content of each file to create, by path
 * @returns {Promise<string>}
 */
async function typeOfSpreadsheetApp(files) {
  const code = { 'Code.js': 'SpreadsheetApp.getActiveSheet();\n' };
  const reply = await askTsserver({ ...code, ...files }, 'Code.js', 'quickinfo', { line: 1, offset: 1 });
  return reply?.displayString ?? '';
}

const BUNDLED = /GoogleAppsScript\.Spreadsheet\.SpreadsheetApp/;

test('adds the Apps Script types to a folder with appsscript.json', async () => {
  assert.match(await typeOfSpreadsheetApp({ 'appsscript.json': '{}' }), BUNDLED);
});

test('adds the Apps Script types to a folder with .clasp.json', async () => {
  assert.match(await typeOfSpreadsheetApp({ '.clasp.json': '{}' }), BUNDLED);
});

test('adds the Apps Script types when the manifest is one folder down', async () => {
  assert.match(await typeOfSpreadsheetApp({ 'src/appsscript.json': '{}' }), BUNDLED);
});

test('leaves a folder without an Apps Script manifest alone', async () => {
  assert.equal(await typeOfSpreadsheetApp({}), 'any');
});

test("loads the project's own copy of the types in place of the bundled copy", async () => {
  const type = await typeOfSpreadsheetApp({
    'appsscript.json': '{}',
    'node_modules/@types/google-apps-script/index.d.ts': 'declare var SpreadsheetApp: { ownCopy: true };',
  });
  assert.match(type, /ownCopy/);
});
