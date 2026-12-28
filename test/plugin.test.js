const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const init = require('../typescript-plugin');

test('wraps a project once, however often the TypeScript server asks', () => {
  const languageService = { getSemanticDiagnostics: () => [], dispose() {} };
  const info = {
    project: { getCurrentDirectory: () => __dirname },
    languageServiceHost: { getScriptFileNames: () => [] },
    serverHost: {},
    languageService,
  };
  const plugin = init({ typescript: ts });

  const wrapped = plugin.create(info);
  assert.notEqual(wrapped, languageService);
  assert.equal(plugin.create({ ...info, languageService: wrapped }), wrapped);
});
