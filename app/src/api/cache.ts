interface CacheEntry<T> {
  value: T
  expiresAt: number
}

export class MemoryTtlCache {
  private readonly store = new Map<string, CacheEntry<unknown>>()

  get<T>(key: string): T | null {
    const entry = this.store.get(key)
    if (!entry) return null
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key)
      return null
    }
    return entry.value as T
  }

  set<T>(key: string, value: T, ttlMs: number): void {
    const safeTtl = Math.max(0, ttlMs)
    this.store.set(key, {
      value,
      expiresAt: Date.now() + safeTtl,
    })
  }

  delete(key: string): void {
    this.store.delete(key)
  }

  clear(): void {
    this.store.clear()
  }
}