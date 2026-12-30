# Google Apps Script for VS Code

The [Google Apps Script extension](https://marketplace.visualstudio.com/items?itemName=labnol.google-apps-script) adds Apps Script support to Visual Studio Code. It turns on when the folder you open has an `appsscript.json` or `.clasp.json` file, at the top level or one folder down such as `src`, and there is nothing to configure.

## Installation

**[Install Google Apps Script from the Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=labnol.google-apps-script)** for VS Code 1.90 or later.

The extension is also available on the [Open VSX Registry](https://open-vsx.org/extension/labnol/google-apps-script). Install it directly in [Antigravity](https://labnol.github.io/vscode-google-apps-script/install/?editor=antigravity), [Cursor](https://labnol.github.io/vscode-google-apps-script/install/?editor=cursor) or [Grok Build](https://labnol.github.io/vscode-google-apps-script/install/?editor=grok-build).

### Install from a VSIX file

For other editors based on VS Code, use the steps below if your editor supports VSIX installation.

1. Download the `.vsix` file from the [latest release](https://github.com/labnol/vscode-google-apps-script/releases/latest).
2. Open the Command Palette (`Cmd+Shift+P` on macOS or `Ctrl+Shift+P` on Windows and Linux).
3. Run **Extensions: Install from VSIX…** and select the downloaded file.

## Features

### Autocomplete for Apps Script services

`SpreadsheetApp`, `GmailApp`, `DriveApp` and the other Apps Script services get completions, parameter hints and inline documentation, without an `npm install`. The types come from [@types/google-apps-script](https://www.npmjs.com/package/@types/google-apps-script) and ship inside the extension.

![Autocomplete for SpreadsheetApp.get, listing getActive, getActiveSheet and other matches, with the signature of getActive beside the list.](images/autocomplete.png)

If your project installs its own copy of `@types/google-apps-script`, the extension loads your copy in place of the bundled one.

### Help with the manifest

`appsscript.json` and `.clasp.json` get completions, hover documentation and validation, so a wrong value is underlined as you type.

![The three valid runtimeVersion values offered inside appsscript.json.](images/manifest.png)

### Find missing OAuth scopes

If you list `oauthScopes` in `appsscript.json`, VS Code underlines calls that need a missing permission. Open Quick Fix (`Cmd+.` on macOS or `Ctrl+.` on Windows and Linux) to add the suggested scope to the nearest manifest. For example, `UrlFetchApp.fetch()` needs `script.external_request`.

![VS Code underlines fetch in UrlFetchApp.fetch and offers to add script.external_request to appsscript.json.](images/oauth-scopes.png)

The check recognizes alternative scopes. For example, `SpreadsheetApp.getActiveSpreadsheet()` accepts either `spreadsheets.currentonly` or `spreadsheets`, while `openById()` needs `spreadsheets`.

The extension checks [supported methods](typescript-plugin/scopes/rules.json) offline, including selected calls to enabled advanced services. If you omit `oauthScopes`, [Apps Script detects scopes automatically](https://developers.google.com/apps-script/concepts/scopes) and the extension leaves the manifest alone.

### Advanced services check

`Drive`, `Gmail`, `Sheets` and the other [advanced services](https://developers.google.com/apps-script/guides/services/advanced) only work after the manifest enables them. The extension underlines a service that the nearest `appsscript.json`, in the file's folder or above it, does not enable. A quick fix adds the service to that manifest and saves it.

![A warning under Drive in Drive.Files.list, saying that appsscript.json does not enable the service, with a Quick Fix link below it.](images/advanced-services.png)

If the script uses a standard Google Cloud project, enable the API in that project as well.

### Call server functions from HTML

In an HTML file, type `google.script.run.` inside a `<script>` block to see the public functions in your Apps Script project. Suggestions also work after `withSuccessHandler()`, `withFailureHandler()` and `withUserObject()`.

![VS Code suggests sendCampaign, sendPreview, sendReminder and sendTestEmail from Mail.gs as you type in Sidebar.html.](images/script-run.png)

Type `(` to see the parameters and JSDoc, or press `F12` on the function name to open its server-side definition. VS Code flags misspelled names and private functions such as `sendEmail_()` that [HTML pages cannot call](https://developers.google.com/apps-script/guides/html/communication#private_functions).

### Find broken function references

Type a function name inside the quotes in `Menu.addItem()`, `ScriptApp.newTrigger()` or `Action.setFunctionName()`. Press `Ctrl+Space` for suggestions or `F12` to jump to the function, even if its file is closed.

If the function is missing, open Quick Fix (`Cmd+.` on macOS or `Ctrl+.` on Windows and Linux) to correct a typo or create the function.

![VS Code underlines sendEmals in a menu item and offers to change it to sendEmails or create the missing function.](images/handler-fixes.png)

The check uses VS Code's JavaScript and TypeScript language service. It looks for top-level functions in the project and follows exports from `src/index.js` in the [Apps Script Starter Kit](https://github.com/labnol/apps-script-starter). It skips dynamic names, dotted names such as `Library.run`, and missing-function warnings in other module builds.

### Open your Apps Script project

Open the Command Palette (`Cmd+Shift+P` on macOS or `Ctrl+Shift+P` on Windows and Linux) and type `Google Apps Script`. You can open the editor, executions, triggers or project settings in your browser, or copy the script ID to the clipboard.

![VS Code with the Mail Merge project open in the Explorer and all five Google Apps Script commands in the Command Palette above Code.js.](images/project-commands.png)

The commands read `scriptId` from the nearest `.clasp.json` in the active file's folder or a parent folder within the workspace. If there's no match, the extension uses the only project in the workspace or lets you choose one.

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

## Google Apps Script Resources

- [Apps Script Starter Kit](https://github.com/labnol/apps-script-starter) - A template for developing Google Apps Script projects locally with Vite and `@google/clasp`.
- [Google Apps Script Snippets](https://www.labnol.org/topic/google-apps-script) - A library of useful Google Apps Script code snippets.
- [Google Apps Script for Developers](https://www.youtube.com/watch?v=KxdCIbeO4Uk) - A guide to building Google Workspace add-ons inside Visual Studio Code.

## License

[MIT](LICENSE.md) · Built by [Amit Agarwal](https://www.labnol.org/) at [Digital Inspiration](https://digitalinspiration.com/).
