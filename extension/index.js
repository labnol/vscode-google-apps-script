const advancedServices = require('./advanced-services');

/**
 * Runs when a JavaScript or TypeScript file opens.
 * @param {import('vscode').ExtensionContext} context
 */
exports.activate = (context) => {
  advancedServices.register(context);
};
