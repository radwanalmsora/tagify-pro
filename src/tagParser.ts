/**
 * Tagify Pro — tag scanner.
 *
 * A fast, dependency-free, error-tolerant scanner that turns text into a flat
 * list of tag tokens and pairs opening tags with their closing partners.
 * It has no dependency on the VS Code API, so it can be unit tested in plain Node.
 */

export type TagKind = 'open' | 'close' | 'self';

export interface TagToken {
  kind: TagKind;
  /** Tag name exactly as written. Empty string for JSX/Vue fragments (`<>` / `</>`). */
  name: string;
  /** Offset of the `<` character. */
  start: number;
  /** Offset just after the closing `>` character. */
  end: number;
  /** Offset of the first character of the tag name. */
  nameStart: number;
  /** Offset just after the last character of the tag name. */
  nameEnd: number;
}

export interface ParseOptions {
  /** True for JavaScript / TypeScript family files (enables generics & comment heuristics). */
  jsLike: boolean;
}

export interface ParseResult {
  tags: TagToken[];
  /** partner[i] is the index of the paired tag for tags[i], or -1 when unpaired. */
  partner: number[];
}

const VOID_ELEMENTS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta',
  'param', 'source', 'track', 'wbr'
]);

const RAW_TEXT_ELEMENTS = new Set(['script', 'style']);

export const TAG_NAME_PATTERN = /^(?:[A-Za-z_$\u0080-\uFFFF][A-Za-z0-9_.:\-$\u0080-\uFFFF]*)?$/;

export function isNameStart(c: number): boolean {
  return (
    (c >= 65 && c <= 90) || // A-Z
    (c >= 97 && c <= 122) || // a-z
    c === 95 || // _
    c === 36 || // $
    c > 127
  );
}

export function isNameChar(c: number): boolean {
  return (
    isNameStart(c) ||
    (c >= 48 && c <= 57) || // 0-9
    c === 45 || // -
    c === 46 || // .
    c === 58 // :
  );
}

/**
 * Finds the `>` that terminates a tag whose name ends at `from`.
 * Understands quoted attributes and `{ ... }` expressions (JSX, Svelte, Astro).
 * Returns -1 when the tag is not terminated (or another tag starts first).
 */
function scanTagEnd(text: string, from: number): number {
  const n = text.length;
  let depth = 0;
  for (let j = from; j < n; j++) {
    const c = text.charCodeAt(j);
    if (c === 34 || c === 39 || (depth > 0 && c === 96)) {
      // " ' or ` (backticks only inside braces)
      const quote = c;
      j++;
      while (j < n) {
        const d = text.charCodeAt(j);
        if (d === 92 && depth > 0) {
          j += 2;
          continue;
        }
        if (d === quote) break;
        j++;
      }
      continue;
    }
    if (c === 123) {
      depth++;
    } else if (c === 125) {
      if (depth > 0) depth--;
    } else if (depth === 0) {
      if (c === 62) return j;
      if (c === 60) return -1;
    }
  }
  return -1;
}

function lineIsBlankBefore(text: string, index: number): boolean {
  for (let j = index - 1; j >= 0; j--) {
    const c = text.charCodeAt(j);
    if (c === 10) return true;
    if (c !== 32 && c !== 9 && c !== 13) return false;
  }
  return true;
}

function isGenericOrComparison(text: string, ltIndex: number): boolean {
  if (ltIndex === 0) return false;
  const p = text.charCodeAt(ltIndex - 1);
  // `Array<string>`, `a<b`, `fn()<T>`, `arr[0]<T>` are not JSX.
  return isNameChar(p) || p === 41 /* ) */ || p === 93 /* ] */;
}

