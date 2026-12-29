/**
 * @file components/ide-feega/elements/feega-elements.mjs
 * @description Zero-Vite, zero-bundler Web Components replacing Feega's
 * SvelteKit/Vite shell with native CustomElements (`--osm-*` compatible):
 *   - <feega-canvas>
 *   - <feega-properties-panel>
 *   - <feega-diff-panel>
 *   - <feega-studio>
 */
import { createDiffStore, rgbToHex } from './diff-model.mjs';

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
    grid-template-columns: 1fr 310px;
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
  .feega-device-bar { display: flex; gap: 6px; }
  .feega-btn {
    background: var(--osm-card);
    color: var(--osm-fg);
    border: 1px solid var(--osm-border);
    padding: 5px 11px;
    border-radius: 6px;
    cursor: pointer;
    font: 12px ui-monospace, monospace;
  }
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
  }
  .feega-field { margin-bottom: 12px; }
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
    max-height: 220px;
    margin: 0;
  }
  .feega-row { display: flex; gap: 8px; margin-top: 10px; }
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
      <div class="feega-h2">Inspector — <span data-sel style="color:var(--osm-accent)">none</span></div>
      <div class="feega-field"><label>Padding <span data-v="pad">0px</span></label><input data-i="pad" type="range" min="0" max="48" value="0" /></div>
      <div class="feega-field"><label>Radius <span data-v="rad">0px</span></label><input data-i="rad" type="range" min="0" max="32" value="0" /></div>
      <div class="feega-field"><label>Background</label><input data-i="bg" type="color" value="#161d2e" /></div>
      <div class="feega-field"><label>Text Color</label><input data-i="fg" type="color" value="#e6edf6" /></div>
      <div class="feega-field"><label>Text Content</label><input data-i="txt" type="text" placeholder="Select leaf text..." /></div>
    `;
    this._sel = this.querySelector('[data-sel]');
    this._iPad = this.querySelector('[data-i="pad"]');
    this._vPad = this.querySelector('[data-v="pad"]');
    this._iRad = this.querySelector('[data-i="rad"]');
    this._vRad = this.querySelector('[data-v="rad"]');
    this._iBg = this.querySelector('[data-i="bg"]');
    this._iFg = this.querySelector('[data-i="fg"]');
    this._iTxt = this.querySelector('[data-i="txt"]');

    const emit = (prop, value) => {
      if (!this._el) return;
      this.dispatchEvent(new CustomEvent('feega:edit', { bubbles: true, detail: { element: this._el, prop, value } }));
    };
    this._iPad.addEventListener('input', () => { this._vPad.textContent = `${this._iPad.value}px`; emit('padding', `${this._iPad.value}px`); });
    this._iRad.addEventListener('input', () => { this._vRad.textContent = `${this._iRad.value}px`; emit('borderRadius', `${this._iRad.value}px`); });
    this._iBg.addEventListener('input', () => emit('backgroundColor', this._iBg.value));
    this._iFg.addEventListener('input', () => emit('color', this._iFg.value));
    this._iTxt.addEventListener('input', () => {
      if (this._el && this._el.children.length === 0) this._el.textContent = this._iTxt.value;
    });
  }

  inspect(el) {
    this._el = el;
    this._sel.textContent = el.id ? `#${el.id}` : el.tagName.toLowerCase();
    const cs = getComputedStyle(el);
    const pad = parseInt(cs.paddingTop, 10) || 0;
    const rad = parseInt(cs.borderRadius, 10) || 0;
    this._iPad.value = String(pad); this._vPad.textContent = `${pad}px`;
    this._iRad.value = String(rad); this._vRad.textContent = `${rad}px`;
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
      <div class="feega-h2">Live CSS Diff (<span data-count>0</span>)</div>
      <pre class="feega-diff-pre" data-pre>/* Select &amp; tweak an element */</pre>
      <div class="feega-row">
        <button type="button" class="feega-btn" data-copy>Copy Diff</button>
        <button type="button" class="feega-btn" data-reset>Reset</button>
      </div>
    `;
    this._count = this.querySelector('[data-count]');
    this._pre = this.querySelector('[data-pre]');
    this.querySelector('[data-copy]').addEventListener('click', () => {
      navigator.clipboard?.writeText(this._pre.textContent || '');
    });
    this.querySelector('[data-reset]').addEventListener('click', () => {
      this.dispatchEvent(new CustomEvent('feega:reset', { bubbles: true }));
    });
  }

  renderStore(store) {
    this._count.textContent = String(store.count());
    this._pre.textContent = store.formatCss();
  }
}

class FeegaStudio extends HTMLElement {
  connectedCallback() {
    if (this.dataset.ready) return;
    this.dataset.ready = '1';
    injectBaseStyles();
    this.store = createDiffStore();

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
      const diff = this.querySelector('feega-diff-panel');
      if (diff) diff.renderStore(this.store);
    });
    this.addEventListener('feega:reset', () => location.reload());
  }
}

export function registerFeegaElements() {
  if (!customElements.get('feega-canvas')) customElements.define('feega-canvas', FeegaCanvas);
  if (!customElements.get('feega-properties-panel')) customElements.define('feega-properties-panel', FeegaPropertiesPanel);
  if (!customElements.get('feega-diff-panel')) customElements.define('feega-diff-panel', FeegaDiffPanel);
  if (!customElements.get('feega-studio')) customElements.define('feega-studio', FeegaStudio);
}
