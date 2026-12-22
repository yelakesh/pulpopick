import { getDoc, getDocFromCache, type DocumentData, type DocumentReference, type DocumentSnapshot } from 'firebase/firestore'

// With a weak signal Firestore can take 10 s to give up on the server. The copy on the phone is
// offered sooner: at once without network, after this time with it.
const CACHE_AFTER_MS = 3000

export function readDoc(ref: DocumentReference): Promise<DocumentSnapshot<DocumentData>> {
  const server = getDoc(ref)
  const cache = new Promise((resolve) => setTimeout(resolve, navigator.onLine ? CACHE_AFTER_MS : 0))
    .then(() => getDocFromCache(ref))
    // Never opened on this phone: there is only the server.
    .catch(() => server)
  return Promise.race([server, cache])
}
