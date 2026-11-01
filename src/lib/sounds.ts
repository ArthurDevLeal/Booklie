// Sons da hora da leitura, gerados na hora com Web Audio: sem arquivo para baixar, funciona offline e sem direito autoral.
// Cada som é um grafo pequeno ligado a um ganho mestre que entra e sai em fade.
import { PREF, stored } from './prefs'

export type SoundKind = 'none' | 'rain' | 'waves' | 'fire' | 'birds' | 'brown' | 'music'

export const SOUNDS: { value: SoundKind; label: string }[] = [
  { value: 'rain', label: 'Chuva' },
  { value: 'waves', label: 'Mar' },
  { value: 'fire', label: 'Lareira' },
  { value: 'birds', label: 'Passarinhos' },
  { value: 'brown', label: 'Ruído marrom' },
  { value: 'music', label: 'Música calma' },
  { value: 'none', label: 'Silêncio' },
]

// volume de cada som: o mar e a música já variam sozinhos, a chuva é mais cheia
const LEVEL: Record<Exclude<SoundKind, 'none'>, number> = { rain: 0.5, waves: 0.7, fire: 0.6, birds: 0.6, brown: 0.55, music: 0.5 }

let ctx: AudioContext | undefined
let analyser: AnalyserNode | undefined
let mixing = false

type AudioSessionType = 'auto' | 'playback' | 'ambient'
type WithSession = Navigator & { audioSession?: { type: AudioSessionType } }

/**
 * Cria/acorda o áudio. O iPhone só deixa dentro de um toque, então quem chama é o onClick.
 * mix = true: daqui em diante toca junto com o Spotify em vez de pausar ele (mas aí respeita a chave de silencioso).
 */
export function unlockAudio(mix?: boolean) {
  if (mix !== undefined) mixing = mix
  const session = (navigator as WithSession).audioSession
  if (session) session.type = mixing ? 'ambient' : 'playback'
  if (!ctx) {
    ctx = new AudioContext()
    // tudo passa por aqui antes do alto-falante: as barrinhas da tela leem as frequências daqui
    analyser = new AnalyserNode(ctx, { fftSize: 1024, smoothingTimeConstant: 0.82 }) // faixas de ~23 Hz: dá para separar os graves
    analyser.connect(ctx.destination)
  }
  void ctx.resume()
  return ctx
}

/** Frequências do que está tocando agora (as barrinhas em volta da Amelie). undefined antes do primeiro toque. */
export const soundAnalyser = () => analyser

/** Toca um som em loop. Devolve a função que para (com fade de ~1 s). */
export function playSound(kind: SoundKind): () => void {
  if (kind === 'none') return () => {}
  const c = unlockAudio()
  const master = c.createGain()
  master.gain.setValueAtTime(0, c.currentTime)
  master.gain.linearRampToValueAtTime(LEVEL[kind], c.currentTime + 2)
  master.connect(analyser!)
  const cleanup: (() => void)[] = []
  BUILD[kind](c, master, cleanup)

  return () => {
    master.gain.cancelScheduledValues(c.currentTime)
    master.gain.setValueAtTime(master.gain.value, c.currentTime)
    master.gain.linearRampToValueAtTime(0, c.currentTime + 0.8)
    setTimeout(() => {
      for (const fn of cleanup) fn()
      master.disconnect()
    }, 900)
  }
}

/** Sininho do fim: duas notas que somem devagar. */
export function chime() {
  if (!stored(PREF.chime, true)) return // desligado no Perfil
  const c = unlockAudio()
  for (const [freq, delay] of [[880, 0], [1318.5, 0.18]]) {
    const t = c.currentTime + delay
    const osc = c.createOscillator()
    const gain = c.createGain()
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.6)
    osc.connect(gain).connect(analyser!)
    osc.start(t)
    osc.stop(t + 2.7)
  }
}

