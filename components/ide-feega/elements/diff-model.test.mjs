import assert from 'node:assert/strict';
import test from 'node:test';
import { camelToKebab, createDiffStore, rgbToHex } from './diff-model.mjs';

test('camelToKebab and rgbToHex normalize CSS values cleanly', () => {
  assert.equal(camelToKebab('borderRadius'), 'border-radius');
  assert.equal(camelToKebab('backgroundColor'), 'background-color');
  assert.equal(rgbToHex('rgb(56, 189, 248)'), '#38bdf8');
  assert.equal(rgbToHex('#ABCDEF'), '#abcdef');
  assert.equal(rgbToHex('invalid', '#112233'), '#112233');
});

test('createDiffStore records edits, emits source-annotated CSS diffs, and clears', () => {
  const store = createDiffStore();
  assert.equal(store.count(), 0);
  assert.match(store.formatCss(), /Select & tweak/);

  store.record('#el-card', 'padding', '24px', 'src/Card.tsx:12');
  store.record('#el-card', 'borderRadius', '16px');
  assert.equal(store.count(), 2);

  const css = store.formatCss();
  assert.match(css, /\/\* source: src\/Card\.tsx:12 \*\//);
  assert.match(css, /padding: 24px;/);
  assert.match(css, /border-radius: 16px;/);

  store.clear();
  assert.equal(store.count(), 0);
});
