const fs = require('node:fs');
const path = require('node:path');
const folderAndAncestors = require('./folder-and-ancestors.js');

const BUNDLED_TYPES = require.resolve('@types/google-apps-script/index.d.ts');
const OWN_TYPES = path.join('node_modules', '@types', 'google-apps-script', 'index.d.ts');

/**
 * The Apps Script types for the project in `folder`: its own installed copy
 * when it has one, so the types are never loaded twice, else the bundled copy.
 * @param {string} folder
 * @returns {string} path of the index.d.ts to load
 */
module.exports = function findTypes(folder) {
  for (const dir of folderAndAncestors(folder)) {
    const own = path.join(dir, OWN_TYPES);
    if (fs.existsSync(own)) return fs.realpathSync(own);
  }
  return BUNDLED_TYPES;
};
