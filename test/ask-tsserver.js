const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const EXTENSION = path.join(__dirname, '..');
const TSSERVER = require.resolve('typescript/lib/tsserver.js');

/**
 * Create a folder that holds `files`, open one of them in a TypeScript server
 * that loads the plugin the way VS Code does, and ask one question about it.
 * @param {Record<string, string>} files content of each file to create, by path
 * @param {string} open the file to open and ask about
 * @param {string} command a tsserver command, such as quickinfo
 * @param {object} [args] arguments for the command, besides the file
 * @returns {Promise<any>} the body of the server's reply
 */
module.exports = function askTsserver(files, open, command, args = {}) {
  const folder = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'apps-script-')));
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(folder, name)), { recursive: true });
    fs.writeFileSync(path.join(folder, name), content);
  }
  const file = path.join(folder, open);

  const server = spawn(process.execPath, [
    TSSERVER,
    '--globalPlugins',
    'apps-script-types-plugin',
    '--pluginProbeLocations',
    EXTENSION,
    '--disableAutomaticTypingAcquisition',
  ]);
  const send = (seq, name, values) =>
    server.stdin.write(`${JSON.stringify({ seq, type: 'request', command: name, arguments: values })}\n`);
  send(1, 'open', { file, projectRootPath: folder });
  send(2, command, { file, ...args });

  return new Promise((resolve, reject) => {
    let output = '';
    server.on('error', reject);
    server.stdout.on('data', (chunk) => {
      output += chunk;
      const reply = output
        .split(/\r?\n/)
        .slice(0, -1)
        .filter((line) => line.startsWith('{'))
        .map((line) => JSON.parse(line))
        .find((message) => message.request_seq === 2);
      if (!reply) return;
      server.kill();
      fs.rmSync(folder, { recursive: true });
      resolve(reply.body);
    });
  });
};
