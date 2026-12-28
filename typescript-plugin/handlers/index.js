const { indexFolder, projectRoot, ignored } = require('./functions.js');
const { references, referenceAt } = require('./references.js');
const { SOURCE, CODE, STARTER_CODE, message } = require('./diagnostic.js');

module.exports = function checkHandlers(ts, info, service) {
  const folders = new Map();

  function index(program, fileName) {
    const root = projectRoot(info.serverHost, fileName);
    if (!root) return;
    if (!folders.has(root)) folders.set(root, indexFolder(ts, root, info));
    return folders.get(root).collect(program, fileName);
  }

  function at(fileName, position) {
    const program = service.getProgram();
    const file = program?.getSourceFile(fileName);
    if (!file || ignored(fileName)) return;
    const ref = referenceAt(ts, program, file, position);
    if (!ref) return;
    const project = index(program, fileName);
    if (project) return { ...ref, functions: project.functions };
  }

  function find(fileName, position) {
    const ref = at(fileName, position);
    const target = ref?.functions.get(ref.name);
    if (target) return { textSpan: ref.textSpan, definitions: [target] };
  }

  return {
    ...service,
    getSemanticDiagnostics(fileName) {
      const diagnostics = service.getSemanticDiagnostics(fileName);
      const program = service.getProgram();
      const file = program?.getSourceFile(fileName);
      if (!file || ignored(fileName) || !/addItem|newTrigger|setFunctionName/.test(file.text)) return diagnostics;
      const refs = references(ts, program, file);
      if (!refs.length) return diagnostics;
      const project = index(program, fileName);
      if (!project?.complete) return diagnostics;
      const warnings = [];
      for (const { name, textSpan, complete } of refs) {
        // Library functions, object methods and computed names cannot be checked as globals.
        if (!complete || !ts.isIdentifierText(name, ts.ScriptTarget.Latest) || project.functions.has(name)) continue;
        const keyword = ts.stringToToken(name);
        if (keyword && keyword <= ts.SyntaxKind.LastFutureReservedWord) continue;
        const suggestion = ts.getSpellingSuggestion(name, project.functions.keys(), (value) => value);
        warnings.push({
          file,
          ...textSpan,
          category: ts.DiagnosticCategory.Warning,
          code: project.starter ? STARTER_CODE : CODE,
          source: SOURCE,
          messageText: message(name, suggestion),
        });
      }
      return [...diagnostics, ...warnings];
    },
    getCompletionsAtPosition(fileName, position, ...args) {
      const ref = at(fileName, position);
      if (!ref || !ref.functions.size || ref.name.includes('.'))
        return service.getCompletionsAtPosition(fileName, position, ...args);
      return {
        isGlobalCompletion: false,
        isMemberCompletion: false,
        isNewIdentifierLocation: false,
        entries: [...ref.functions.keys()].map((name) => ({
          name,
          kind: ts.ScriptElementKind.functionElement,
          kindModifiers: '',
          sortText: '0',
          replacementSpan: ref.textSpan,
        })),
      };
    },
    getDefinitionAndBoundSpan(fileName, position) {
      return find(fileName, position) ?? service.getDefinitionAndBoundSpan(fileName, position);
    },
    getDefinitionAtPosition(fileName, position, ...args) {
      return find(fileName, position)?.definitions ?? service.getDefinitionAtPosition(fileName, position, ...args);
    },
    dispose() {
      for (const folder of folders.values()) folder.dispose();
      service.dispose();
    },
  };
};
