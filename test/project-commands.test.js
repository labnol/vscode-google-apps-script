const { test } = require('node:test');
const assert = require('node:assert/strict');
const { register } = require('../extension/project-commands.js');
const { contributes } = require('../package.json');

const file = (path) => ({ scheme: 'file', authority: '', path });
const config = (scriptId) => JSON.stringify({ scriptId });

/** Run the registered commands without opening a browser or changing the system clipboard. */
function setup(files, active, pick) {
  const commands = new Map();
  const subscriptions = [];
  const opened = [];
  const copied = [];
  const messages = [];
  const vscode = {
    commands: {
      registerCommand(name, run) {
        commands.set(name, run);
        return { dispose: () => commands.delete(name) };
      },
    },
    workspace: {
      findFiles: async () => Object.keys(files).map(file),
      asRelativePath: (uri) => uri.path.slice(1),
      openTextDocument: async (uri) => ({ getText: () => files[uri.path] }),
    },
    window: {
      activeTextEditor: active && { document: { uri: file(active) } },
      showQuickPick: pick,
      showWarningMessage: (message) => messages.push(message),
      showErrorMessage: (message) => messages.push(message),
      setStatusBarMessage: (message) => messages.push(message),
    },
    Uri: { parse: (url) => new URL(url) },
    env: {
      openExternal: async (url) => {
        opened.push(url.href);
        return true;
      },
      clipboard: { writeText: async (id) => copied.push(id) },
    },
  };
  register({ subscriptions }, vscode);
  const run = (name) => commands.get(`googleAppsScript.${name}`)();
  return { run, opened, copied, messages, commands, subscriptions };
}

test('registers and disposes every project command in the Command Palette', () => {
  const { commands, subscriptions } = setup({});
  assert.deepEqual([...commands.keys()].sort(), contributes.commands.map(({ command }) => command).sort());
  subscriptions.forEach((subscription) => subscription.dispose());
  assert.equal(commands.size, 0);
});

test('opens the four project pages without an active editor', async () => {
  const { run, opened } = setup({ '/folder/.clasp.json': config('1ab_C-D') });
  for (const command of ['openEditor', 'openExecutions', 'openTriggers', 'openProjectSettings']) {
    await run(command);
  }
  assert.deepEqual(
    opened,
    ['edit', 'executions', 'triggers', 'settings'].map(
      (page) => `https://script.google.com/home/projects/1ab_C-D/${page}`
    )
  );
});

test('copies the current ID from the closest enclosing project', async () => {
  const files = {
    '/repo/.clasp.json': config('root'),
    '/repo/app/.clasp.json': config('app'),
    '/repo/app-two/.clasp.json': config('  second  '),
  };
  const { run, copied, opened } = setup(files, '/repo/app-two/src/code.gs');
  await run('copyScriptId');
  files['/repo/app-two/.clasp.json'] = config('changed');
  await run('copyScriptId');
  assert.deepEqual(copied, ['second', 'changed']);
  assert.deepEqual(opened, []);
});

test('offers projects by path when the active file belongs to neither, and respects cancellation', async () => {
  const files = { '/one/.clasp.json': config('one'), '/two/.clasp.json': config('two') };
  let cancelled = false;
  const { run, copied, opened, messages } = setup(files, '/one-more/code.gs', (items) => {
    assert.deepEqual(
      items.map((item) => item.label),
      ['one/.clasp.json', 'two/.clasp.json']
    );
    return cancelled ? undefined : items[1];
  });
  await run('copyScriptId');
  cancelled = true;
  await run('openEditor');
  assert.deepEqual(copied, ['two']);
  assert.deepEqual(opened, []);
  assert.equal(messages.length, 1);
});

test('reports missing or invalid configuration without opening a URL or copying anything', async () => {
  for (const text of [undefined, '{', '{}', 'null', config(123), config('  '), config('../other'), config('a?b')]) {
    const files = text === undefined ? {} : { '/repo/.clasp.json': text };
    const { run, messages, opened, copied } = setup(files);
    await run('openTriggers');
    await run('copyScriptId');
    assert.equal(messages.length, 2);
    assert.match(messages[0], /\.clasp\.json/);
    assert.deepEqual(opened, []);
    assert.deepEqual(copied, []);
  }
});
