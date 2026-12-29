const { test } = require('node:test');
const assert = require('node:assert/strict');
const ask = require('./ask-tsserver.js');
const { SOURCE, byCode, byMethod } = require('../typescript-plugin/scopes');
const { SERVICES } = require('../typescript-plugin/advanced-services');
const insertScope = require('../extension/scopes/insert-scope.js');

const url = (name) => 'https://www.googleapis.com/auth/' + name;
const manifest = (...scopes) => ({ oauthScopes: scopes.map(url) });
const fetchRule = byMethod.get('fetch').get('url-fetch.UrlFetchApp');
const fetchCall = "UrlFetchApp.fetch('https://example.com');";

async function warnings(code, config, name = 'Code.js', files = {}) {
  const text = typeof config === 'string' ? config : JSON.stringify(config);
  const result = await ask({ 'appsscript.json': text, ...files, [name]: code }, name, 'semanticDiagnosticsSync');
  return result.filter((d) => d.source === SOURCE && byCode.has(d.code));
}

const labels = (diagnostics) => diagnostics.map((d) => byCode.get(d.code).label);

test('checks supported calls once per missing scope, even in an empty explicit list', async () => {
  const result = await warnings(
    [
      fetchCall,
      'UrlFetchApp.fetchAll([]);',
      "MailApp.sendEmail('a', 'b', 'c');",
      'Session.getActiveUser().getEmail();',
      "ScriptApp.newTrigger('run').timeBased().everyHours(1).create();",
      "GmailApp.search('is:unread');",
    ].join('\n'),
    manifest(),
    'Code.gs'
  );
  assert.deepEqual(labels(result), [
    'script.external_request',
    'script.send_mail',
    'userinfo.email',
    'script.scriptapp',
    'https://mail.google.com/',
  ]);
  assert.equal(result[0].category, 'warning');
  assert.equal(fetchCall.slice(result[0].start.offset - 1, result[0].end.offset - 1), 'fetch');
  assert.match(result[0].text, /UrlFetchApp.fetch.*script.external_request.*appsscript.json/);
});

test('ignores automatic scopes, malformed manifests and invalid scope lists', async () => {
  for (const config of [{}, '{', { oauthScopes: null }, { oauthScopes: [123] }]) {
    assert.deepEqual(await warnings(fetchCall, config), []);
  }
});

test('uses the nearest manifest and accepts local aliases in TypeScript', async () => {
  const code = 'const client = UrlFetchApp; client.fetch("url");';
  const result = await warnings(code, manifest('script.external_request'), 'src/Code.ts', {
    'src/appsscript.json': JSON.stringify(manifest()),
  });
  assert.deepEqual(labels(result), ['script.external_request']);
});

test('does not confuse local APIs, method references, comments or strings with calls', async () => {
  const code = `
    // UrlFetchApp.fetch("url")
    const text = 'GmailApp.search()';
    const fn = MailApp.sendEmail;
    function mock(UrlFetchApp) { UrlFetchApp.fetch("url"); }
    const local = {sendEmail() {}};
    local.sendEmail();
    Session.getScriptTimeZone();
    SpreadsheetApp.getUi().createMenu('Tools');
  `;
  assert.deepEqual(await warnings(code, manifest()), []);
});

test('offers current-only and read-only scopes when applicable, and accepts broader scopes', async () => {
  const code =
    "SpreadsheetApp.getActiveSheet().getRange('A1').getValue(); DriveApp.getFiles(); CalendarApp.getAllCalendars();";
  assert.deepEqual(labels(await warnings(code, manifest())), [
    'spreadsheets.currentonly',
    'drive.readonly',
    'calendar.readonly',
  ]);
  assert.deepEqual(await warnings(code, manifest('spreadsheets', 'drive', 'calendar')), []);
});

test('only suggests the stronger requirement when the file also opens and writes other files', async () => {
  const code =
    "SpreadsheetApp.getActive(); SpreadsheetApp.openById('id'); DriveApp.getFiles(); DriveApp.createFile('name', 'text');";
  for (const config of [manifest(), manifest('spreadsheets.currentonly', 'drive.readonly')]) {
    assert.deepEqual(labels(await warnings(code, config)), ['spreadsheets', 'drive']);
  }
});

