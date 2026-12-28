const SERVICES = require('./services.json');

const NAMES = new Set(SERVICES.map((service) => service.userSymbol));
const APPS_SCRIPT_TYPES = '/@types/google-apps-script/';

/**
 * The first use of each advanced service in a file, such as the `Drive` in
 * `Drive.Files.list()`. A project's own `Drive` is not a use, and neither is
 * a guarded read such as `Drive?.Files`.
 * @param {typeof import('typescript')} ts
 * @param {import('typescript').SourceFile} sourceFile
 * @param {import('typescript').TypeChecker} checker
 * @returns {import('typescript').Identifier[]}
 */
module.exports = function findUses(ts, sourceFile, checker) {
  const uses = new Map();

  /** The member read from the name, as in `Drive.Files` or `Drive!.Files`. */
  const memberRead = (node) => {
    const object = ts.isNonNullExpression(node.parent) ? node.parent : node;
    const access = object.parent;
    const isPlainRead = ts.isPropertyAccessExpression(access) && access.expression === object && !access.questionDotToken;
    return isPlainRead ? access.name.text : undefined;
  };

  /**
   * Whether `name.member` reads the service. Another file of the project may
   * define a global with the same name, and the TypeScript server only knows
   * the files that are open, so the member has to belong to the service too.
   */
  const readsTheService = (node, member) => {
    const declarations = checker.getSymbolAtLocation(node)?.declarations;
    if (!declarations) return /^(new)?[A-Z]/.test(member);
    const isFromTypes = declarations.every((declaration) =>
      declaration.getSourceFile().fileName.includes(APPS_SCRIPT_TYPES)
    );
    const service = checker.getNonNullableType(checker.getTypeAtLocation(node));
    return isFromTypes && Boolean(service.getProperty(member));
  };

  const visit = (node) => {
    if (ts.isIdentifier(node) && NAMES.has(node.text) && !uses.has(node.text)) {
      const member = memberRead(node);
      if (member && readsTheService(node, member)) uses.set(node.text, node);
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);

  return [...uses.values()];
};