export function parseTags(text: string, options: ParseOptions): ParseResult {
  const tags: TagToken[] = [];
  const n = text.length;
  const jsLike = options.jsLike;
  let i = 0;

  while (i < n) {
    const c = text.charCodeAt(i);

    if (c !== 60 /* < */) {
      if (jsLike && c === 47 /* / */) {
        const d = text.charCodeAt(i + 1);
        if (d === 42 /* * */) {
          const e = text.indexOf('*/', i + 2);
          i = e === -1 ? n : e + 2;
          continue;
        }
        if (d === 47 && lineIsBlankBefore(text, i)) {
          const e = text.indexOf('\n', i + 2);
          i = e === -1 ? n : e + 1;
          continue;
        }
      }
      i++;
      continue;
    }

    const next = text.charCodeAt(i + 1);

    if (next === 33 /* ! */) {
      if (text.startsWith('<!--', i)) {
        const e = text.indexOf('-->', i + 4);
        i = e === -1 ? n : e + 3;
      } else if (text.startsWith('<![CDATA[', i)) {
        const e = text.indexOf(']]>', i + 9);
        i = e === -1 ? n : e + 3;
      } else {
        const e = text.indexOf('>', i + 2);
        i = e === -1 ? n : e + 1;
      }
      continue;
    }
    if (next === 63 /* ? */) {
      const e = text.indexOf('?>', i + 2);
      i = e === -1 ? n : e + 2;
      continue;
    }
    if (next === 37 /* % */) {
      const e = text.indexOf('%>', i + 2);
      i = e === -1 ? n : e + 2;
      continue;
    }

    const closing = next === 47; /* / */
    const nameStart = i + (closing ? 2 : 1);
    let p = nameStart;
    while (p < n && isNameChar(text.charCodeAt(p))) p++;
    const name = text.slice(nameStart, p);

    if (closing) {
      if (name !== '' && !isNameStart(name.charCodeAt(0))) {
        i++;
        continue;
      }
      let q = p;
      while (q < n) {
        const w = text.charCodeAt(q);
        if (w === 32 || w === 9 || w === 10 || w === 13) q++;
        else break;
      }
      if (text.charCodeAt(q) !== 62) {
        i++;
        continue;
      }
      tags.push({ kind: 'close', name, start: i, end: q + 1, nameStart, nameEnd: p });
      i = q + 1;
      continue;
    }

    // Opening (or self-closing) tag.
    if (name === '') {
      if (text.charCodeAt(p) === 62 && !(jsLike && isGenericOrComparison(text, i))) {
        tags.push({ kind: 'open', name: '', start: i, end: p + 1, nameStart, nameEnd: p });
        i = p + 1;
      } else {
        i++;
      }
      continue;
    }
    if (!isNameStart(name.charCodeAt(0)) || (jsLike && isGenericOrComparison(text, i))) {
      i++;
      continue;
    }

    const gt = scanTagEnd(text, p);
    if (gt === -1) {
      i = p;
      continue;
    }

    let kind: TagKind = text.charCodeAt(gt - 1) === 47 ? 'self' : 'open';
    const lower = name.toLowerCase();
    if (kind === 'open' && !jsLike && VOID_ELEMENTS.has(lower)) kind = 'self';
    tags.push({ kind, name, start: i, end: gt + 1, nameStart, nameEnd: p });
    i = gt + 1;

    if (kind === 'open' && !jsLike && RAW_TEXT_ELEMENTS.has(lower)) {
      const re = new RegExp('</' + lower + '(?=[\\s>/])', 'ig');
      re.lastIndex = i;
      const m = re.exec(text);
      i = m ? m.index : n;
    }
  }

  return { tags, partner: pairTags(tags) };
}

function pairTags(tags: TagToken[]): number[] {
  const partner = new Array<number>(tags.length).fill(-1);
  const stack: number[] = [];
  for (let idx = 0; idx < tags.length; idx++) {
    const tag = tags[idx];
    if (tag.kind === 'open') {
      stack.push(idx);
    } else if (tag.kind === 'close') {
      for (let k = stack.length - 1; k >= 0; k--) {
        if (tags[stack[k]].name === tag.name) {
          partner[idx] = stack[k];
          partner[stack[k]] = idx;
          stack.length = k;
          break;
        }
      }
    }
  }
  return partner;
}

/** Index of the tag whose `[start, end]` range contains `offset`, or -1. */
export function findTagAt(result: ParseResult, offset: number): number {
  const { tags } = result;
  let lo = 0;
  let hi = tags.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const t = tags[mid];
    if (offset < t.start) hi = mid - 1;
    else if (offset > t.end) lo = mid + 1;
    else return mid;
  }
  return -1;
}

/** Index of the tag whose *name* fully contains `[from, to]` (inclusive ends), or -1. */
export function findTagByNameRange(result: ParseResult, from: number, to: number): number {
  const idx = findTagAt(result, from);
  if (idx === -1) return -1;
  const t = result.tags[idx];
  return t.nameStart <= from && to <= t.nameEnd ? idx : -1;
}

export interface EnclosingPair {
  open: number;
  close: number;
}

/** All element pairs that wrap `offset`, from the innermost to the outermost. */
export function findEnclosingPairs(result: ParseResult, offset: number): EnclosingPair[] {
  const { tags, partner } = result;
  const found: EnclosingPair[] = [];
  for (let idx = 0; idx < tags.length; idx++) {
    const t = tags[idx];
    if (t.kind !== 'open') continue;
    const close = partner[idx];
    if (close === -1) continue;
    if (t.start <= offset && offset <= tags[close].end) found.push({ open: idx, close });
  }
  found.sort((a, b) => (tags[a.close].end - tags[a.open].start) - (tags[b.close].end - tags[b.open].start));
  return found;
}

const JS_LIKE_LANGUAGES = new Set(['javascript', 'javascriptreact', 'typescript', 'typescriptreact']);

export function isJsLikeLanguage(languageId: string): boolean {
  return JS_LIKE_LANGUAGES.has(languageId);
}
