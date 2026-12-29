const path = require('node:path');
const ts = require('typescript');
const { scriptFiles, globals, collectFunctions } = require('apps-script-types-plugin/handlers/functions');

const comment = (tag) => ts.getTextOfJSDocComment(tag?.comment) ?? '';

/** Keep just the declaration location and signature, without retaining the compiler's syntax trees. */
function describe(ts, name, identifier) {
  const source = identifier.getSourceFile();
  const declaration = identifier.parent;
  const fn = ts.isVariableDeclaration(declaration) ? (declaration.initializer ?? declaration) : declaration;
  const doc = ts.getJSDocCommentsAndTags(fn).find(ts.isJSDoc);
  const parameters = (fn.parameters ?? []).map((param) => {
    const key = param.name.getText(source);
    const tag = doc?.tags?.find((tag) => ts.isJSDocParameterTag(tag) && tag.name.getText(source) === key);
    const type = param.type ?? tag?.typeExpression?.type;
    const optional = param.questionToken || param.initializer || tag?.isBracketed;
    const label =
      (param.dotDotDotToken ? '...' : '') + key + (optional ? '?' : '') + (type ? ': ' + type.getText(source) : '');
    return { name: key, label, documentation: comment(tag) };
  });
  const signature = name + '(' + parameters.map((p) => p.label).join(', ') + ')';
  return {
    name,
    signature,
    parameters,
    documentation: comment(doc),
    file: source.fileName,
    position: source.getLineAndCharacterOfPosition(identifier.getStart(source)),
  };
}

/** Resolve Starter Kit re-exports only against project sources, without loading external packages. */
function starterProgram(root, sources) {
  const entry = path.join(root, 'src/index.js');
  if (!sources.has(entry) || !ts.sys.fileExists(path.join(root, 'vite-plugins/gas-expose.js'))) return;
  const options = {
    noLib: true,
    types: [],
    allowJs: true,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
  };
  const host = ts.createCompilerHost(options);
  host.getSourceFile = (file) => sources.get(path.normalize(file));
  host.fileExists = (file) => sources.has(path.normalize(file));
  host.readFile = (file) => host.getSourceFile(file)?.text;
  return ts.createProgram([entry], options, host);
}

module.exports = function readServer(root, documents) {
  const sources = new Map();
  const open = new Map(documents.map((doc) => [path.normalize(doc.fileName), doc]));
  const paths = scriptFiles(ts.sys, root).map((file) => path.normalize(file));
  for (const file of paths) {
    const text = open.get(file)?.getText() ?? ts.sys.readFile(file);
    if (text === undefined) continue;
    const kind = file.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JS;
    sources.set(file, ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind));
  }
  const program = starterProgram(root, sources);
  const read = (file) => {
    const source = sources.get(file);
    if (!source) return;
    const module = ts.isExternalModule(source);
    return { module, functions: module ? [] : globals(ts, source, describe) };
  };
  const { functions, complete } = collectFunctions(ts, ts.sys, root, program, paths, read, describe);
  for (const name of functions.keys()) {
    if (name.endsWith('_')) functions.delete(name);
  }
  return { functions, complete };
};
