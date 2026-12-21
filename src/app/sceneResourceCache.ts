// One replaceable group per public scope. Neither private originals nor version
// checkpoints belong in this database. An interrupted write keeps the old group.
export type Bodies = Map<string, Uint8Array>
export interface BodyCache {
  get(key: string, signal: AbortSignal): Promise<Bodies>
  put(key: string, content: Bodies, signal: AbortSignal): Promise<void>
}

function transaction<T>(
  mode: IDBTransactionMode,
  signal: AbortSignal,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
) {
  signal.throwIfAborted()
  return new Promise<T>((resolve, reject) => {
    const open = indexedDB.open('myaiworld-public-resources', 1)
    let tx: IDBTransaction | undefined
    const abort = () => {
      reject(signal.reason)
      try {
        tx?.abort()
      } catch {
        /* Already committed. */
      }
    }
    const finish = () => signal.removeEventListener('abort', abort)
    signal.addEventListener('abort', abort, { once: true })
    open.onupgradeneeded = () => open.result.createObjectStore('groups')
    open.onerror = () => {
      finish()
      reject(open.error)
    }
    open.onsuccess = () => {
      const db = open.result
      try {
        signal.throwIfAborted()
        tx = db.transaction('groups', mode)
        const request = operation(tx.objectStore('groups'))
        tx.oncomplete = () => {
          finish()
          resolve(request.result)
        }
        tx.onabort = () => {
          finish()
          reject(tx?.error)
        }
      } catch (error) {
        finish()
        reject(error)
      } finally {
        db.close()
      }
    }
  })
}

export const publicBodies: BodyCache = {
  async get(key, signal) {
    const saved: unknown = await transaction('readonly', signal, (store) => store.get(key))
    return saved instanceof Map ? saved : new Map()
  },
  async put(key, content, signal) {
    await transaction('readwrite', signal, (store) => store.put(content, key))
  },
}
