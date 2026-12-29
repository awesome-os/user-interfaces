/**
 * @file src/lib/storage-port.mts
 * @description Zero-dependency StoragePort seam for `ide-feega`
 * (1:1 structural match with `awesome-os/infra/src/storage-port.mts`).
 * Replaces upstream Supabase/Postgres/server persistence with pluggable
 * `mem`, `cas`, `git`, `opfs`, or `posix` backends.
 */

export interface StoragePort {
  readonly scheme: string;
  get(key: string): Promise<Uint8Array | null>;
  put(key: string, bytes: Uint8Array): Promise<string>;
  has(key: string): Promise<boolean>;
  delete(key: string): Promise<boolean>;
  list(prefix?: string): Promise<string[]>;
}

/** Default in-memory StoragePort for standalone frontend-only execution. */
export function createMemoryStoragePort(): StoragePort {
  const map = new Map<string, Uint8Array>();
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
