import { clearIndexedDbPersistence, type Firestore } from 'firebase/firestore'

// Firestore keeps a copy of the routes on the phone so they work without network. After logging out it
// must go, like the rest of the device data. It can only be deleted while Firestore is not in use, so
// logging out leaves this mark, reloads the page, and the copy is deleted before anything reads it.
const MARK = 'cache:borrar'

export function markCacheForRemoval() {
  try {
    localStorage.setItem(MARK, '1')
  } catch {
    // Storage blocked: Firestore could not keep a copy either.
  }
}

export function isCacheMarked(): boolean {
  try {
    return localStorage.getItem(MARK) !== null
  } catch {
    return false
  }
}

export async function clearMarkedCache(db: Firestore) {
  if (!isCacheMarked()) return
  try {
    await clearIndexedDbPersistence(db)
    localStorage.removeItem(MARK)
  } catch {
    // Another tab still has it open. The mark stays, so it is tried again before the next login.
  }
}

/** Once somebody is logged in the cache is theirs: an old mark must not delete their unsent changes. */
export function forgetCacheMark() {
  try {
    localStorage.removeItem(MARK)
  } catch {
    // Storage blocked: there was no mark.
  }
}
