import * as vscode from 'vscode';
import { getConfig, isSupportedDocument } from './config';
import { parseDocument } from './parseCache';
import { findEnclosingPairs, findTagAt, ParseResult, TAG_NAME_PATTERN, TagToken } from './tagParser';

function activeSupportedEditor(): vscode.TextEditor | undefined {
  const editor = vscode.window.activeTextEditor;
  if (!editor) return undefined;
  if (!isSupportedDocument(editor.document, getConfig())) {
    void vscode.window.showInformationMessage('Tagify Pro: this language is not enabled. Add it to "tagifyPro.languages".');
    return undefined;
  }
  return editor;
}

function nameRange(doc: vscode.TextDocument, tag: TagToken): vscode.Range {
  return new vscode.Range(doc.positionAt(tag.nameStart), doc.positionAt(tag.nameEnd));
}

function tagRange(doc: vscode.TextDocument, tag: TagToken): vscode.Range {
  return new vscode.Range(doc.positionAt(tag.start), doc.positionAt(tag.end));
}

/** The tag under the cursor, or the innermost wrapping element's opening tag. */
function resolveTagIndex(result: ParseResult, offset: number): number {
  const direct = findTagAt(result, offset);
  if (direct !== -1 && result.tags[direct].kind !== 'self') return direct;
  const pairs = findEnclosingPairs(result, offset);
  return pairs.length ? pairs[0].open : -1;
}

export async function renameTag(): Promise<void> {
  const editor = activeSupportedEditor();
  if (!editor) return;
  const doc = editor.document;
  const result = parseDocument(doc);
  const idx = resolveTagIndex(result, doc.offsetAt(editor.selection.active));
  if (idx === -1) {
    void vscode.window.showInformationMessage('Tagify Pro: place the cursor inside a tag first.');
    return;
  }
  const tag = result.tags[idx];
  const partnerIdx = result.partner[idx];

  const value = await vscode.window.showInputBox({
    title: 'Tagify Pro — Rename Tag',
    prompt: partnerIdx === -1 ? 'New tag name (no matching tag found)' : 'New tag name (both tags will be renamed)',
    value: tag.name,
    validateInput: (v) => (TAG_NAME_PATTERN.test(v) ? undefined : 'Invalid tag name')
  });
  if (value === undefined || value === tag.name) return;

  await editor.edit((b) => {
    b.replace(nameRange(doc, tag), value);
    if (partnerIdx !== -1) b.replace(nameRange(doc, result.tags[partnerIdx]), value);
  });
}

export function jumpToMatchingTag(): void {
  const editor = activeSupportedEditor();
  if (!editor) return;
  const doc = editor.document;
  const result = parseDocument(doc);
  const offset = doc.offsetAt(editor.selection.active);

  let target = -1;
  const direct = findTagAt(result, offset);
  if (direct !== -1 && result.partner[direct] !== -1) {
    target = result.partner[direct];
  } else {
    const pairs = findEnclosingPairs(result, offset);
    if (pairs.length) target = pairs[0].open;
  }
  if (target === -1) {
    void vscode.window.showInformationMessage('Tagify Pro: no matching tag found.');
    return;
  }
  const pos = doc.positionAt(result.tags[target].nameStart);
  editor.selection = new vscode.Selection(pos, pos);
  editor.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
}

export function selectElementContent(): void {
  const editor = activeSupportedEditor();
  if (!editor) return;
  const doc = editor.document;
  const result = parseDocument(doc);
  const sel = editor.selection;
  const selStart = doc.offsetAt(sel.start);
  const selEnd = doc.offsetAt(sel.end);

  const candidates: Array<[number, number]> = [];
  for (const pair of findEnclosingPairs(result, doc.offsetAt(sel.active))) {
    const open = result.tags[pair.open];
    const close = result.tags[pair.close];
    candidates.push([open.end, close.start], [open.start, close.end]);
  }
  const next = candidates.find(
    ([s, e]) => s <= selStart && e >= selEnd && (s < selStart || e > selEnd)
  );
  if (!next) return;
  editor.selection = new vscode.Selection(doc.positionAt(next[0]), doc.positionAt(next[1]));
}

