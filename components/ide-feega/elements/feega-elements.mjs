/**
 * @file components/ide-feega/elements/feega-elements.mjs
 * @description Zero-Vite, zero-bundler Web Components replacing Feega's
 * SvelteKit/Vite shell with native CustomElements (`--osm-*` compatible):
 *   - <feega-canvas>
 *   - <feega-properties-panel>
 *   - <feega-diff-panel>
 *   - <feega-studio>
 *
 * Includes Undo/Redo history (Ctrl+Z / Ctrl+Shift+Z), live CSS & JSON export,
 * and StoragePort persistence (auto-save / restore across reloads).
 */
import { createBrowserStoragePort, createDiffStore, rgbToHex } from './diff-model.mjs';

const SNAPSHOT_KEY = 'snapshot.v1.json';

const BASE_CSS = `
  :root {
    --osm-bg: #0b0e14;
    --osm-panel: #111622;
    --osm-card: #161d2e;
    --osm-border: #243047;
    --osm-fg: #e6edf6;
    --osm-muted: #8b9bb5;
    --osm-accent: #38bdf8;
    --osm-ok: #22c55e;
  }
  feega-studio {
    display: grid;
    grid-template-columns: 1fr 330px;
    flex: 1;
    min-height: 0;
  }
  @media (max-width: 900px) {
    feega-studio { grid-template-columns: 1fr; }
  }
  feega-canvas {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 16px;
    padding: 28px;
    background: radial-gradient(circle at 50% 30%, #141c2e, var(--osm-bg) 70%);
  }
  .feega-device-bar { display: flex; gap: 6px; flex-wrap: wrap; justify-content: center; }
  .feega-btn {
    background: var(--osm-card);
    color: var(--osm-fg);
    border: 1px solid var(--osm-border);
    padding: 5px 10px;
    border-radius: 6px;
    cursor: pointer;
    font: 12px ui-monospace, monospace;
    transition: border-color .12s, color .12s, opacity .12s;
  }
  .feega-btn:hover:not(:disabled) { border-color: var(--osm-accent); }
  .feega-btn:disabled { opacity: 0.45; cursor: not-allowed; }
  .feega-btn.active { border-color: var(--osm-accent); color: var(--osm-accent); }
  .feega-stage {
    width: 100%;
    max-width: 720px;
    border: 1px solid var(--osm-border);
    border-radius: 12px;
    padding: 24px;
    background: #0f1522;
    transition: max-width .2s ease;
  }
  .feega-stage [data-feega-editable] {
    cursor: pointer;
    outline: 1px dashed transparent;
    outline-offset: 2px;
    transition: outline-color .12s;
  }
  .feega-stage [data-feega-editable]:hover { outline-color: rgba(56,189,248,.5); }
  .feega-stage [data-feega-editable].feega-selected { outline: 2px solid var(--osm-accent); }
  .feega-sidebar {
    background: var(--osm-panel);
    border-left: 1px solid var(--osm-border);
    padding: 16px;
    display: flex;
    flex-direction: column;
    gap: 16px;
    overflow: auto;
  }
  feega-properties-panel, feega-diff-panel { display: block; }
  .feega-h2 {
    font: 600 11px ui-monospace, monospace;
    text-transform: uppercase;
    letter-spacing: .08em;
    color: var(--osm-muted);
    margin-bottom: 10px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
  }
  .feega-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .feega-field { margin-bottom: 11px; }
  .feega-field label {
    display: flex;
    justify-content: space-between;
    font: 11px ui-monospace, monospace;
    color: var(--osm-muted);
    margin-bottom: 4px;
  }
  .feega-field input[type="range"],
  .feega-field input[type="text"],
  .feega-field input[type="color"] { width: 100%; }
  .feega-field input[type="text"] {
    background: var(--osm-bg);
    color: var(--osm-fg);
    border: 1px solid var(--osm-border);
    padding: 6px 8px;
    border-radius: 5px;
    font: 12px ui-monospace, monospace;
  }
  .feega-diff-pre {
    background: #070a10;
    border: 1px solid var(--osm-border);
    border-radius: 6px;
    padding: 10px;
    font: 11px/1.5 ui-monospace, monospace;
    color: #93c5fd;
    overflow: auto;
    max-height: 210px;
    margin: 0;
  }
  .feega-row { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
  .feega-status {
    font: 11px ui-monospace, monospace;
    color: var(--osm-ok);
    min-height: 14px;
  }
  .feega-status.error { color: #f87171; }
  feega-diff-panel.drag-over .feega-diff-pre {
    border-color: var(--osm-accent);
    background: #0d1626;
  }
`;