/** Toque de recado: dois bipes agudos que se repetem até parar (ignora o sininho desligado: tem que chamar atenção). */
export function alarm(): () => void {
  const c = unlockAudio()
  const out = gainNode(c, 0.4)
  out.connect(analyser!)
  const ring = () => {
    for (const [freq, delay] of [[1046.5, 0], [1568, 0.16], [1046.5, 0.32], [1568, 0.48]]) {
      const t = c.currentTime + delay
      const osc = new OscillatorNode(c, { type: 'square', frequency: freq })
      const env = gainNode(c, 0)
      env.gain.setValueAtTime(0.0001, t)
      env.gain.exponentialRampToValueAtTime(0.5, t + 0.01)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 0.14)
      osc.connect(env).connect(out)
      osc.start(t)
      osc.stop(t + 0.15)
    }
  }
  const cleanup: (() => void)[] = []
  ring()
  every(1400, 1400, ring, cleanup)
  return () => {
    for (const fn of cleanup) fn()
    out.disconnect()
  }
}

// ===== peças =====

type Build = (c: AudioContext, out: AudioNode, cleanup: (() => void)[]) => void

const noiseCache = new Map<string, AudioBuffer>()

/** 4 s de ruído: branco (chiado), rosa (chuva) ou marrom (grave, mar e lareira). Feito uma vez só. */
function noiseBuffer(c: AudioContext, color: 'white' | 'pink' | 'brown') {
  let buffer = noiseCache.get(color)
  if (!buffer) {
    buffer = c.createBuffer(1, c.sampleRate * 4, c.sampleRate)
    const data = buffer.getChannelData(0)
    let b0 = 0, b1 = 0, b2 = 0, last = 0
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1
      if (color === 'white') data[i] = white * 0.5
      else if (color === 'pink') {
        // filtro de Paul Kellet, versão econômica
        b0 = 0.99765 * b0 + white * 0.099046
        b1 = 0.963 * b1 + white * 0.2965164
        b2 = 0.57 * b2 + white * 1.0526913
        data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.11
      } else {
        last = (last + 0.02 * white) / 1.02
        data[i] = last * 3.5
      }
    }
    noiseCache.set(color, buffer)
  }
  return buffer
}

/** Ruído em loop, já tocando. */
function noise(c: AudioContext, color: 'white' | 'pink' | 'brown', cleanup: (() => void)[]) {
  const src = new AudioBufferSourceNode(c, { buffer: noiseBuffer(c, color), loop: true })
  src.start()
  cleanup.push(() => src.stop())
  return src
}

function filter(c: AudioContext, type: BiquadFilterType, frequency: number, q = 0.7) {
  return new BiquadFilterNode(c, { type, frequency, Q: q })
}

const gainNode = (c: AudioContext, value: number) => new GainNode(c, { gain: value })

/** Repete `fn` em intervalos aleatórios entre min e max ms até parar. */
function every(min: number, max: number, fn: () => void, cleanup: (() => void)[]) {
  let timer: ReturnType<typeof setTimeout>
  const tick = () => {
    fn()
    timer = setTimeout(tick, min + Math.random() * (max - min))
  }
  timer = setTimeout(tick, min)
  cleanup.push(() => clearTimeout(timer))
}

