const fs = require('node:fs');
const path = require('node:path');
const { projectRoot } = require('apps-script-types-plugin/handlers/functions');

const HTML = { scheme: 'file', language: 'html' };
const isHtml = (doc) => doc.uri.scheme === HTML.scheme && doc.languageId === HTML.language;
const range = (document, ref, vscode) => new vscode.Range(document.positionAt(ref.start), document.positionAt(ref.end));

/** The HTML language service runs independently of the TypeScript server plugin. */
exports.register = (context, vscode) => {
  const { workspace, languages } = vscode;
  const diagnostics = languages.createDiagnosticCollection('google.script.run');
  const servers = new Map();
  const clients = new WeakMap();
  let watcher;

  function analyze(doc) {
    const previous = clients.get(doc);
    if (previous?.version === doc.version) return previous;
    const text = doc.getText();
    if (!/google\s*\.\s*script\s*\.\s*run/.test(text)) return;
    const root = projectRoot({ fileExists: fs.existsSync }, doc.fileName);
    if (!root) return;
    // Load the parser only when editing HTML in an Apps Script project.
    const refs = require('./calls.js').references(text);
    const result = { version: doc.version, refs, root };
    clients.set(doc, result);
    return result;
  }

  function serverFor(root) {
    if (!watcher) {
      watcher = workspace.createFileSystemWatcher('**/*.{gs,js,ts,json}');
      context.subscriptions.push(
        watcher,
        watcher.onDidChange(invalidate),
        watcher.onDidCreate(invalidate),
        watcher.onDidDelete(invalidate)
      );
    }
    if (!servers.has(root)) servers.set(root, require('./server.js')(root, workspace.textDocuments));
    return servers.get(root);
  }

  function lookup(doc, pos, signature = false) {
    const client = analyze(doc);
    if (!client) return;
    const offset = doc.offsetAt(pos);
    const ref = signature
      ? client.refs.findLast((r) => r.args && r.args.from <= offset && offset <= r.args.to)
      : client.refs.find((r) => r.start <= offset && offset <= r.end);
    if (!ref) return;
    const server = serverFor(client.root);
    return { ref, functions: server.functions, fn: server.functions.get(ref.name), offset };
  }

  const provider = {
    provideCompletionItems(doc, pos) {
      const result = lookup(doc, pos);
      if (!result) return;
      const { functions, ref } = result;
      return Array.from(functions.values(), (fn) => {
        const label = {
          label: fn.name,
          detail: '(' + fn.parameters.map((p) => p.name).join(', ') + ')',
          description: path.basename(fn.file),
        };
        const item = new vscode.CompletionItem(label, vscode.CompletionItemKind.Function);
        item.range = range(doc, ref, vscode);
        item.detail = fn.signature;
        item.documentation = fn.documentation;
        item.insertText = fn.name;
        item.sortText = '0' + fn.name;
        return item;
      });
    },
    provideDefinition(doc, pos) {
      const fn = lookup(doc, pos)?.fn;
      if (fn)
        return new vscode.Location(
          vscode.Uri.file(fn.file),
          new vscode.Position(fn.position.line, fn.position.character)
        );
    },
    provideHover(doc, pos) {
      const hit = lookup(doc, pos);
      if (!hit?.fn) return;
      const { fn, ref } = hit;
      const text = new vscode.MarkdownString().appendCodeblock(fn.signature, 'javascript');
      if (fn.documentation) text.appendText('\n\n' + fn.documentation);
      return new vscode.Hover(text, range(doc, ref, vscode));
    },
    provideSignatureHelp(doc, pos) {
      const hit = lookup(doc, pos, true);
      if (!hit?.fn) return;
      const { fn, ref, offset } = hit;
      const signature = new vscode.SignatureInformation(fn.signature, fn.documentation);
      signature.parameters = fn.parameters.map((p) => new vscode.ParameterInformation(p.label, p.documentation));
      const help = new vscode.SignatureHelp();
      help.signatures = [signature];
      help.activeSignature = 0;
      help.activeParameter = ref.args.commas.filter((end) => end <= offset).length;
      return help;
    },
  };

  function check(doc) {
    if (!isHtml(doc) || doc.isClosed) return;
    const client = analyze(doc);
    if (!client?.refs.length) return diagnostics.delete(doc.uri);
    const warnings = require('./calls.js').warnings(client.refs, serverFor(client.root));
    diagnostics.set(
      doc.uri,
      warnings.map(({ ref, message }) => {
        const issue = new vscode.Diagnostic(range(doc, ref, vscode), message, vscode.DiagnosticSeverity.Warning);
        issue.source = 'apps-script';
        return issue;
      })
    );
  }

  let timer;
  function refresh() {
    clearTimeout(timer);
    timer = setTimeout(() => workspace.textDocuments.forEach(check), 150);
  }
  function invalidate(uri) {
    const marker = ['appsscript.json', '.clasp.json'].includes(path.basename(uri.fsPath));
    if (!marker && !/\.(gs|js|ts)$/.test(uri.fsPath)) return;
    let changed = marker;
    for (const root of servers.keys()) {
      if (!uri.fsPath.startsWith(root + path.sep)) continue;
      servers.delete(root);
      changed = true;
    }
    if (marker) for (const doc of workspace.textDocuments) clients.delete(doc);
    if (changed) refresh();
  }
  context.subscriptions.push(
    diagnostics,
    languages.registerCompletionItemProvider(HTML, provider, '.'),
    languages.registerDefinitionProvider(HTML, provider),
    languages.registerSignatureHelpProvider(HTML, provider, '(', ','),
    languages.registerHoverProvider(HTML, provider),
    workspace.onDidOpenTextDocument(check),
    workspace.onDidChangeTextDocument(({ document }) => {
      if (isHtml(document)) refresh();
      else if (/\.(gs|js|ts)$/.test(document.fileName)) invalidate(document.uri);
    }),
    workspace.onDidCloseTextDocument((doc) => {
      if (isHtml(doc)) diagnostics.delete(doc.uri);
      else if (/\.(gs|js|ts)$/.test(doc.fileName)) invalidate(doc.uri);
    }),
    { dispose: () => clearTimeout(timer) }
  );
  workspace.textDocuments.forEach(check);
};
