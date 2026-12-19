// Give up on a save that never answers (typical without network: Firestore keeps the write queued).
const SAVE_TIMEOUT_MS = 12000

export function withTimeout<T>(promise: Promise<T>): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), SAVE_TIMEOUT_MS)),
  ])
}
