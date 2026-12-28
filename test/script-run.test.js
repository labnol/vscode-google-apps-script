const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { references, warnings } = require('../extension/script-run/calls.js');
const readServer = require('../extension/script-run/server.js');

function fixture(t, files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'script-run-'));
  t.after(() => fs.rmSync(root, { force: true, recursive: true }));
  for (const [name, text] of Object.entries({ 'appsscript.json': '{}', ...files })) {
    const file = path.join(root, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
  return root;
}

test('recognizes direct and chained server calls across lines, including a trailing dot', () => {
  const html = `<script>
    google.script.run.first();
    google.script.run
      .withUserObject({ key: 1 })
      .withSuccessHandler(x => display(x))
      .withFailureHandler(console.error)
      .next();
  </script><SCRIPT type="module">google.script.run.</SCRIPT>`;
  const refs = references(html);
  assert.deepEqual(
    refs.map((r) => r.name),
    ['first', 'next', '']
  );
  assert.deepEqual(
    refs.map((r) => html.slice(r.start, r.end)),
    ['first', 'next', '']
  );
  assert.equal(refs[2].start, html.indexOf('</SCRIPT>'));
});

test('skips markup, comments, data blocks, strings and methods after a server call', () => {
  const html = `
    google.script.run.markup()
    <!-- <script>google.script.run.hidden()</script> -->
    <script type="application/json">google.script.run.data()</script>
    <script>
      // google.script.run.comment()
      const s = "google.script.run.text()";
      other.google.script.run.other();
      google.script.run.valid().other();
    </script>`;
  assert.deepEqual(
    references(html).map((r) => r.name),
    ['valid']
  );
});

test('tracks argument positions for incomplete calls without counting nested commas', () => {
  const html = '<script>google.script.run.sendEmail(format("a,b", [1, 2]), ';
  const [{ args }] = references(html);
  assert.equal(args.to, html.length);
  assert.deepEqual(args.commas, [html.lastIndexOf(',') + 1]);
});

test('includes signatures, JSDoc, and exact source locations for public functions only', (t) => {
  const root = fixture(t, {
    'Mail.gs': `/**
 * Sends a campaign.
 * @param {string} subject Subject line
 * @param {number} [limit] Maximum recipients
 */
function sendEmails(subject, limit = 10) {}
function secret_() {}
const preview = (name) => name;
`,
    'Jobs.test.js': 'function mock() {}',
    'dist/Code.js': 'function generated(){}',
  });
  const server = readServer(root, []);
  assert.deepEqual([...server.functions.keys()], ['sendEmails', 'preview']);
  const fn = server.functions.get('sendEmails');
  assert.equal(fn.signature, 'sendEmails(subject: string, limit?: number)');
  assert.equal(fn.documentation, 'Sends a campaign.');
  assert.equal(fn.parameters[0].documentation, 'Subject line');
  assert.deepEqual(fn.position, { line: 5, character: 9 });
  assert.equal(fn.file, path.join(root, 'Mail.gs'));
  const refs = references(
    '<script>google.script.run.sendEmals(); google.script.run.secret_(); google.script.run.sendEmails("hi"); google.script.run.unfinished</script>'
  );
  const errors = warnings(refs, server);
  assert.equal(errors.length, 2);
  assert.match(errors[0].message, /Did you mean 'sendEmails'/);
  assert.match(errors[1].message, /private/);
});

test('uses unsaved server code and recognizes TypeScript parameters', (t) => {
  const root = fixture(t, { 'Code.ts': 'function oldName(){}' });
  const doc = { fileName: path.join(root, 'Code.ts'), getText: () => 'function updated(name: string) {}' };
  const { functions } = readServer(root, [doc]);
  assert.equal(functions.has('oldName'), false);
  assert.equal(functions.get('updated').signature, 'updated(name: string)');
});

test('resolves starter exports to their declarations, including aliases and arrow functions', (t) => {
  const root = fixture(t, {
    'vite-plugins/gas-expose.js': 'export const plugin = {};',
    'src/index.js': "import {send} from './mail.js'; export { send as sendEmails };",
    'src/mail.js': '/** Send mail. */\nexport const send = (to) => {}; export const internal = () => {};',
  });
  const { functions, complete } = readServer(root, []);
  assert.equal(complete, true);
  assert.deepEqual([...functions.keys()], ['sendEmails']);
  const fn = functions.get('sendEmails');
  assert.equal(fn.documentation, 'Send mail.');
  assert.equal(fn.file, path.join(root, 'src/mail.js'));
});

test('avoids missing-name warnings for unknown module builds but still flags private calls', (t) => {
  const root = fixture(t, { 'entry.js': 'export function bundled() {}' });
  const refs = references('<script>google.script.run.bundled(); google.script.run.private_();</script>');
  assert.deepEqual(
    warnings(refs, readServer(root, [])).map((e) => e.ref.name),
    ['private_']
  );
});