function injectBaseStyles() {
  if (document.getElementById('feega-elements-style')) return;
  const style = document.createElement('style');
  style.id = 'feega-elements-style';
  style.textContent = BASE_CSS;
  document.head.appendChild(style);
}

class FeegaCanvas extends HTMLElement {
  connectedCallback() {
    if (this.dataset.ready) return;
    this.dataset.ready = '1';
    injectBaseStyles();

    const existing = [...this.childNodes];
    const bar = document.createElement('div');
    bar.className = 'feega-device-bar';
    for (const [label, width] of [['Desktop', '720px'], ['Tablet', '480px'], ['Phone', '340px']]) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `feega-btn${label === 'Desktop' ? ' active' : ''}`;
      btn.textContent = label;
      btn.addEventListener('click', () => {
        bar.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        stage.style.maxWidth = width;
      });
      bar.appendChild(btn);
    }

    const stage = document.createElement('div');
    stage.className = 'feega-stage';
    for (const node of existing) stage.appendChild(node);

    stage.addEventListener('click', (ev) => {
      const target = ev.target instanceof Element ? ev.target.closest('[data-feega-editable]') : null;
      if (!target) return;
      ev.stopPropagation();
      this.selectElement(target);
    });

    this.append(bar, stage);
    this._stage = stage;
    const first = stage.querySelector('[data-feega-editable]');
    if (first) this.selectElement(first);
  }

  selectElement(el) {
    if (this._selected) this._selected.classList.remove('feega-selected');
    this._selected = el;
    el.classList.add('feega-selected');
    this.dispatchEvent(new CustomEvent('feega:select', { bubbles: true, detail: { element: el } }));
  }
}

class FeegaPropertiesPanel extends HTMLElement {
  connectedCallback() {
    if (this.dataset.ready) return;
    this.dataset.ready = '1';
    injectBaseStyles();
    this.innerHTML = `
      <div class="feega-h2">
        <span>Inspector — <span data-sel style="color:var(--osm-accent)">none</span></span>
        <span data-src style="font-weight:400;font-size:10px;text-transform:none;"></span>
      </div>
      <div class="feega-grid-2">
        <div class="feega-field"><label>Padding <span data-v="pad">0px</span></label><input data-i="pad" type="range" min="0" max="48" value="0" /></div>
        <div class="feega-field"><label>Radius <span data-v="rad">0px</span></label><input data-i="rad" type="range" min="0" max="32" value="0" /></div>
      </div>
      <div class="feega-grid-2">
        <div class="feega-field"><label>Font <span data-v="fs">14px</span></label><input data-i="fs" type="range" min="10" max="42" value="14" /></div>
        <div class="feega-field"><label>Opacity <span data-v="op">1</span></label><input data-i="op" type="range" min="0.1" max="1" step="0.05" value="1" /></div>
      </div>
      <div class="feega-grid-2">
        <div class="feega-field"><label>Background</label><input data-i="bg" type="color" value="#161d2e" /></div>
        <div class="feega-field"><label>Text Color</label><input data-i="fg" type="color" value="#e6edf6" /></div>
      </div>
      <div class="feega-field"><label>Text Content</label><input data-i="txt" type="text" placeholder="Select leaf text..." /></div>
    `;
    this._sel = this.querySelector('[data-sel]');
    this._src = this.querySelector('[data-src]');
    this._iPad = this.querySelector('[data-i="pad"]');
    this._vPad = this.querySelector('[data-v="pad"]');
    this._iRad = this.querySelector('[data-i="rad"]');
    this._vRad = this.querySelector('[data-v="rad"]');
    this._iFs = this.querySelector('[data-i="fs"]');
    this._vFs = this.querySelector('[data-v="fs"]');
    this._iOp = this.querySelector('[data-i="op"]');
    this._vOp = this.querySelector('[data-v="op"]');
    this._iBg = this.querySelector('[data-i="bg"]');
    this._iFg = this.querySelector('[data-i="fg"]');
    this._iTxt = this.querySelector('[data-i="txt"]');

    const emit = (prop, value) => {
      if (!this._el) return;
      this.dispatchEvent(new CustomEvent('feega:edit', { bubbles: true, detail: { element: this._el, prop, value } }));
    };
    this._iPad.addEventListener('input', () => { this._vPad.textContent = `${this._iPad.value}px`; emit('padding', `${this._iPad.value}px`); });
    this._iRad.addEventListener('input', () => { this._vRad.textContent = `${this._iRad.value}px`; emit('borderRadius', `${this._iRad.value}px`); });
    this._iFs.addEventListener('input', () => { this._vFs.textContent = `${this._iFs.value}px`; emit('fontSize', `${this._iFs.value}px`); });
    this._iOp.addEventListener('input', () => { this._vOp.textContent = this._iOp.value; emit('opacity', this._iOp.value); });
    this._iBg.addEventListener('input', () => emit('backgroundColor', this._iBg.value));
    this._iFg.addEventListener('input', () => emit('color', this._iFg.value));
    this._iTxt.addEventListener('input', () => {
      if (this._el && this._el.children.length === 0) this._el.textContent = this._iTxt.value;
    });
  }

