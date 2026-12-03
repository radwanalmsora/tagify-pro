import { test } from 'node:test';
import * as assert from 'node:assert';
import { parseTags, findTagByNameRange, findEnclosingPairs, TAG_NAME_PATTERN } from '../tagParser';

const html = { jsLike: false };
const jsx = { jsLike: true };

function names(text: string, opts = html): string[] {
  return parseTags(text, opts).tags.map((t) => `${t.kind}:${t.name}`);
}

test('pairs simple nested HTML', () => {
  const r = parseTags('<div><span>hi</span></div>', html);
  assert.strictEqual(r.tags.length, 4);
  assert.strictEqual(r.partner[0], 3);
  assert.strictEqual(r.partner[1], 2);
});

test('void elements and self-closing tags are not paired', () => {
  assert.deepStrictEqual(names('<div><br><img src="a.png"><input/></div>'), [
    'open:div', 'self:br', 'self:img', 'self:input', 'close:div'
  ]);
});

test('ignores comments, doctype, php and cdata', () => {
  const text = '<!DOCTYPE html><!-- <b> --><?php echo "<i>"; ?><![CDATA[ <u> ]]><p></p>';
  assert.deepStrictEqual(names(text), ['open:p', 'close:p']);
});

test('attributes containing > and quotes', () => {
  const r = parseTags('<a href="x>y" title=\'a>b\'>t</a>', html);
  assert.strictEqual(r.tags.length, 2);
  assert.strictEqual(r.partner[0], 1);
});

test('JSX expressions in attributes', () => {
  const text = '<Foo bar={a > b ? "x>" : `y>`} onClick={() => go()}>t</Foo>';
  const r = parseTags(text, jsx);
  assert.strictEqual(r.tags.length, 2);
  assert.strictEqual(r.partner[0], 1);
});

test('JSX fragments pair up', () => {
  const r = parseTags('<><A /></>', jsx);
  assert.deepStrictEqual(r.tags.map((t) => t.kind), ['open', 'self', 'close']);
  assert.strictEqual(r.partner[0], 2);
});

test('TypeScript generics are not tags', () => {
  const text = 'const a: Array<string> = []; function f<T>(x: Map<K, V>) {}\nreturn <div></div>;';
  assert.deepStrictEqual(names(text, jsx), ['open:div', 'close:div']);
});

test('JS comments are skipped in JSX files', () => {
  const text = '/* <b> */\n// <i>\n<div>{/* </div> */}</div>';
  assert.deepStrictEqual(names(text, jsx), ['open:div', 'close:div']);
});

test('script and style content is skipped in HTML', () => {
  const text = '<script>if (a<b && c>d) { x = "</p>" }</script><p></p>';
  assert.deepStrictEqual(names(text), ['open:script', 'close:script', 'open:p', 'close:p']);
});

test('unclosed inner tag does not break outer pair', () => {
  const r = parseTags('<ul><li>a<li>b</ul>', html);
  assert.strictEqual(r.partner[0], 3);
});

test('unterminated tag while typing is ignored', () => {
  assert.deepStrictEqual(names('<div\n<p>x</p>'), ['open:p', 'close:p']);
});

test('name range lookup and enclosing pairs', () => {
  const text = '<div><span>x</span></div>';
  const r = parseTags(text, html);
  assert.strictEqual(findTagByNameRange(r, 2, 4), 0);
  assert.strictEqual(findTagByNameRange(r, 0, 4), -1);
  const pairs = findEnclosingPairs(r, 12);
  assert.strictEqual(pairs.length, 2);
  assert.strictEqual(r.tags[pairs[0].open].name, 'span');
});

test('tag name pattern', () => {
  assert.ok(TAG_NAME_PATTERN.test(''));
  assert.ok(TAG_NAME_PATTERN.test('my-element'));
  assert.ok(TAG_NAME_PATTERN.test('Foo.Bar'));
  assert.ok(!TAG_NAME_PATTERN.test('1abc'));
  assert.ok(!TAG_NAME_PATTERN.test('a b'));
});
