// Hora da leitura (SCREENS §11): contas do timer, puras para testar.

// botões redondos numa linha; os outros tempos saem no − e + de 5 em 5
export const PRESETS = [10, 20, 30, 40, 50, 60]

/** Entre 5 min e 3 h. */
export const clampMinutes = (minutes: number) => Math.min(Math.max(Math.round(minutes), 5), 180)

/** Relógio mm:ss do que falta. Arredonda para cima: "00:01" até o último instante, "00:00" só no fim. */
export function clock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

/** Link de playlist que o app aceita abrir: só do Spotify (o campo é livre e o link sai do app). */
export const isSpotifyLink = (url: string) => /^https:\/\/open\.spotify\.com\/[\w/-]+/.test(url.trim())