  inspect(el) {
    this._el = el;
    this._sel.textContent = el.id ? `#${el.id}` : el.tagName.toLowerCase();
    this._src.textContent = el.getAttribute('data-feega-source') || '';
    const cs = getComputedStyle(el);
    const pad = parseInt(cs.paddingTop, 10) || 0;
    const rad = parseInt(cs.borderRadius, 10) || 0;
    const fs = parseInt(cs.fontSize, 10) || 14;
    const op = Number.parseFloat(cs.opacity);
    this._iPad.value = String(pad); this._vPad.textContent = `${pad}px`;
    this._iRad.value = String(rad); this._vRad.textContent = `${rad}px`;
    this._iFs.value = String(fs); this._vFs.textContent = `${fs}px`;
    const normOp = Number.isFinite(op) ? String(Math.round(op * 20) / 20) : '1';
    this._iOp.value = normOp; this._vOp.textContent = normOp;
    this._iBg.value = rgbToHex(cs.backgroundColor);
    this._iFg.value = rgbToHex(cs.color, '#e6edf6');
    const isLeaf = el.children.length === 0;
    this._iTxt.disabled = !isLeaf;
    this._iTxt.value = isLeaf ? el.textContent || '' : '';
  }
}

class FeegaDiffPanel extends HTMLElement {
  connectedCallback() {
    if (this.dataset.ready) return;
    this.dataset.ready = '1';
    injectBaseStyles();
    this.innerHTML = `
      <div class="feega-h2">
        <span>Live CSS Diff (<span data-count>0</span>)</span>
        <span class="feega-status" data-status></span>
      </div>
      <pre class="feega-diff-pre" data-pre>/* Select &amp; tweak an element */</pre>
      <div class="feega-row">
        <button type="button" class="feega-btn" data-undo disabled title="Ctrl+Z">Undo</button>
        <button type="button" class="feega-btn" data-redo disabled title="Ctrl+Shift+Z">Redo</button>
        <button type="button" class="feega-btn" data-copy>Copy CSS</button>
        <button type="button" class="feega-btn" data-import title="Import JSON snapshot (or drag &amp; drop onto diff)">Import JSON</button>
        <button type="button" class="feega-btn" data-export>Export JSON</button>
        <button type="button" class="feega-btn" data-reset>Reset</button>
      </div>
      <input type="file" accept="application/json,.json" data-file hidden />
    `;
    this._count = this.querySelector('[data-count]');
    this._status = this.querySelector('[data-status]');
    this._pre = this.querySelector('[data-pre]');
    this._btnUndo = this.querySelector('[data-undo]');
    this._btnRedo = this.querySelector('[data-redo]');
    this._file = this.querySelector('[data-file]');

    const emitImportText = (text) => {
      this.dispatchEvent(new CustomEvent('feega:import', { bubbles: true, detail: { json: text } }));
    };

    this._btnUndo.addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('feega:undo', { bubbles: true }));
    });
    this._btnRedo.addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('feega:redo', { bubbles: true }));
    });
    this.querySelector('[data-copy]').addEventListener('click', async () => {
      try {
        await navigator.clipboard?.writeText(this._pre.textContent || '');
        this.setStatus('Copied CSS');
      } catch {
        this.setStatus('Copy failed', true);
      }
    });
    this.querySelector('[data-import]').addEventListener('click', () => {
      this._file.value = '';
      this._file.click();
    });
    this._file.addEventListener('change', async () => {
      const file = this._file.files?.[0];
      if (!file) return;
      emitImportText(await file.text());
    });
    this.addEventListener('dragover', (ev) => {
      ev.preventDefault();
      this.classList.add('drag-over');
    });
    this.addEventListener('dragleave', () => this.classList.remove('drag-over'));
    this.addEventListener('drop', async (ev) => {
      ev.preventDefault();
      this.classList.remove('drag-over');
      const file = ev.dataTransfer?.files?.[0];
      if (!file) return;
      emitImportText(await file.text());
    });
    this.querySelector('[data-export]').addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('feega:export', { bubbles: true }));
    });
    this.querySelector('[data-reset]').addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('feega:reset', { bubbles: true }));
    });
  }

  setStatus(text, isError = false) {
    this._status.textContent = text;
    this._status.classList.toggle('error', isError);
    if (this._statusTimer) clearTimeout(this._statusTimer);
    if (text) {
      this._statusTimer = setTimeout(() => {
        this._status.textContent = '';
        this._status.classList.remove('error');
      }, 2600);
    }
  }

  renderStore(store) {
    this._count.textContent = String(store.count());
    this._pre.textContent = store.formatCss();
    this._btnUndo.disabled = !store.canUndo();
    this._btnRedo.disabled = !store.canRedo();
  }
}

