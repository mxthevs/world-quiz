// Storage abstraction. Today: localStorage. Later, a backend with user
// accounts can implement the same interface without changing anything else.

export interface StorageAdapter {
  get<T>(key: string): T | null;
  set<T>(key: string, value: T): void;
  remove(key: string): void;
}

/** In-memory adapter (tests, SSR and browsers without localStorage). */
export class MemoryAdapter implements StorageAdapter {
  private data = new Map<string, string>();
  get<T>(key: string): T | null {
    const v = this.data.get(key);
    return v === undefined ? null : (JSON.parse(v) as T);
  }
  set<T>(key: string, value: T): void {
    this.data.set(key, JSON.stringify(value));
  }
  remove(key: string): void {
    this.data.delete(key);
  }
}

/** Fault-tolerant localStorage (private mode, full quota, corrupt JSON). */
export class LocalStorageAdapter implements StorageAdapter {
  private fallback = new MemoryAdapter();

  private get ls(): Storage | null {
    try {
      return typeof window !== 'undefined' ? window.localStorage : null;
    } catch {
      return null;
    }
  }

  get<T>(key: string): T | null {
    try {
      const v = this.ls?.getItem(key);
      if (v === null || v === undefined) return this.fallback.get<T>(key);
      return JSON.parse(v) as T;
    } catch {
      return this.fallback.get<T>(key);
    }
  }

  set<T>(key: string, value: T): void {
    try {
      if (!this.ls) throw new Error('no localStorage');
      this.ls.setItem(key, JSON.stringify(value));
    } catch {
      this.fallback.set(key, value);
    }
  }

  remove(key: string): void {
    try {
      this.ls?.removeItem(key);
    } catch {
      /* ignore */
    }
    this.fallback.remove(key);
  }
}
