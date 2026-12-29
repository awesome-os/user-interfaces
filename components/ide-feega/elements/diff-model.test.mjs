import assert from 'node:assert/strict';
import test from 'node:test';
import {
  camelToKebab,
  createDiffStore,
  createMemoryStoragePort,
  rgbToHex,
} from './diff-model.mjs';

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

test('undo/redo history and remove() keep CSS diff consistent', () => {
  const store = createDiffStore();
  assert.equal(store.canUndo(), false);
  assert.equal(store.canRedo(), false);

  store.record('#el-card', 'padding', '16px', 'src/Card.tsx:12');
  store.record('#el-card', 'padding', '32px');
  assert.equal(store.record('#el-card', 'padding', '32px'), false);
  assert.equal(store.canUndo(), true);

  const u1 = store.undo();
  assert.deepEqual(u1, { selector: '#el-card', prop: 'padding', value: '16px' });
  assert.equal(store.canRedo(), true);
  assert.match(store.formatCss(), /padding: 16px;/);

  const r1 = store.redo();
  assert.deepEqual(r1, { selector: '#el-card', prop: 'padding', value: '32px' });
  assert.match(store.formatCss(), /padding: 32px;/);

  assert.equal(store.remove('#el-card', 'padding'), true);
  assert.equal(store.count(), 0);
  store.undo();
  assert.equal(store.count(), 1);
  assert.match(store.formatCss(), /padding: 32px;/);
});

test('snapshot export/import round-trips through StoragePort and rejects invalid data', async () => {
  const port = createMemoryStoragePort();
  const store = createDiffStore();
  store.record('#el-card', 'opacity', '0.85', 'src/Card.tsx:12');
  store.record('#el-cta', 'backgroundColor', '#22c55e', 'src/Card.tsx:18');

  const json = store.exportSnapshot();
  await port.put('snapshot.v1.json', new TextEncoder().encode(json));
  assert.equal(await port.has('snapshot.v1.json'), true);

  const loaded = new TextDecoder().decode(await port.get('snapshot.v1.json'));
  const restored = createDiffStore();
  assert.equal(restored.importSnapshot(loaded), 2);
  assert.match(restored.formatCss(), /opacity: 0\.85;/);
  assert.match(restored.formatCss(), /background-color: #22c55e;/);

  assert.throws(() => restored.importSnapshot('{"schemaVersion":99}'), /Invalid feega-diff-snapshot/);
  assert.equal(await port.delete('snapshot.v1.json'), true);
  assert.deepEqual(await port.list(), []);
});
