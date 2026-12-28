const fs = require('node:fs');
const path = require('node:path');
const folderAndAncestors = require('../folder-and-ancestors.js');

/**
 * The Apps Script manifest that covers a source file: the nearest
 * appsscript.json in the file's folder or a folder above it.
 * @param {string} file
 * @returns {string | undefined}
 */
module.exports = function findManifest(file) {
  for (const dir of folderAndAncestors(path.dirname(file))) {
    const manifest = path.join(dir, 'appsscript.json');
    if (fs.existsSync(manifest)) return manifest;
  }
};
