const advancedServices = require('./advanced-services');

/**
 * Runs when a workspace holds an appsscript.json file.
 * @param {import('vscode').ExtensionContext} context
 */
exports.activate = (context) => {
  advancedServices.register(context);
};
