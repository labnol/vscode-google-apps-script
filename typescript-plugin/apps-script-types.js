const checkHandlers = require('./handlers');
const { checkAdvancedServices } = require('./advanced-services');
const findTypes = require('./find-types.js');
const isAppsScriptProject = require('./is-apps-script-project.js');

/** The TypeScript server calls create again each time a config file reloads. */
const projectsDone = new WeakSet();

/**
 * TypeScript server plugin. It adds the Apps Script types to every Apps
 * Script project, so services such as SpreadsheetApp autocomplete without an
 * npm install, and checks advanced services and callback names.
 */
module.exports = function init({ typescript }) {
  return {
    create(info) {
      const { project, languageServiceHost } = info;
      if (projectsDone.has(project)) return info.languageService;
      projectsDone.add(project);

      const folder = project.getCurrentDirectory();
      const service = checkAdvancedServices(typescript, info);
      if (isAppsScriptProject(folder)) {
        const types = findTypes(folder);
        const getScriptFileNames = languageServiceHost.getScriptFileNames.bind(languageServiceHost);
        languageServiceHost.getScriptFileNames = () => [...getScriptFileNames(), types];
        return checkHandlers(typescript, info, service);
      }
      return service;
    },
  };
};
