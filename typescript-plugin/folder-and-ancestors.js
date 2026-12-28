const path = require('node:path');

/**
 * The folder, then each folder above it, up to the filesystem root.
 * @param {string} folder
 * @returns {Generator<string>}
 */
module.exports = function* folderAndAncestors(folder) {
  for (let dir = folder; ; dir = path.dirname(dir)) {
    yield dir;
    if (dir === path.dirname(dir)) return;
  }
};
