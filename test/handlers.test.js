const { test } = require('node:test');
const assert = require('node:assert/strict');
const ask = require('./ask-tsserver.js');
const { CODE, STARTER_CODE, suggestedName } = require('../typescript-plugin/handlers/diagnostic.js');

const project = { 'appsscript.json': '{}', 'Email.gs': 'function sendEmails() {}\n' };
const menu = "SpreadsheetApp.getUi().createMenu('Mail')";
const action = 'CardService.newAction()';

async function warnings(code, files = project, file = 'Code.js') {
  const results = await ask({ ...files, [file]: code }, file, 'semanticDiagnosticsSync');
  return results.filter((d) => [CODE, STARTER_CODE].includes(d.code));
}

async function atCursor(code, command, files = project, file = 'Code.js') {
  const offset = code.indexOf('|') + 1;
  return ask({ ...files, [file]: code.replace('|', '') }, file, command, { line: 1, offset });
}

test('checks only handler names on menus, triggers and card actions, keeping the quotes outside the fix', async () => {
  const code = [
    `const menu = ${menu};`,
    "menu.addItem('Send', 'sendEmals').addItem('More', 'sendEmails');",
    'ScriptApp.newTrigger("dailyJob");',
    'const action = CardService.newAction();',
    "action.setFunctionName('showCard');",
  ];
  const results = await warnings(code.join('\n'));
  assert.deepEqual(
    results.map(({ start, end }) => code[start.line - 1].slice(start.offset - 1, end.offset - 1)),
    ['sendEmals', 'dailyJob', 'showCard']
  );
  assert.equal(suggestedName(results[0].text), 'sendEmails');
  assert.equal(suggestedName(results[1].text), undefined);
});

test('skips dynamic names, methods, libraries and unrelated APIs with the same method names', async () => {
  const code = [
    "ScriptApp.newTrigger('Jobs.run');",
    "ScriptApp.newTrigger('Lib.run');",
    'ScriptApp.newTrigger(handler);',
    "ScriptApp.newTrigger('send' + suffix);",
    'ScriptApp.newTrigger(`send${suffix}`);',
    "CardService.newSelectionInput().addItem('Label', 'value', true);",
    'const custom = { addItem(a, b) {}, newTrigger(a) {}, setFunctionName(a) {} };',
    "custom.addItem('Caption', 'id'); custom.newTrigger('name'); custom.setFunctionName('test');",
  ];
  assert.deepEqual(await warnings(code.join('\n')), []);
});

test('suggests top-level functions from unopened files and replaces only the callback string contents', async () => {
  const files = {
    ...project,
    'Jobs.js': 'const job = () => {}; var email = function() {}; function outer() { function inner() {} }',
    'dist/Code.js': 'function generated() {}',
    'Jobs.test.js': 'function testHelper() {}',
    'node_modules/vendor/index.js': 'function dependency() {}',
    'other/.clasp.json': '{}',
    'other/Code.js': 'function unrelated() {}',
  };
  const code = `${menu}.addItem('Send', 'se|nd');`;
  const { entries } = await atCursor(code, 'completionInfo', files);
  assert.deepEqual(entries.map((e) => e.name).sort(), ['email', 'job', 'outer', 'sendEmails']);
  const { start, end } = entries[0].replacementSpan;
  assert.equal(code.replace('|', '').slice(start.offset - 1, end.offset - 1), 'send');
});

test('completes an empty string in a card action in TypeScript', async () => {
  const result = await atCursor(`${action}.setFunctionName('|')`, 'completionInfo', project, 'Code.ts');
  assert.deepEqual(
    result.entries.map((e) => e.name),
    ['sendEmails']
  );
});

test('jumps from a trigger to an unopened .gs file even with only a clasp config', async () => {
  const files = { '.clasp.json': '{}', 'Jobs.gs': '\nfunction dailyJob() {}' };
  const result = await atCursor("ScriptApp.newTrigger('daily|Job')", 'definitionAndBoundSpan', files, 'Main.gs');
  assert.equal(result.definitions.length, 1);
  assert.match(result.definitions[0].file, /\/Jobs.gs$/);
  assert.deepEqual(result.definitions[0].start, { line: 2, offset: 10 });
});

test('only checks callback names inside an Apps Script project', async () => {
  assert.deepEqual(await warnings("ScriptApp.newTrigger('missing')", {}), []);
});

test('does not report unresolved handlers in an unknown module build', async () => {
  assert.deepEqual(await warnings("export function schedule() { ScriptApp.newTrigger('generated'); }"), []);
});

test('resolves the starter kit entry exports to their source declarations', async () => {
  const files = {
    'appsscript.json': '{}',
    'jsconfig.json': '{}',
    'vite-plugins/gas-expose.js': 'export const plugin = () => {};',
    'src/index.js': "export { handler as onAction } from './server.js';",
    'src/server.js': 'export function handler() {}\nexport function internal() {}',
  };
  const file = 'src/menu.js';
  const code = `${action}.setFunctionName('on|Action')`;
  const result = await atCursor(code, 'definitionAndBoundSpan', files, file);
  assert.match(result.definitions[0].file, /\/src\/server.js$/);
  const missing = await warnings(`${action}.setFunctionName('internal')`, files, file);
  assert.deepEqual(
    missing.map((d) => d.code),
    [STARTER_CODE]
  );
});

test('refreshes cached handlers when an unopened file changes and closes the watchers', () => {
  const ts = require('typescript');
  const { indexFolder } = require('../typescript-plugin/handlers/functions.js');
  const watchers = new Map();
  const watch = (file, callback) => {
    watchers.set(file, callback);
    return { close: () => watchers.delete(file) };
  };
  const file = '/project/Jobs.gs';
  let content = 'function dailyJob() {}';
  let refreshes = 0;
  const serverHost = {
    watchFile: watch,
    watchDirectory: watch,
    fileExists: (file) => file.endsWith('appsscript.json'),
    readDirectory: () => [file],
    readFile: () => content,
  };
  const project = { projectService: { getScriptInfo: () => undefined }, refreshDiagnostics: () => refreshes++ };
  const index = indexFolder(ts, '/project', { project, serverHost });
  const names = () => [...index.collect({ getSourceFile: () => undefined }, file).functions.keys()];
  assert.deepEqual(names(), ['dailyJob']);
  content = 'function weeklyJob() {}';
  watchers.get(file)(file);
  assert.equal(refreshes, 1);
  assert.deepEqual(names(), ['weeklyJob']);
  index.dispose();
  assert.equal(watchers.size, 0);
});
