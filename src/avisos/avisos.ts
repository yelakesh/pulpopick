import { FORM_ENDPOINT, FORM_FIELDS } from './form'

// A report never carries the user, the route or the position: only what is written and where in the app.
export interface Aviso {
  /** Exactly as the options are written in the form. */
  tipo: 'Fallo' | 'Idea'
  pantalla: string
  texto: string
  version: string
}

export const MAX_AVISO_LENGTH = 1000
const PREFIX = 'aviso:'
const TIMEOUT_MS = 8000

function pendingKeys(): string[] {
  try {
    // The key starts with the time, so they are sent in the order they were written.
    return Object.keys(localStorage).filter((key) => key.startsWith(PREFIX)).sort()
  } catch {
    return []
  }
}

export const hasPendingAvisos = () => pendingKeys().length > 0

function read(key: string): Aviso | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as Aviso | null
  } catch {
    return null
  }
}

// Google does not let other sites read its answer (`no-cors`): this only fails when the report could not
// leave the phone.
async function post(aviso: Aviso) {
  const body = new URLSearchParams()
  for (const field of Object.keys(FORM_FIELDS) as (keyof Aviso)[]) body.set(FORM_FIELDS[field], aviso[field])
  await fetch(FORM_ENDPOINT, { method: 'POST', mode: 'no-cors', credentials: 'omit', body, signal: AbortSignal.timeout(TIMEOUT_MS) })
}

async function sendAll() {
  for (const key of pendingKeys()) {
    const aviso = read(key)
    try {
      if (aviso) await post(aviso)
    } catch {
      // No network: this one and the rest wait for the next time.
      return
    }
    localStorage.removeItem(key)
  }
}

let queue: Promise<void> = Promise.resolve()

/** One at a time: opening the app and recovering the network together must not send a report twice. */
export function sendPendingAvisos(): Promise<void> {
  queue = queue.then(sendAll)
  return queue
}

/** 'queued' when it stays on the phone to be sent later. Rejects if it could be neither sent nor kept. */
export async function sendAviso(aviso: Aviso): Promise<'sent' | 'queued'> {
  const key = `${PREFIX}${Date.now()}-${crypto.randomUUID()}`
  try {
    localStorage.setItem(key, JSON.stringify(aviso))
  } catch {
    // Storage full or blocked: it can only be sent now.
    await post(aviso)
    return 'sent'
  }
  if (!navigator.onLine) return 'queued'
  await sendPendingAvisos()
  return pendingKeys().includes(key) ? 'queued' : 'sent'
}
