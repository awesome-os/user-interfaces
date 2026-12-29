/**
 * @file components/ide-feega/elements/diff-model.mjs
 * @description Pure zero-dependency CSS diff & source-map state model for the
 * `feega-*` Web Component suite. Runs identically in Node.js and browsers.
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

export function createDiffStore() {
  /** @type {Map<string, { source: string | null, props: Map<string, string> }>} */
  const entries = new Map();

  return {
    record(selector, prop, value, source = null) {
      let entry = entries.get(selector);
      if (!entry) {
        entry = { source, props: new Map() };
        entries.set(selector, entry);
      } else if (source !== null) {
        entry.source = source;
      }
      entry.props.set(prop, value);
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
  };
}
