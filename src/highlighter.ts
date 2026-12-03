import * as vscode from 'vscode';
import { getConfig, isSupportedDocument, TagifyConfig } from './config';
import { parseDocument } from './parseCache';
import { findTagAt, TagToken } from './tagParser';

const MAX_CURSORS = 8;

/** Highlights the opening and closing tag of the element under the cursor. */
export class TagHighlighter implements vscode.Disposable {
  private decoration: vscode.TextEditorDecorationType | undefined;
  private decorationKey = '';
  private timer: ReturnType<typeof setTimeout> | undefined;
  private readonly disposables: vscode.Disposable[] = [];

  constructor() {
    this.disposables.push(
      vscode.window.onDidChangeTextEditorSelection((e) => this.schedule(e.textEditor)),
      vscode.window.onDidChangeActiveTextEditor((ed) => ed && this.schedule(ed)),
      vscode.workspace.onDidChangeTextDocument((e) => {
        const ed = vscode.window.activeTextEditor;
        if (ed && ed.document === e.document) this.schedule(ed);
      }),
      vscode.workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration('tagifyPro')) {
          for (const ed of vscode.window.visibleTextEditors) this.update(ed);
        }
      })
    );
    for (const ed of vscode.window.visibleTextEditors) this.schedule(ed);
  }

  private schedule(editor: vscode.TextEditor): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.update(editor), 50);
  }

  private getDecoration(cfg: TagifyConfig): vscode.TextEditorDecorationType {
    const key = `${cfg.highlightStyle}|${cfg.highlightColor}`;
    if (this.decoration && this.decorationKey === key) return this.decoration;
    this.decoration?.dispose();

    const color = cfg.highlightColor.trim();
    const strong: string | vscode.ThemeColor = color || new vscode.ThemeColor('editorBracketMatch.border');
    const soft: string | vscode.ThemeColor = color
      ? /^#[0-9a-f]{6}$/i.test(color) ? color + '33' : color
      : new vscode.ThemeColor('editorBracketMatch.background');

    let options: vscode.DecorationRenderOptions;
    if (cfg.highlightStyle === 'box') {
      options = { border: '1px solid', borderColor: strong, borderRadius: '3px', backgroundColor: soft };
    } else if (cfg.highlightStyle === 'background') {
      options = { backgroundColor: color ? soft : new vscode.ThemeColor('editor.wordHighlightBackground') };
    } else {
      options = { borderStyle: 'solid', borderWidth: '0 0 2px 0', borderColor: strong };
    }
    this.decoration = vscode.window.createTextEditorDecorationType(options);
    this.decorationKey = key;
    return this.decoration;
  }

  private update(editor: vscode.TextEditor): void {
    const cfg = getConfig();
    const doc = editor.document;
    if (!cfg.enabled || !cfg.highlightEnabled || !isSupportedDocument(doc, cfg)) {
      if (this.decoration) editor.setDecorations(this.decoration, []);
      return;
    }
    if (doc.getText().length > cfg.maxFileSize) {
      if (this.decoration) editor.setDecorations(this.decoration, []);
      return;
    }

    const result = parseDocument(doc);
    const ranges: vscode.Range[] = [];
    for (const sel of editor.selections.slice(0, MAX_CURSORS)) {
      const idx = findTagAt(result, doc.offsetAt(sel.active));
      if (idx === -1 || result.partner[idx] === -1) continue;
      ranges.push(rangeOf(doc, result.tags[idx]), rangeOf(doc, result.tags[result.partner[idx]]));
    }
    editor.setDecorations(this.getDecoration(cfg), ranges);
  }

  dispose(): void {
    if (this.timer) clearTimeout(this.timer);
    this.decoration?.dispose();
    this.disposables.forEach((d) => d.dispose());
  }
}

/** Range of the tag name; for fragments (`<>`) the whole tag is used so something is visible. */
function rangeOf(doc: vscode.TextDocument, tag: TagToken): vscode.Range {
  if (tag.name === '') return new vscode.Range(doc.positionAt(tag.start), doc.positionAt(tag.end));
  return new vscode.Range(doc.positionAt(tag.nameStart), doc.positionAt(tag.nameEnd));
}

