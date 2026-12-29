// Run with Node 22 to refresh the offline table. Review the diff against Google's reference.
const fs = require('node:fs/promises');
const path = require('node:path');

const builtins = {
  base: ['Session', 'Ui'],
  calendar: ['CalendarApp', 'Calendar', 'CalendarEvent'],
  document: ['DocumentApp', 'Document', 'Body'],
  drive: ['DriveApp', 'File', 'Folder'],
  forms: ['FormApp', 'Form', 'FormResponse'],
  gmail: ['GmailApp', 'GmailDraft', 'GmailLabel', 'GmailMessage', 'GmailThread'],
  groups: ['GroupsApp', 'Group'],
  jdbc: ['Jdbc'],
  mail: ['MailApp'],
  script: ['ScriptApp', 'TriggerBuilder'],
  slides: ['SlidesApp', 'Presentation', 'Slide'],
  spreadsheet: ['SpreadsheetApp', 'Spreadsheet', 'Sheet', 'Range'],
  'url-fetch': ['UrlFetchApp'],
};

// For advanced services choose the suggested scope explicitly. The Discovery document
// supplies the other accepted scopes, which may depend on what data the caller needs.
const advanced = {
  calendar_v3: {
    'events.list get instances': 'calendar.events.readonly',
    'events.insert update patch delete': 'calendar.events',
  },
  docs_v1: {
    'documents.get': 'documents.readonly',
    'documents.create batchUpdate': 'documents',
  },
  drive_v3: {
    'files.list': 'drive.metadata.readonly',
    'files.get export': 'drive.readonly',
    'files.create update copy': 'drive.file',
  },
  gmail_v1: {
    'users.messages.send': 'gmail.send',
    'users.messages.get list': 'gmail.messages.readonly',
    'users.threads.get list': 'gmail.messages.readonly',
    'users.settings.sendAs.list get': 'gmail.settings.basic',
  },
  sheets_v4: {
    'spreadsheets.get': 'spreadsheets.readonly',
    'spreadsheets.values.get batchGet': 'spreadsheets.readonly',
    'spreadsheets.create batchUpdate': 'spreadsheets',
    'spreadsheets.values.append batchUpdate clear update': 'spreadsheets',
  },
  slides_v1: {
    'presentations.get': 'presentations.readonly',
    'presentations.create batchUpdate': 'presentations',
  },
};

const prefix = 'https://www.googleapis.com/auth/';
const shortName = (url) => (url.startsWith(prefix) ? url.slice(prefix.length) : url);
const rules = new Map();

function add(owner, name, scopes) {
  const key = scopes.join(' ');
  if (!rules.has(key)) rules.set(key, { scopes, methods: {} });
  const { methods } = rules.get(key);
  (methods[owner] ??= []).push(name);
}

async function download(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(url + ' returned ' + response.status);
  return response.text();
}

async function builtin(service, owner) {
  const slug = owner.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase()).slice(1);
  const html = await download(`https://developers.google.com/apps-script/reference/${service}/${slug}`);
  const methods = new Map();
  for (const block of html.split(/<div id="(?=\w+\([^"]*\)" class="function doc)/).slice(1)) {
    const name = block.split('(')[0];
    const section = block.split('data-text="Authorization"')[1]?.split('</ul>')[0] ?? '';
    const scopes = [...section.matchAll(/<code[^>]*>(https:\/\/[^<]+)<\/code>/g)].map((match) => shortName(match[1]));
    // Skip overloads with inconsistent requirements.
    if (methods.has(name) && methods.get(name).join() !== scopes.join()) methods.set(name, []);
    else methods.set(name, scopes);
  }
  if (![...methods.values()].some((scopes) => scopes.length)) throw new Error('No scopes found for ' + owner);
  for (const [name, scopes] of methods) {
    if (!scopes.length) continue;
    // Calendar lists full access first, even for read-only operations.
    const readOnly = scopes.indexOf('calendar.readonly');
    if (readOnly > 0) scopes.unshift(scopes.splice(readOnly, 1)[0]);
    add(service + '.' + owner, name, scopes);
  }
}

async function api(id, groups) {
  const [service, version] = id.split('_');
  const doc = JSON.parse(await download(`https://www.googleapis.com/discovery/v1/apis/${service}/${version}/rest`));
  for (const [calls, preferred] of Object.entries(groups)) {
    const parts = calls.split('.');
    const methods = parts.pop().split(' ');
    const resource = parts.reduce((parent, key) => parent.resources[key], doc);
    const name = parts.at(-1);
    const owner = id + '.' + name[0].toUpperCase() + name.slice(1) + 'Collection';
    for (const method of methods) {
      const scopes = resource.methods[method].scopes.map(shortName);
      if (!scopes.includes(preferred)) throw new Error(`Check ${owner}.${method} against the Discovery document`);
      add(owner, method === 'delete' ? 'remove' : method, [
        preferred,
        ...scopes.filter((scope) => scope !== preferred),
      ]);
    }
  }
}

async function main() {
  for (const [service, owners] of Object.entries(builtins)) {
    for (const owner of owners) await builtin(service, owner);
  }
  for (const [id, groups] of Object.entries(advanced)) await api(id, groups);
  for (const { methods } of rules.values()) {
    for (const key of Object.keys(methods)) methods[key] = methods[key].sort().join(' ');
  }
  const output = path.join(__dirname, '../typescript-plugin/scopes/rules.json');
  await fs.writeFile(output, JSON.stringify([...rules.values()], null, 2) + '\n');
}

main();
