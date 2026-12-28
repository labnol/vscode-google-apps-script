const SOURCE = 'apps-script';
const CODE = 990002;
const STARTER_CODE = 990003;

function message(name, suggestion) {
  const missing = `No Apps Script function named '${name}' was found.`;
  return suggestion ? `${missing} Did you mean '${suggestion}'?` : missing;
}

// VS Code receives the TypeScript diagnostic as plain text.
function suggestedName(text) {
  return text.match(/Did you mean '([^']+)'\?$/)?.[1];
}

module.exports = { SOURCE, CODE, STARTER_CODE, message, suggestedName };
