import Storage from 'expo-sqlite/kv-store';

/**
 * On-device key-value store for cached API data and the queue of unsent
 * changes. SQLite-backed on native; `kv.web.ts` is the browser version.
 * Failures are swallowed: losing the cache only costs a refetch.
 */
export const kv = {
  async get(key: string): Promise<string | null> {
    try {
      return await Storage.getItem(key);
    } catch {
      return null;
    }
  },

  async set(key: string, value: string): Promise<void> {
    try {
      await Storage.setItem(key, value);
    } catch {
      // See above.
    }
  },

  async remove(key: string): Promise<void> {
    try {
      await Storage.removeItem(key);
    } catch {
      // See above.
    }
  },

  async keys(): Promise<string[]> {
    try {
      return await Storage.getAllKeys();
    } catch {
      return [];
    }
  },
};