test('checks enabled advanced services with matching versions and accepts alternatives', async () => {
  const code = "Gmail.Users.Messages.send({},'me'); Sheets.Spreadsheets.Values.get('id','A1'); Drive.Files.list();";
  const dependencies = {
    enabledAdvancedServices: SERVICES.filter((s) => ['gmail', 'sheets', 'drive'].includes(s.serviceId)),
  };
  assert.deepEqual(await warnings(code, manifest()), []);
  assert.deepEqual(labels(await warnings(code, { ...manifest(), dependencies })), [
    'gmail.send',
    'spreadsheets.readonly',
    'drive.metadata.readonly',
  ]);
  assert.deepEqual(await warnings(code, { ...manifest('gmail.modify', 'drive.file'), dependencies }), []);
});

test('inserts only the requested scope and preserves indentation, line breaks and unrelated fields', () => {
  const text = '{\r\n\t"other": {"oauthScopes":[]},\r\n\t"oauthScopes": [\r\n\t\t"keep"\r\n\t]\r\n}\r\n';
  const edit = insertScope(text, fetchRule);
  const after = text.slice(0, edit.offset) + edit.text + text.slice(edit.offset);
  assert.equal(after, text.replace('"keep"', '"keep",\r\n\t\t"' + url('script.external_request') + '"'));
  assert.equal(insertScope(after, fetchRule), undefined);
  assert.deepEqual(insertScope('{"oauthScopes":[]}', fetchRule), {
    offset: 16,
    text: JSON.stringify(fetchRule.urls[0]),
  });
});

test('a stale fix cannot create an explicit list, duplicate an alternative or edit invalid JSON', () => {
  const rule = byMethod.get('getFiles').get('drive.DriveApp');
  for (const text of [
    '{}',
    '{"oauthScopes":"bad"}',
    '{"oauthScopes":[],"oauthScopes":[]}',
    JSON.stringify(manifest('drive')),
  ]) {
    assert.equal(insertScope(text, rule), undefined);
  }
  assert.throws(() => insertScope('{', rule), SyntaxError);
});

test('does not duplicate a suggestion if one scope covers both advanced calls', async () => {
  const dependencies = { enabledAdvancedServices: SERVICES.filter((s) => s.serviceId === 'drive') };
  const code = "Drive.Files.list(); Drive.Files.get('id');";
  assert.deepEqual(labels(await warnings(code, { ...manifest(), dependencies })), ['drive.metadata.readonly']);
});

test('the quick fix only edits the matching manifest and leaves unsaved user changes unsaved', async (t) => {
  const fs = require('node:fs');
  const os = require('node:os');
  const path = require('node:path');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'scope-fix-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const file = path.join(root, 'appsscript.json');
  fs.writeFileSync(file, '{}');
  let text = '{"oauthScopes":[], "pending":true}';
  let provider,
    run,
    saved = false;
  const doc = {
    uri: file,
    isDirty: true,
    getText: () => text,
    positionAt: (n) => n,
    save: () => {
      saved = true;
      return true;
    },
  };
  const vscode = {
    CodeActionKind: { QuickFix: 'quickfix' },
    CodeAction: class {},
    WorkspaceEdit: class {
      insert(uri, offset, value) {
        assert.equal(uri, file);
        this.text = text.slice(0, offset) + value + text.slice(offset);
      }
    },
    languages: { registerCodeActionsProvider: (_, p) => (provider = p) },
    commands: { registerCommand: (_, callback) => (run = callback) },
    workspace: {
      openTextDocument: (uri) => {
        assert.equal(uri, file);
        return doc;
      },
      applyEdit: (edit) => {
        text = edit.text;
        return true;
      },
    },
    window: { showInformationMessage() {} },
  };
  require('../extension/scopes').register({ subscriptions: [] }, vscode);
  const diagnostics = [
    { source: SOURCE, code: fetchRule.code },
    { source: 'ts', code: fetchRule.code },
  ];
  const actions = provider.provideCodeActions({ fileName: path.join(root, 'Code.gs') }, null, { diagnostics });
  assert.equal(actions.length, 1);
  const command = actions[0].command;
  assert.equal(command.title, 'Add script.external_request to appsscript.json');
  await run(...command.arguments);
  assert.equal(saved, false);
  assert.deepEqual(JSON.parse(text), { oauthScopes: fetchRule.urls, pending: true });
});
