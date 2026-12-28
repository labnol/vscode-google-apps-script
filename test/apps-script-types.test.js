const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const EXTENSION = path.join(__dirname, '..');
const TSSERVER = require.resolve('typescript/lib/tsserver.js');

/**
 * Open Code.js in a new folder that also holds `files`, with the plugin loaded
 * the way VS Code loads it, and return what tsserver says `SpreadsheetApp` is.
 * @param {Record<string, string>} files content of each file to create, by path
 * @returns {Promise<string>}
 */
function typeOfSpreadsheetApp(files) {
  const folder = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'apps-script-')));
  const file = path.join(folder, 'Code.js');
  fs.writeFileSync(file, 'SpreadsheetApp.getActiveSheet();\n');
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(folder, name)), { recursive: true });
    fs.writeFileSync(path.join(folder, name), content);
  }

  const server = spawn(process.execPath, [
    TSSERVER,
    '--globalPlugins',
    'apps-script-types-plugin',
    '--pluginProbeLocations',
    EXTENSION,
    '--disableAutomaticTypingAcquisition',
  ]);
  const send = (seq, command, args) =>
    server.stdin.write(`${JSON.stringify({ seq, type: 'request', command, arguments: args })}\n`);
  send(1, 'open', { file, projectRootPath: folder });
  send(2, 'quickinfo', { file, line: 1, offset: 1 });

  return new Promise((resolve, reject) => {
    let output = '';
    server.on('error', reject);
    server.stdout.on('data', (chunk) => {
      output += chunk;
      const reply = output
        .split(/\r?\n/)
        .slice(0, -1)
        .filter((line) => line.startsWith('{'))
        .map((line) => JSON.parse(line))
        .find((message) => message.request_seq === 2);
      if (!reply) return;
      server.kill();
      fs.rmSync(folder, { recursive: true });
      resolve(reply.body?.displayString ?? '');
    });
  });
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
