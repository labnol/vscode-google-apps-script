const SERVICES = require('./services.json');

const NAMES = new Set(SERVICES.map((service) => service.userSymbol));
const APPS_SCRIPT_TYPES = '/@types/google-apps-script/';

/**
 * The first use of each advanced service in a file, such as the `Drive` in
 * `Drive.Files.list()`. A name the code declares itself is not a use.
 * @param {typeof import('typescript')} ts
 * @param {import('typescript').SourceFile} sourceFile
 * @param {import('typescript').TypeChecker} checker
 * @returns {import('typescript').Identifier[]}
 */
module.exports = function findUses(ts, sourceFile, checker) {
  const uses = new Map();

  const isTheService = (node) => {
    const declarations = checker.getSymbolAtLocation(node)?.declarations ?? [];
    return declarations.every((declaration) => declaration.getSourceFile().fileName.includes(APPS_SCRIPT_TYPES));
  };

  const isObjectOfAccess = (node) =>
    (ts.isPropertyAccessExpression(node.parent) || ts.isElementAccessExpression(node.parent)) &&
    node.parent.expression === node;

  const visit = (node) => {
    const isCandidate = ts.isIdentifier(node) && NAMES.has(node.text) && !uses.has(node.text);
    if (isCandidate && isObjectOfAccess(node) && isTheService(node)) uses.set(node.text, node);
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);

  return [...uses.values()];
};
