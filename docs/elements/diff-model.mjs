/**
 * @file components/ide-feega/elements/diff-model.mjs
 * @description Pure zero-dependency CSS diff, undo/redo history, and snapshot
 * state model for the `feega-*` Web Component suite. Runs identically in
 * Node.js and browsers.
 */

export function camelToKebab(prop) {
  return String(prop).replace(/[A-Z]/g, (ch) => `-${ch.toLowerCase()}`);
}

export function rgbToHex(rgb, fallback = '#161d2e') {
  if (typeof rgb === 'string' && /^#[0-9a-f]{6}$/i.test(rgb)) return rgb.toLowerCase();
  const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(rgb || '');
  if (!m) return fallback;
  return (
    '#' +
    [m[1], m[2], m[3]]
      .map((n) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0'))
      .join('')
  );
}

/**
 * In-memory StoragePort matching `components/ide-feega/src/lib/storage-port.mts`.
 */
export function createMemoryStoragePort() {
  /** @type {Map<string, Uint8Array>} */
  const map = new Map();
  return {
    scheme: 'mem',
    async get(key) {
      return map.get(key) ?? null;
    },
    async put(key, bytes) {
      map.set(key, new Uint8Array(bytes));
      return key;
    },
    async has(key) {
      return map.has(key);
    },
    async delete(key) {
      return map.delete(key);
    },
    async list(prefix = '') {
      return [...map.keys()].filter((k) => k.startsWith(prefix)).sort();
    },
  };
}

/**
 * Browser localStorage-backed StoragePort with graceful fallback to memory.
 */
export function createBrowserStoragePort(prefix = 'feega-studio:') {
  let ls = null;
  try {
    if (typeof globalThis.localStorage !== 'undefined') ls = globalThis.localStorage;
  } catch {
    ls = null;
  }
  if (!ls) return createMemoryStoragePort();

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  return {
    scheme: 'localstorage',
    async get(key) {
      const raw = ls.getItem(prefix + key);
      if (raw === null) return null;
      return encoder.encode(raw);
    },
    async put(key, bytes) {
      ls.setItem(prefix + key, decoder.decode(bytes));
      return key;
    },
    async has(key) {
      return ls.getItem(prefix + key) !== null;
    },
    async delete(key) {
      const existed = ls.getItem(prefix + key) !== null;
      ls.removeItem(prefix + key);
      return existed;
    },
    async list(subPrefix = '') {
      const full = prefix + subPrefix;
      const out = [];
      for (let i = 0; i < ls.length; i += 1) {
        const k = ls.key(i);
        if (k && k.startsWith(full)) out.push(k.slice(prefix.length));
      }
      return out.sort();
    },
  };
}

export function createDiffStore() {
  /** @type {Map<string, { source: string | null, props: Map<string, string> }>} */
  const entries = new Map();
  /** @type {Array<{ selector: string, prop: string, prev: string | undefined, next: string | undefined, prevSource: string | null, nextSource: string | null }>} */
  const undoStack = [];
  /** @type {Array<{ selector: string, prop: string, prev: string | undefined, next: string | undefined, prevSource: string | null, nextSource: string | null }>} */
  const redoStack = [];

  function setRaw(selector, prop, value, source) {
    if (value === undefined) {
      const entry = entries.get(selector);
      if (!entry) return;
      entry.props.delete(prop);
      if (entry.props.size === 0) entries.delete(selector);
      return;
    }
    let entry = entries.get(selector);
    if (!entry) {
      entry = { source: source ?? null, props: new Map() };
      entries.set(selector, entry);
    } else if (source !== null && source !== undefined) {
      entry.source = source;
    }
    entry.props.set(prop, String(value));
  }

  return {
    record(selector, prop, value, source = null) {
      const existing = entries.get(selector);
      const prev = existing?.props.get(prop);
      const prevSource = existing?.source ?? null;
      const next = String(value);
      const nextSource = source !== null ? source : prevSource;
      if (prev === next && prevSource === nextSource) return false;
      undoStack.push({ selector, prop, prev, next, prevSource, nextSource });
      redoStack.length = 0;
      setRaw(selector, prop, next, nextSource);
      return true;
    },

    remove(selector, prop) {
      const existing = entries.get(selector);
      if (!existing || !existing.props.has(prop)) return false;
      const prev = existing.props.get(prop);
      const prevSource = existing.source;
      undoStack.push({ selector, prop, prev, next: undefined, prevSource, nextSource: prevSource });
      redoStack.length = 0;
      setRaw(selector, prop, undefined, prevSource);
      return true;
    },

    undo() {
      const op = undoStack.pop();
      if (!op) return null;
      redoStack.push(op);
      setRaw(op.selector, op.prop, op.prev, op.prevSource);
      return { selector: op.selector, prop: op.prop, value: op.prev ?? '' };
    },

    redo() {
      const op = redoStack.pop();
      if (!op) return null;
      undoStack.push(op);
      setRaw(op.selector, op.prop, op.next, op.nextSource);
      return { selector: op.selector, prop: op.prop, value: op.next ?? '' };
    },

    canUndo() {
      return undoStack.length > 0;
    },

    canRedo() {
      return redoStack.length > 0;
    },

    get(selector) {
      return entries.get(selector) ?? null;
    },

    count() {
      let total = 0;
      for (const entry of entries.values()) total += entry.props.size;
      return total;
    },

    clear() {
      entries.clear();
      undoStack.length = 0;
      redoStack.length = 0;
    },

    formatCss() {
      if (entries.size === 0) return '/* Select & tweak an element */';
      const blocks = [];
      for (const [selector, entry] of entries.entries()) {
        const header = entry.source ? `/* source: ${entry.source} */\n` : '';
        const lines = [];
        for (const [prop, val] of entry.props.entries()) {
          lines.push(`  ${camelToKebab(prop)}: ${val};`);
        }
        blocks.push(`${header}${selector} {\n${lines.join('\n')}\n}`);
      }
      return blocks.join('\n\n');
    },

    toJSON() {
      const out = {};
      for (const [selector, entry] of entries.entries()) {
        out[selector] = {
          source: entry.source,
          props: Object.fromEntries(entry.props.entries()),
        };
      }
      return out;
    },

    exportSnapshot() {
      return JSON.stringify(
        {
          schemaVersion: 1,
          kind: 'feega-diff-snapshot',
          entries: this.toJSON(),
        },
        null,
        2,
      );
    },

    importSnapshot(rawJson) {
      const parsed = JSON.parse(rawJson);
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        parsed.schemaVersion !== 1 ||
        parsed.kind !== 'feega-diff-snapshot' ||
        !parsed.entries ||
        typeof parsed.entries !== 'object' ||
        Array.isArray(parsed.entries)
      ) {
        throw new Error('Invalid feega-diff-snapshot format');
      }
      entries.clear();
      undoStack.length = 0;
      redoStack.length = 0;
      for (const [selector, entry] of Object.entries(parsed.entries)) {
        if (!entry || typeof entry !== 'object' || !entry.props || typeof entry.props !== 'object') {
          continue;
        }
        const source = typeof entry.source === 'string' ? entry.source : null;
        for (const [prop, val] of Object.entries(entry.props)) {
          if (typeof val === 'string') setRaw(selector, prop, val, source);
        }
      }
      return this.count();
    },
  };
}
