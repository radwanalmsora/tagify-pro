import * as vscode from 'vscode';
import { isJsLikeLanguage, parseTags, ParseResult } from './tagParser';

interface Entry {
  version: number;
  result: ParseResult;
}

const cache = new WeakMap<vscode.TextDocument, Entry>();

/** Parses a document, re-using the previous result while the document version is unchanged. */
export function parseDocument(doc: vscode.TextDocument): ParseResult {
  const hit = cache.get(doc);
  if (hit && hit.version === doc.version) return hit.result;
  const result = parseTags(doc.getText(), { jsLike: isJsLikeLanguage(doc.languageId) });
  cache.set(doc, { version: doc.version, result });
  return result;
}
