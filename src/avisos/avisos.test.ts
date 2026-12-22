import { beforeEach, describe, expect, it, vi } from 'vitest'
import { clearDeviceData } from '../rutas/deviceData'
import { hasPendingAvisos, sendAviso, sendPendingAvisos, type Aviso } from './avisos'
import { FORM_ENDPOINT } from './form'

const aviso: Aviso = { tipo: 'Idea', pantalla: 'En modo ruta', texto: 'Más grande & claro', version: '1.5.0' }
const request = vi.fn<(url: string, init: RequestInit) => Promise<void>>()
const phone = { onLine: true }

beforeEach(() => {
  // A plain object, so that Object.keys lists the stored keys as in the browser.
  const storage = {}
  const hidden = (value: unknown) => ({ value, enumerable: false })
  Object.defineProperties(storage, {
    getItem: hidden((k: string) => (storage as Record<string, string>)[k] ?? null),
    setItem: hidden((k: string, v: string) => void ((storage as Record<string, string>)[k] = v)),
    removeItem: hidden((k: string) => void delete (storage as Record<string, string>)[k]),
  })
  vi.stubGlobal('localStorage', storage)
  vi.stubGlobal('navigator', phone)
  vi.stubGlobal('fetch', request)
  phone.onLine = true
  request.mockReset().mockResolvedValue()
})

describe('reports', () => {
  it('go to the form with their four answers and leave nothing on the phone', async () => {
    expect(await sendAviso(aviso)).toBe('sent')
    const [url, init] = request.mock.calls[0]
    expect(url).toBe(FORM_ENDPOINT)
    expect(init.credentials).toBe('omit')
    expect(Object.fromEntries(init.body as URLSearchParams)).toEqual({
      'entry.2139745929': 'Idea',
      'entry.1307404654': 'En modo ruta',
      'entry.473630721': 'Más grande & claro',
      'entry.1951817188': '1.5.0',
    })
    expect(hasPendingAvisos()).toBe(false)
  })
  it('wait on the phone without network and are then sent only once', async () => {
    phone.onLine = false
    expect(await sendAviso(aviso)).toBe('queued')
    expect(request).not.toHaveBeenCalled()
    phone.onLine = true
    await Promise.all([sendPendingAvisos(), sendPendingAvisos()])
    expect(request).toHaveBeenCalledTimes(1)
    expect(hasPendingAvisos()).toBe(false)
  })
  it('are kept when the request fails', async () => {
    request.mockRejectedValueOnce(new TypeError('Failed to fetch'))
    expect(await sendAviso(aviso)).toBe('queued')
    expect(hasPendingAvisos()).toBe(true)
    await sendPendingAvisos()
    expect(hasPendingAvisos()).toBe(false)
  })
  it('are deleted from the phone on logging out', async () => {
    phone.onLine = false
    await sendAviso(aviso)
    clearDeviceData()
    expect(hasPendingAvisos()).toBe(false)
  })
})
