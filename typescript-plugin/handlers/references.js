const METHODS = new Map([
  ['addItem', { owner: 'Menu', argument: 1 }],
  ['newTrigger', { owner: 'ScriptApp', argument: 0 }],
  ['setFunctionName', { owner: 'Action', argument: 0 }],
]);

/** Check the resolved method. SelectionInput.addItem, for example, takes a value, not a callback. */
function reference(ts, checker, call) {
  if (!ts.isCallExpression(call) || !ts.isPropertyAccessExpression(call.expression)) return;
  const method = METHODS.get(call.expression.name.text);
  if (!method) return;
  const literal = call.arguments[method.argument];
  if (!literal || !ts.isStringLiteralLike(literal)) return;

  const declaration = checker.getResolvedSignature(call)?.declaration;
  if (declaration?.parent.name?.text !== method.owner) return;
  if (!declaration.getSourceFile().fileName.includes('/@types/google-apps-script/')) return;

  const start = literal.getStart() + 1;
  const length = literal.end - start - (literal.isUnterminated ? 0 : 1);
  return { name: literal.text, textSpan: { start, length }, complete: !literal.isUnterminated };
}

function references(ts, program, file) {
  const results = [];
  const checker = program.getTypeChecker();
  const visit = (node) => {
    const ref = reference(ts, checker, node);
    if (ref) results.push(ref);
    ts.forEachChild(node, visit);
  };
  visit(file);
  return results;
}

/** Look at just the token under the cursor on the completion and navigation paths. */
function referenceAt(ts, program, file, position) {
  const token = ts.getTokenAtPosition(file, position);
  if (!ts.isStringLiteralLike(token) || !token.parent) return;
  const ref = reference(ts, program.getTypeChecker(), token.parent);
  if (ref && position >= ref.textSpan.start && position <= ref.textSpan.start + ref.textSpan.length) return ref;
}

module.exports = { references, referenceAt };
