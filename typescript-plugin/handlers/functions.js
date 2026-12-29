const path = require('node:path');
const folderAndAncestors = require('../folder-and-ancestors.js');

const EXTENSIONS = ['.js', '.gs', '.ts'];
const EXCLUDE = ['node_modules', 'dist', 'build', 'coverage', 'test', 'tests', '__tests__', '.git'];
const ignored = (file) => /\.(?:test|spec|config|d|min)\.[jtg]s$/.test(file);

function projectRoot(host, file) {
  for (const dir of folderAndAncestors(path.dirname(file))) {
    if (host.fileExists(path.join(dir, 'appsscript.json')) || host.fileExists(path.join(dir, '.clasp.json')))
      return dir;
  }
}

function definition(ts, name, node) {
  const source = node.getSourceFile();
  return {
    fileName: source.fileName,
    name,
    kind: ts.ScriptElementKind.functionElement,
    textSpan: { start: node.getStart(source), length: node.getWidth(source) },
    containerKind: ts.ScriptElementKind.unknown,
    containerName: '',
  };
}

/** Only top-level functions are visible to Apps Script. */
function globals(ts, source, describe = definition) {
  const functions = [];
  for (const statement of source.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name && statement.body) {
      functions.push(describe(ts, statement.name.text, statement.name));
    }
    if (!ts.isVariableStatement(statement)) continue;
    for (const { name, initializer } of statement.declarationList.declarations) {
      if (!ts.isIdentifier(name) || !initializer) continue;
      if (ts.isArrowFunction(initializer) || ts.isFunctionExpression(initializer)) {
        functions.push(describe(ts, name.text, name));
      }
    }
  }
  return functions;
}

/** The Apps Script Starter exposes the exports of src/index.js as global functions. */
function exportedFunctions(ts, program, entry, describe = definition) {
  const checker = program.getTypeChecker();
  const symbol = checker.getSymbolAtLocation(entry);
  if (!symbol) return [];
  const functions = [];
  for (const item of checker.getExportsOfModule(symbol)) {
    const target = item.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(item) : item;
    const node = target.valueDeclaration;
    if (item.name !== 'default' && node?.name && checker.getTypeAtLocation(node).getCallSignatures().length) {
      functions.push(describe(ts, item.name, node.name));
    }
  }
  return functions;
}

function scriptFiles(host, root) {
  return host
    .readDirectory(
      root,
      EXTENSIONS,
      EXCLUDE.map((name) => '**/' + name + '/**'),
      ['**/*']
    )
    .filter((file) => !ignored(file) && projectRoot(host, file) === root);
}

/** Both the TypeScript service and the HTML editor use the same visibility rules. */
function collectFunctions(ts, host, root, program, paths, read, describe) {
  const functions = new Map();
  let complete = true;
  const entry = program?.getSourceFile(path.join(root, 'src/index.js'));
  const starter =
    entry &&
    host.fileExists(path.join(root, 'vite-plugins/gas-expose.js')) &&
    host.fileExists(path.join(root, 'appsscript.json'));
  for (const file of paths) {
    const record = read(file);
    if (!record || (record.module && !starter)) complete = false;
    for (const fn of record?.functions ?? []) functions.set(fn.name, fn);
  }
  if (starter) {
    for (const fn of exportedFunctions(ts, program, entry, describe)) functions.set(fn.name, fn);
  }
  return { functions, complete, starter };
}

/** Files outside the language service (including unopened .gs files) need a syntax tree only. */
function indexFolder(ts, root, { project, serverHost: host }) {
  const cache = new Map();
  const files = new Map();
  let paths;
  const watcher = host.watchDirectory(
    root,
    (file) => {
      if (!/\.(?:js|ts|gs|json)$/.test(file)) return;
      paths = undefined;
      project.refreshDiagnostics();
    },
    true
  );

  function read(program, file) {
    // Directory watchers report additions and removals. A file watcher also
    // catches edits to sibling scripts outside the TypeScript program.
    if (!files.has(file)) {
      files.set(
        file,
        host.watchFile(
          file,
          () => {
            cache.delete(file);
            project.refreshDiagnostics();
          },
          2000
        )
      );
    }
    const source = program.getSourceFile(file);
    const script = project.projectService.getScriptInfo(file);
    const info = script?.isScriptOpen() ? script : undefined;
    const version = source?.version ?? info?.getLatestVersion();
    if (cache.has(file) && cache.get(file).version === version) return cache.get(file);
    let tree = source;
    if (!tree) {
      const snapshot = info?.getSnapshot();
      const text = snapshot ? snapshot.getText(0, snapshot.getLength()) : host.readFile(file);
      if (text === undefined) return;
      tree = ts.createSourceFile(
        file,
        text,
        ts.ScriptTarget.Latest,
        true,
        file.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JS
      );
    }
    const module = ts.isExternalModule(tree);
    const result = { version, module, functions: module ? [] : globals(ts, tree) };
    cache.set(file, result);
    return result;
  }

  function scan() {
    const included = scriptFiles(host, root);
    const paths = new Set(included);
    for (const [file, watcher] of files) {
      if (paths.has(file)) continue;
      watcher.close();
      files.delete(file);
      cache.delete(file);
    }
    return paths;
  }

  function collect(program, fileName) {
    paths ??= scan();
    if (!paths.has(fileName)) return;
    return collectFunctions(ts, host, root, program, paths, (file) => read(program, file));
  }

  function dispose() {
    watcher.close();
    for (const file of files.values()) file.close();
  }

  return { collect, dispose };
}

module.exports = { indexFolder, projectRoot, ignored, globals, scriptFiles, collectFunctions };