const BUILD: Record<Exclude<SoundKind, 'none'>, Build> = {
  rain(c, out, cleanup) {
    noise(c, 'pink', cleanup).connect(filter(c, 'highpass', 400)).connect(filter(c, 'lowpass', 7000)).connect(out)
    // ronco grave da chuva no telhado
    noise(c, 'brown', cleanup).connect(filter(c, 'lowpass', 300)).connect(gainNode(c, 0.5)).connect(out)
  },

  waves(c, out, cleanup) {
    const swell = gainNode(c, 0.45)
    noise(c, 'brown', cleanup).connect(filter(c, 'lowpass', 900)).connect(swell).connect(out)
    // onda indo e voltando a cada ~11 s
    const lfo = new OscillatorNode(c, { frequency: 0.09 })
    lfo.connect(gainNode(c, 0.4)).connect(swell.gain)
    lfo.start()
    cleanup.push(() => lfo.stop())
  },

  fire(c, out, cleanup) {
    noise(c, 'brown', cleanup).connect(filter(c, 'lowpass', 500)).connect(gainNode(c, 0.8)).connect(out)
    // estalos: rajadas curtas de chiado agudo
    const crackle = filter(c, 'highpass', 1800)
    crackle.connect(out)
    every(40, 260, () => {
      const t = c.currentTime
      const src = new AudioBufferSourceNode(c, { buffer: noiseBuffer(c, 'white') })
      const env = gainNode(c, 0)
      env.gain.setValueAtTime(0.2 + Math.random() * 0.5, t)
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.02 + Math.random() * 0.05)
      src.connect(env).connect(crackle)
      src.start(t, Math.random() * 3, 0.08)
    }, cleanup)
  },

  birds(c, out, cleanup) {
    noise(c, 'pink', cleanup).connect(filter(c, 'lowpass', 600)).connect(gainNode(c, 0.25)).connect(out) // vento
    every(700, 3200, () => {
      // um pio = 2 a 5 assobios curtos subindo, cada passarinho de um lado
      const pan = new StereoPannerNode(c, { pan: Math.random() * 1.6 - 0.8 })
      pan.connect(out)
      const base = 2200 + Math.random() * 1800
      const count = 2 + Math.floor(Math.random() * 4)
      for (let i = 0; i < count; i++) {
        const t = c.currentTime + i * (0.11 + Math.random() * 0.06)
        const osc = new OscillatorNode(c, { frequency: base })
        osc.frequency.setValueAtTime(base, t)
        osc.frequency.exponentialRampToValueAtTime(base * (1.3 + Math.random() * 0.4), t + 0.08)
        const env = gainNode(c, 0)
        env.gain.setValueAtTime(0.0001, t)
        env.gain.exponentialRampToValueAtTime(0.12, t + 0.015)
        env.gain.exponentialRampToValueAtTime(0.0001, t + 0.1)
        osc.connect(env).connect(pan)
        osc.start(t)
        osc.stop(t + 0.12)
      }
    }, cleanup)
  },

  brown(c, out, cleanup) {
    noise(c, 'brown', cleanup).connect(filter(c, 'lowpass', 1000)).connect(out)
  },

  music(c, out, cleanup) {
    // ambiente lo-fi: acordes longos e notas soltas da pentatônica, com eco
    const tone = filter(c, 'lowpass', 1600)
    const echo = new DelayNode(c, { delayTime: 0.45 })
    const feedback = gainNode(c, 0.35)
    tone.connect(out)
    tone.connect(echo).connect(feedback).connect(echo)
    echo.connect(gainNode(c, 0.5)).connect(out)
    cleanup.push(() => echo.disconnect())

    const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
    const CHORDS = [[48, 55, 59, 64], [45, 52, 55, 60], [41, 48, 52, 57], [43, 50, 55, 59]] // Cmaj7 Am7 Fmaj7 G
    const MELODY = [72, 74, 76, 79, 81, 84]
    let step = 0

    const pad = () => {
      const t = c.currentTime
      for (const note of CHORDS[step++ % CHORDS.length]) {
        for (const detune of [-6, 6]) {
          const osc = new OscillatorNode(c, { type: 'triangle', frequency: hz(note), detune })
          const env = gainNode(c, 0)
          env.gain.setValueAtTime(0, t)
          env.gain.linearRampToValueAtTime(0.05, t + 2.5)
          env.gain.setValueAtTime(0.05, t + 6)
          env.gain.linearRampToValueAtTime(0, t + 9)
          osc.connect(env).connect(tone)
          osc.start(t)
          osc.stop(t + 9.1)
        }
      }
    }
    const pluck = () => {
      const t = c.currentTime
      const osc = new OscillatorNode(c, { frequency: hz(MELODY[Math.floor(Math.random() * MELODY.length)]) })
      const env = gainNode(c, 0)
      env.gain.setValueAtTime(0.0001, t)
      env.gain.exponentialRampToValueAtTime(0.09, t + 0.01)
      env.gain.exponentialRampToValueAtTime(0.0001, t + 2.4)
      osc.connect(env).connect(tone)
      osc.start(t)
      osc.stop(t + 2.5)
    }
    pad()
    every(8000, 8000, pad, cleanup)
    every(1300, 3400, pluck, cleanup)
  },
}
