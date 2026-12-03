import * as vscode from 'vscode';
import { getConfig, isSupportedDocument } from './config';
import { TagRenamer } from './renamer';
import { TagHighlighter } from './highlighter';
import * as commands from './commands';

export function activate(context: vscode.ExtensionContext): void {
  const renamer = new TagRenamer();
  const highlighter = new TagHighlighter();

  const statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 90);
  statusBar.command = 'tagifyPro.toggle';

  const refreshStatusBar = (): void => {
    const cfg = getConfig();
    const editor = vscode.window.activeTextEditor;
    if (!cfg.showStatusBar || !editor || !isSupportedDocument(editor.document, cfg)) {
      statusBar.hide();
      return;
    }
    if (cfg.enabled) {
      statusBar.text = '$(tag) Tagify Pro';
      statusBar.tooltip = 'Tagify Pro is active — paired tags stay in sync. Click to turn off.';
      statusBar.backgroundColor = undefined;
    } else {
      statusBar.text = '$(circle-slash) Tagify Pro: Off';
      statusBar.tooltip = 'Tagify Pro is paused. Click to turn on.';
      statusBar.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
    }
    statusBar.show();
  };

  context.subscriptions.push(
    renamer,
    highlighter,
    statusBar,
    vscode.window.onDidChangeActiveTextEditor(refreshStatusBar),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('tagifyPro')) refreshStatusBar();
    }),
    vscode.commands.registerCommand('tagifyPro.toggle', async () => {
      const config = vscode.workspace.getConfiguration('tagifyPro');
      const next = !getConfig().enabled;
      await config.update('enabled', next, vscode.ConfigurationTarget.Global);
      void vscode.window.setStatusBarMessage(`Tagify Pro ${next ? 'enabled' : 'disabled'}`, 2500);
    }),
    vscode.commands.registerCommand('tagifyPro.renameTag', commands.renameTag),
    vscode.commands.registerCommand('tagifyPro.wrapWithTag', commands.wrapWithTag),
    vscode.commands.registerCommand('tagifyPro.unwrapTag', commands.unwrapTag),
    vscode.commands.registerCommand('tagifyPro.jumpToMatchingTag', commands.jumpToMatchingTag),
    vscode.commands.registerCommand('tagifyPro.selectElementContent', commands.selectElementContent)
  );

  refreshStatusBar();
}

export function deactivate(): void {
  // Everything is disposed through context.subscriptions.
}
