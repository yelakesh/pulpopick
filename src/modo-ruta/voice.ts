import { FRASES, type FraseId } from './frases'

// Recorded prompts found at build time, keyed by file name without extension.
const CLIPS: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/voz/*.mp3', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [
    path.slice(path.lastIndexOf('/') + 1, -'.mp3'.length),
    url,
  ]),
)

/** Prompts older than this are dropped: a late instruction is worse than none. */
const MAX_WAIT_MS = 8000

type Part = { frase: FraseId } | { text: string }
interface Item {
  parts: Part[]
  at: number
}

/** Plays prompts one after another. `onBlocked` tells whether the browser refuses to play sound. */
export class VoicePlayer {
  private queue: Item[] = []
  private playing = false
  /** Changes on every stop, so callbacks from interrupted sounds are ignored. */
  private session = 0
  private audio: HTMLAudioElement | null = null
  // Kept in a field: Chrome can garbage-collect an utterance mid-speech and never fire `onend`.
  private utterance: SpeechSynthesisUtterance | null = null
  private timer: ReturnType<typeof setTimeout> | undefined
  private readonly onBlocked: (blocked: boolean) => void

  constructor(onBlocked: (blocked: boolean) => void) {
    this.onBlocked = onBlocked
  }

  /** `name` is read by the phone after the fixed prompt. `urgent` cuts whatever is playing. */
  say(frase: FraseId, { name, urgent = false }: { name?: string; urgent?: boolean } = {}) {
    const parts: Part[] = [{ frase }]
    if (name) parts.push({ text: name })
    if (urgent) this.stop()
    this.queue.push({ parts, at: Date.now() })
    if (!this.playing) void this.run()
  }

  stop() {
    this.session++
    this.queue = []
    this.playing = false
    clearTimeout(this.timer)
    this.audio?.pause()
    this.audio = null
    this.utterance = null
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }

  private async run() {
    const session = this.session
    this.playing = true
    for (let item = this.queue.shift(); item; item = this.queue.shift()) {
      if (Date.now() - item.at > MAX_WAIT_MS) continue
      for (const part of item.parts) {
        await this.play(part)
        if (session !== this.session) return
      }
    }
    this.playing = false
  }

  private async play(part: Part) {
    if ('text' in part) return this.speak(part.text)
    const session = this.session
    const url = CLIPS[part.frase]
    if (url && (await this.playClip(url))) return
    if (session === this.session) await this.speak(FRASES[part.frase])
  }

  /** Resolves false when the clip could not be played. */
  private playClip(url: string): Promise<boolean> {
    return new Promise((resolve) => {
      const audio = new Audio(url)
      this.audio = audio
      audio.onended = () => resolve(true)
      audio.onerror = () => resolve(false)
      // Interrupted by stop(): the session check in run() ends that queue.
      audio.onpause = () => resolve(true)
      audio.play().then(
        () => this.onBlocked(false),
        () => resolve(false),
      )
    })
  }

  private speak(text: string): Promise<void> {
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window)) return resolve()
      const synth = window.speechSynthesis
      const utterance = new SpeechSynthesisUtterance(text)
      this.utterance = utterance
      utterance.lang = 'es-ES'
      const voices = synth.getVoices().map((v) => ({ v, lang: v.lang.replace('_', '-') }))
      const voice = voices.find((x) => x.lang === 'es-ES') ?? voices.find((x) => x.lang.startsWith('es'))
      if (voice) utterance.voice = voice.v
      const finish = () => {
        // An utterance cut by stop() must not clear the timer of the one that replaced it.
        if (this.utterance === utterance) clearTimeout(this.timer)
        resolve()
      }
      utterance.onstart = () => this.onBlocked(false)
      utterance.onend = finish
      utterance.onerror = (e) => {
        if (e.error === 'not-allowed') this.onBlocked(true)
        finish()
      }
      // Some Android voices never report the end; without this the queue would stall for good.
      this.timer = setTimeout(finish, 3000 + text.length * 120)
      synth.speak(utterance)
    })
  }
}
