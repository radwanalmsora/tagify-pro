import * as vscode from 'vscode';
import { getConfig, isSupportedDocument } from './config';
import { isJsLikeLanguage } from './tagParser';
import { computeSyncEdits } from './syncEdits';

/**
 * Keeps paired tags in sync: when you edit the name of an opening or closing tag,
 * the partner tag is updated in the same undo step.
 */
export class TagRenamer implements vscode.Disposable {
  private readonly lastText = new Map<string, string>();
  private readonly busy = new Set<string>();
  private readonly disposables: vscode.Disposable[] = [];

  constructor() {
    this.disposables.push(
      vscode.workspace.onDidChangeTextDocument((e) => this.onChange(e)),
      vscode.workspace.onDidOpenTextDocument((d) => this.remember(d)),
      vscode.workspace.onDidCloseTextDocument((d) => this.lastText.delete(d.uri.toString())),
      vscode.window.onDidChangeActiveTextEditor((ed) => ed && this.remember(ed.document)),
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration('tagifyPro')) this.rememberAll();
      })
    );
    this.rememberAll();
  }

  private rememberAll(): void {
    for (const doc of vscode.workspace.textDocuments) this.remember(doc);
  }

  private remember(doc: vscode.TextDocument): void {
    const cfg = getConfig();
    const key = doc.uri.toString();
    if (!isSupportedDocument(doc, cfg)) {
      this.lastText.delete(key);
      return;
    }
    if (!this.lastText.has(key)) {
      const text = doc.getText();
      if (text.length <= cfg.maxFileSize) this.lastText.set(key, text);
    }
  }

  private onChange(e: vscode.TextDocumentChangeEvent): void {
    const doc = e.document;
    const cfg = getConfig();
    if (!isSupportedDocument(doc, cfg)) return;

    const key = doc.uri.toString();
    const oldText = this.lastText.get(key);
    const newText = doc.getText();
    if (newText.length > cfg.maxFileSize) {
      this.lastText.delete(key);
      return;
    }
    this.lastText.set(key, newText);

    if (!cfg.enabled || oldText === undefined || e.contentChanges.length === 0) return;
    if (this.busy.has(key)) return; // our own edit
    if (e.reason === vscode.TextDocumentChangeReason.Undo || e.reason === vscode.TextDocumentChangeReason.Redo) return;

    const edits = computeSyncEdits(
      oldText,
      newText,
      e.contentChanges.map((c) => ({ rangeOffset: c.rangeOffset, rangeLength: c.rangeLength, text: c.text })),
      isJsLikeLanguage(doc.languageId)
    );
    if (edits.length === 0) return;

    const editor = vscode.window.visibleTextEditors.find((ed) => ed.document === doc);
    if (!editor) return;

    const version = doc.version;
    void (async () => {
      if (doc.version !== version) return;
      this.busy.add(key);
      try {
        await editor.edit(
          (builder) => {
            for (const edit of edits) {
              builder.replace(new vscode.Range(doc.positionAt(edit.start), doc.positionAt(edit.end)), edit.text);
            }
          },
          { undoStopBefore: false, undoStopAfter: false }
        );
      } finally {
        this.busy.delete(key);
      }
    })();
  }

  dispose(): void {
    this.disposables.forEach((d) => d.dispose());
    this.lastText.clear();
    this.busy.clear();
  }
}
