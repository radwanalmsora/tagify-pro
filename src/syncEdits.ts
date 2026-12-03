import {
  findTagByNameRange,
  isNameChar,
  parseTags,
  ParseResult,
  TAG_NAME_PATTERN
} from './tagParser';

const MAX_EDIT_LENGTH = 128;
const NON_NAME_CHARS = /[^A-Za-z0-9_.:\-$\u0080-\uFFFF]/;

export interface RawChange {
  rangeOffset: number;
  rangeLength: number;
  text: string;
}

export interface SyncEdit {
  /** Offsets in the NEW document. */
  start: number;
  end: number;
  text: string;
}

let parsedCache: { text: string; jsLike: boolean; result: ParseResult } | undefined;

function parseOld(oldText: string, jsLike: boolean): ParseResult {
  if (parsedCache && parsedCache.jsLike === jsLike && parsedCache.text === oldText) return parsedCache.result;
  const result = parseTags(oldText, { jsLike });
  parsedCache = { text: oldText, jsLike, result };
  return result;
}

function onlyNameChars(s: string): boolean {
  for (let i = 0; i < s.length; i++) if (!isNameChar(s.charCodeAt(i))) return false;
  return true;
}

/**
 * Pure function that decides which partner-tag edits are needed after a document change.
 * Exported for testing.
 */
export function computeSyncEdits(oldText: string, newText: string, changes: RawChange[], jsLike: boolean): SyncEdit[] {
  // Cheap pre-filter: every change must be a small edit located inside a tag name.
  for (const c of changes) {
    if (c.text.length > MAX_EDIT_LENGTH || c.rangeLength > MAX_EDIT_LENGTH) return [];
    if (NON_NAME_CHARS.test(c.text)) return [];
    let j = c.rangeOffset;
    while (j > 0 && isNameChar(oldText.charCodeAt(j - 1))) j--;
    const before = oldText.charCodeAt(j - 1);
    const isTagNamePosition = before === 60 || (before === 47 && oldText.charCodeAt(j - 2) === 60);
    if (!isTagNamePosition) return [];
    if (!onlyNameChars(oldText.slice(c.rangeOffset, c.rangeOffset + c.rangeLength))) return [];
  }

  const old = parseOld(oldText, jsLike);

  const deltaEnd = (p: number): number => {
    let d = 0;
    for (const c of changes) if (c.rangeOffset + c.rangeLength <= p) d += c.text.length - c.rangeLength;
    return d;
  };
  const deltaStart = (p: number): number => {
    let d = 0;
    for (const c of changes) {
      if (c.rangeOffset + c.rangeLength <= p && c.rangeOffset < p) d += c.text.length - c.rangeLength;
    }
    return d;
  };

  const edited = new Set<number>();
  for (const c of changes) {
    const idx = findTagByNameRange(old, c.rangeOffset, c.rangeOffset + c.rangeLength);
    if (idx !== -1 && old.partner[idx] !== -1) edited.add(idx);
  }

  const edits: SyncEdit[] = [];
  const handled = new Set<number>();
  for (const idx of edited) {
    const partnerIdx = old.partner[idx];
    if (edited.has(partnerIdx) || handled.has(partnerIdx)) continue;
    handled.add(idx);

    const tag = old.tags[idx];
    const partner = old.tags[partnerIdx];

    const newName = newText.slice(tag.nameStart + deltaStart(tag.nameStart), tag.nameEnd + deltaEnd(tag.nameEnd));
    if (!TAG_NAME_PATTERN.test(newName)) continue;

    const ps = partner.nameStart + deltaEnd(partner.nameStart);
    const pe = partner.nameEnd + deltaEnd(partner.nameEnd);
    if (newText.slice(ps, pe) !== partner.name) continue; // safety net
    if (newName === partner.name) continue;

    edits.push({ start: ps, end: pe, text: newName });
  }
  return edits;
}