function expandToBlankLine(doc: vscode.TextDocument, range: vscode.Range): vscode.Range {
  if (range.start.line !== range.end.line) return range;
  const line = doc.lineAt(range.start.line);
  const before = line.text.slice(0, range.start.character);
  const after = line.text.slice(range.end.character);
  if (before.trim() === '' && after.trim() === '') return line.rangeIncludingLineBreak;
  return range;
}

export async function unwrapTag(): Promise<void> {
  const editor = activeSupportedEditor();
  if (!editor) return;
  const doc = editor.document;
  const result = parseDocument(doc);
  const pairs = findEnclosingPairs(result, doc.offsetAt(editor.selection.active));
  if (!pairs.length) {
    void vscode.window.showInformationMessage('Tagify Pro: no wrapping tag found at the cursor.');
    return;
  }
  const open = result.tags[pairs[0].open];
  const close = result.tags[pairs[0].close];
  await editor.edit((b) => {
    b.delete(expandToBlankLine(doc, tagRange(doc, close)));
    b.delete(expandToBlankLine(doc, tagRange(doc, open)));
  });
}

interface Abbreviation {
  tag: string;
  id?: string;
  classes: string[];
}

function parseAbbreviation(input: string): Abbreviation | undefined {
  const m = /^([A-Za-z][\w:.-]*)?((?:[.#][\w-]+)*)$/.exec(input.trim());
  if (!m) return undefined;
  const result: Abbreviation = { tag: m[1] || 'div', classes: [] };
  for (const part of (m[2] || '').match(/[.#][\w-]+/g) ?? []) {
    if (part[0] === '#') result.id = part.slice(1);
    else result.classes.push(part.slice(1));
  }
  return result;
}

export async function wrapWithTag(): Promise<void> {
  const editor = activeSupportedEditor();
  if (!editor) return;
  const doc = editor.document;

  const input = await vscode.window.showInputBox({
    title: 'Tagify Pro — Wrap With Tag',
    prompt: 'Tag name — supports shortcuts like  section.hero#top  or  ul.list',
    value: 'div',
    validateInput: (v) => (parseAbbreviation(v) ? undefined : 'Use a tag name, optionally followed by .class or #id')
  });
  if (input === undefined) return;
  const abbr = parseAbbreviation(input);
  if (!abbr) return;

  const classAttr = doc.languageId === 'javascriptreact' || doc.languageId === 'typescriptreact' ? 'className' : 'class';
  let open = `<${abbr.tag}`;
  if (abbr.id) open += ` id="${abbr.id}"`;
  if (abbr.classes.length) open += ` ${classAttr}="${abbr.classes.join(' ')}"`;
  open += '>';
  const close = `</${abbr.tag}>`;

  const eol = doc.eol === vscode.EndOfLine.CRLF ? '\r\n' : '\n';
  const unit = editor.options.insertSpaces ? ' '.repeat(Number(editor.options.tabSize) || 2) : '\t';

  await editor.edit((b) => {
    for (const sel of editor.selections) {
      if (!sel.isEmpty && sel.isSingleLine) {
        b.replace(sel, open + doc.getText(sel) + close);
        continue;
      }
      const first = doc.lineAt(sel.start.line);
      const lastLine = sel.isEmpty || sel.end.character > 0 ? sel.end.line : Math.max(sel.start.line, sel.end.line - 1);
      const last = doc.lineAt(lastLine);
      const indent = first.text.slice(0, first.firstNonWhitespaceCharacterIndex);
      const body: string[] = [];
      for (let ln = first.lineNumber; ln <= last.lineNumber; ln++) {
        const text = doc.lineAt(ln).text;
        body.push(text.length ? unit + text : text);
      }
      b.replace(
        new vscode.Range(first.range.start, last.range.end),
        `${indent}${open}${eol}${body.join(eol)}${eol}${indent}${close}`
      );
    }
  });
}
