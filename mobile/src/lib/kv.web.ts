/**
 * Browser version of the key-value store (see `kv.ts`). expo-sqlite needs
 * wasm and special headers on the web, so this uses `localStorage` instead.
 */
const available = () => typeof localStorage !== 'undefined';

export const kv = {
  async get(key: string): Promise<string | null> {
    try {
      return available() ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  },

  async set(key: string, value: string): Promise<void> {
    try {
      if (available()) localStorage.setItem(key, value);
    } catch {
      // Quota exceeded or storage disabled: the cache is best-effort.
    }
  },

  async remove(key: string): Promise<void> {
    try {
      if (available()) localStorage.removeItem(key);
    } catch {
      // See above.
    }
  },

  async keys(): Promise<string[]> {
    try {
      return available() ? Object.keys(localStorage) : [];
    } catch {
      return [];
    }
  },
};
