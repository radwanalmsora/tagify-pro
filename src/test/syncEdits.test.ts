import { test } from 'node:test';
import * as assert from 'node:assert';
import { computeSyncEdits, RawChange } from '../syncEdits';

/** Applies user changes (offsets refer to the original text), then the computed sync edits. */
function simulate(oldText: string, changes: RawChange[], jsLike = false): string {
  let text = oldText;
  for (const c of [...changes].sort((a, b) => b.rangeOffset - a.rangeOffset)) {
    text = text.slice(0, c.rangeOffset) + c.text + text.slice(c.rangeOffset + c.rangeLength);
  }
  const edits = computeSyncEdits(oldText, text, changes, jsLike);
  for (const e of [...edits].sort((a, b) => b.start - a.start)) {
    text = text.slice(0, e.start) + e.text + text.slice(e.end);
  }
  return text;
}

test('typing in the opening tag updates the closing tag', () => {
  const out = simulate('<div>hi</div>', [{ rangeOffset: 4, rangeLength: 0, text: 'x' }]);
  assert.strictEqual(out, '<divx>hi</divx>');
});

test('typing in the closing tag updates the opening tag', () => {
  const out = simulate('<div>hi</div>', [{ rangeOffset: 12, rangeLength: 0, text: 's' }]);
  assert.strictEqual(out, '<divs>hi</divs>');
});

test('deleting characters keeps tags in sync', () => {
  const out = simulate('<section>a</section>', [{ rangeOffset: 7, rangeLength: 1, text: '' }]);
  assert.strictEqual(out, '<sectio>a</sectio>');
});

test('replacing the whole name', () => {
  const out = simulate('<div class="a">x</div>', [{ rangeOffset: 1, rangeLength: 3, text: 'article' }]);
  assert.strictEqual(out, '<article class="a">x</article>');
});

test('emptying a name turns the pair into a fragment', () => {
  const out = simulate('<b>x</b>', [{ rangeOffset: 1, rangeLength: 1, text: '' }]);
  assert.strictEqual(out, '<>x</>');
});

test('typing into a fragment creates a named pair', () => {
  const out = simulate('<>x</>', [{ rangeOffset: 1, rangeLength: 0, text: 'p' }], true);
  assert.strictEqual(out, '<p>x</p>');
});

test('nested tags only touch their own partner', () => {
  const out = simulate('<div><span>a</span></div>', [{ rangeOffset: 10, rangeLength: 0, text: 'n' }]);
  assert.strictEqual(out, '<div><spann>a</spann></div>');
});

test('multi-cursor edits in different pairs', () => {
  const out = simulate('<a>1</a><b>2</b>', [
    { rangeOffset: 2, rangeLength: 0, text: 'x' },
    { rangeOffset: 10, rangeLength: 0, text: 'y' }
  ]);
  assert.strictEqual(out, '<ax>1</ax><by>2</by>');
});

test('multi-cursor edits in both tags of one pair are left alone', () => {
  const changes: RawChange[] = [
    { rangeOffset: 2, rangeLength: 0, text: 'x' },
    { rangeOffset: 7, rangeLength: 0, text: 'x' }
  ];
  const text = '<ax>1</ax>';
  assert.deepStrictEqual(computeSyncEdits('<a>1</a>', text, changes, false), []);
});

test('edits outside tag names are ignored', () => {
  assert.deepStrictEqual(
    computeSyncEdits('<div>hi</div>', '<div>hxi</div>', [{ rangeOffset: 6, rangeLength: 0, text: 'x' }], false),
    []
  );
});

test('typing a space or > after the name is ignored', () => {
  assert.deepStrictEqual(
    computeSyncEdits('<div></div>', '<div ></div>', [{ rangeOffset: 4, rangeLength: 0, text: ' ' }], false),
    []
  );
});

test('unpaired tags are never touched', () => {
  assert.deepStrictEqual(
    computeSyncEdits('<div>', '<divx>', [{ rangeOffset: 4, rangeLength: 0, text: 'x' }], false),
    []
  );
});

test('TypeScript generics are not treated as tags', () => {
  const old = 'const a: Array<string> = []; <p></p>';
  const edits = computeSyncEdits(old, old.replace('Array<string>', 'Array<strings>'), [
    { rangeOffset: 19, rangeLength: 0, text: 's' }
  ], true);
  assert.deepStrictEqual(edits, []);
});
