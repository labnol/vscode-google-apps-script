module.exports = {
  ...require('./diagnostic.js'),
  SERVICES: require('./services.json'),
  findManifest: require('./find-manifest.js'),
};
