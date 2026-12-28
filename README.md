# Google Apps Script for VS Code

The [Google Apps Script extension](https://marketplace.visualstudio.com/items?itemName=labnol.google-apps-script) adds Apps Script support to Visual Studio Code. It turns on when the folder you open has an `appsscript.json` or `.clasp.json` file, at the top level or one folder down such as `src`, and there is nothing to configure.

## Features

### Autocomplete for Apps Script services

`SpreadsheetApp`, `GmailApp`, `DriveApp` and the other Apps Script services get completions, parameter hints and inline documentation, without an `npm install`. The types come from [@types/google-apps-script](https://www.npmjs.com/package/@types/google-apps-script) and ship inside the extension.

![Autocomplete for SpreadsheetApp.get, listing getActive, getActiveSheet and other matches, with the signature of getActive beside the list.](images/autocomplete.png)

If your project installs its own copy of `@types/google-apps-script`, the extension loads your copy in place of the bundled one.

### Help with the manifest

`appsscript.json` and `.clasp.json` get completions, hover documentation and validation, so a wrong value is underlined as you type.

![The three valid runtimeVersion values offered inside appsscript.json.](images/manifest.png)

### Snippets

Type a prefix in a JavaScript file and press `Tab`.

| Prefix           | Inserts                                                  |
| ---------------- | -------------------------------------------------------- |
| `onOpen`         | A simple trigger that adds a custom menu                 |
| `onEdit`         | A simple trigger that runs when a user edits a cell      |
| `onInstall`      | A simple trigger that runs when the add-on is installed  |
| `doGet`          | A web app entry point for GET requests                   |
| `doPost`         | A web app entry point for POST requests, with JSON reply |
| `customfunction` | A custom function for Google Sheets formulas             |
| `newTrigger`     | A time-driven trigger                                    |

### `.gs` files

Files that end in `.gs` open as JavaScript.

## Upgrading from the extension pack

Earlier versions of this extension were an extension pack that installed 19 general-purpose extensions, among them Vim, GitLens and the Dracula theme. The extension no longer installs any other extension.

Extensions that the pack installed earlier stay on your computer after the update. Open the Extensions view and uninstall the ones you do not use.

## Google Apps Script Resources

- [Apps Script Starter Kit](https://github.com/labnol/apps-script-starter) - A template for developing Google Apps Script projects locally with Vite and `@google/clasp`.
- [Google Apps Script Snippets](https://www.labnol.org/topic/google-apps-script) - A library of useful Google Apps Script code snippets.
- [Google Apps Script for Developers](https://www.youtube.com/watch?v=KxdCIbeO4Uk) - A guide to building Google Workspace add-ons inside Visual Studio Code.

## Google Apps Script Developer

[Amit Agarwal](https://www.labnol.org/about) is a web geek, Google Developers Expert, Google Cloud Champion Innovator, Microsoft MVP alumni and author of [labnol.org](https://www.labnol.org/), a popular tech how-to website.

- Explore Google Workspace add-ons [Digital Inspiration](https://digitalinspiration.com/).
- Reach him on Twitter [@labnol](https://twitter.com/labnol)
- Send him an email `amit@labnol.org`