class FeegaStudio extends HTMLElement {
  connectedCallback() {
    if (this.dataset.ready) return;
    this.dataset.ready = '1';
    injectBaseStyles();
    this.store = createDiffStore();
    this.storage = createBrowserStoragePort('feega-studio:');
    this._baselineStyles = new Map();

    // Snapshot original inline styles so Reset works without reloading the page.
    for (const el of this.querySelectorAll('[data-feega-editable]')) {
      this._baselineStyles.set(el, el.getAttribute('style') || '');
    }

    const syncDiff = () => {
      const diff = this.querySelector('feega-diff-panel');
      if (diff) diff.renderStore(this.store);
      return diff;
    };

    const persist = async () => {
      const bytes = new TextEncoder().encode(this.store.exportSnapshot());
      await this.storage.put(SNAPSHOT_KEY, bytes);
      const diff = this.querySelector('feega-diff-panel');
      if (diff) diff.setStatus(`Saved (${this.storage.scheme})`);
    };

    const restore = async () => {
      const raw = await this.storage.get(SNAPSHOT_KEY);
      if (!raw) return;
      try {
        const count = this.store.importSnapshot(new TextDecoder().decode(raw));
        if (count === 0) return;
        const data = this.store.toJSON();
        for (const [selector, entry] of Object.entries(data)) {
          const target = this.querySelector(selector);
          if (!target) continue;
          for (const [prop, val] of Object.entries(entry.props)) {
            target.style[prop] = val;
          }
        }
        const diff = syncDiff();
        const props = this.querySelector('feega-properties-panel');
        const canvas = this.querySelector('feega-canvas');
        if (props && canvas?._selected) props.inspect(canvas._selected);
        if (diff) diff.setStatus(`Restored ${count} edit${count === 1 ? '' : 's'}`);
      } catch {
        // Ignore corrupt snapshots gracefully.
      }
    };

    const applyOp = (op) => {
      if (!op) return;
      const target = this.querySelector(op.selector);
      if (target) {
        if (op.value === '') {
          const orig = this._baselineStyles.get(target);
          if (orig !== undefined) {
            target.setAttribute('style', orig);
            const entry = this.store.get(op.selector);
            if (entry) {
              for (const [p, v] of entry.props.entries()) target.style[p] = v;
            }
          } else {
            target.style[op.prop] = '';
          }
        } else {
          target.style[op.prop] = op.value;
        }
        const props = this.querySelector('feega-properties-panel');
        const canvas = this.querySelector('feega-canvas');
        if (props && canvas?._selected === target) props.inspect(target);
      }
      syncDiff();
      void persist();
    };

    this.addEventListener('feega:select', (ev) => {
      const props = this.querySelector('feega-properties-panel');
      if (props) props.inspect(ev.detail.element);
    });
    this.addEventListener('feega:edit', (ev) => {
      const { element, prop, value } = ev.detail;
      element.style[prop] = value;
      const selector = element.id ? `#${element.id}` : element.tagName.toLowerCase();
      const source = element.getAttribute('data-feega-source');
      this.store.record(selector, prop, value, source);
      syncDiff();
      void persist();
    });
    this.addEventListener('feega:undo', () => applyOp(this.store.undo()));
    this.addEventListener('feega:redo', () => applyOp(this.store.redo()));
    this.addEventListener('feega:import', (ev) => {
      const diff = this.querySelector('feega-diff-panel');
      try {
        const count = this.store.importSnapshot(ev.detail?.json ?? '');
        for (const [el, origStyle] of this._baselineStyles.entries()) {
          el.setAttribute('style', origStyle);
        }
        const data = this.store.toJSON();
        for (const [selector, entry] of Object.entries(data)) {
          const target = this.querySelector(selector);
          if (!target) continue;
          for (const [prop, val] of Object.entries(entry.props)) {
            target.style[prop] = val;
          }
        }
        const props = this.querySelector('feega-properties-panel');
        const canvas = this.querySelector('feega-canvas');
        if (props && canvas?._selected) props.inspect(canvas._selected);
        syncDiff();
        void persist();
        if (diff) diff.setStatus(`Imported ${count} edit${count === 1 ? '' : 's'}`);
      } catch {
        if (diff) diff.setStatus('Invalid JSON snapshot', true);
      }
    });
    this.addEventListener('feega:export', () => {
      const blob = new Blob([this.store.exportSnapshot()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'feega-diff-snapshot.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      const diff = this.querySelector('feega-diff-panel');
      if (diff) diff.setStatus('Exported JSON');
    });
    this.addEventListener('feega:reset', async () => {
      this.store.clear();
      await this.storage.delete(SNAPSHOT_KEY);
      for (const [el, origStyle] of this._baselineStyles.entries()) {
        el.setAttribute('style', origStyle);
      }
      const props = this.querySelector('feega-properties-panel');
      const canvas = this.querySelector('feega-canvas');
      if (props && canvas?._selected) props.inspect(canvas._selected);
      const diff = syncDiff();
      if (diff) diff.setStatus('Reset');
    });

    window.addEventListener('keydown', (ev) => {
      const tag = ev.target instanceof Element ? ev.target.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'z') {
        ev.preventDefault();
        applyOp(ev.shiftKey ? this.store.redo() : this.store.undo());
      } else if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'y') {
        ev.preventDefault();
        applyOp(this.store.redo());
      }
    });

    void restore();
  }
}

export function registerFeegaElements() {
  if (!customElements.get('feega-canvas')) customElements.define('feega-canvas', FeegaCanvas);
  if (!customElements.get('feega-properties-panel')) customElements.define('feega-properties-panel', FeegaPropertiesPanel);
  if (!customElements.get('feega-diff-panel')) customElements.define('feega-diff-panel', FeegaDiffPanel);
  if (!customElements.get('feega-studio')) customElements.define('feega-studio', FeegaStudio);
}
