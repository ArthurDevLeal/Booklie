import { describe, expect, it } from 'vitest'
import { clampMinutes, clock, isSpotifyLink } from './timer'

describe('timer da hora da leitura', () => {
  it('relógio mm:ss arredonda para cima e para no zero', () => {
    expect(clock(25 * 60_000)).toBe('25:00')
    expect(clock(1)).toBe('00:01')
    expect(clock(61_500)).toBe('01:02')
    expect(clock(0)).toBe('00:00')
    expect(clock(-3000)).toBe('00:00')
    expect(clock(90 * 60_000)).toBe('90:00')
  })

  it('minutos entre 5 e 180', () => {
    expect(clampMinutes(0)).toBe(5)
    expect(clampMinutes(20)).toBe(20)
    expect(clampMinutes(500)).toBe(180)
  })

  it('só abre link do Spotify', () => {
    expect(isSpotifyLink('https://open.spotify.com/playlist/37i9dQZF1DX8Uebhn9wzrS?si=x')).toBe(true)
    expect(isSpotifyLink('  https://open.spotify.com/album/abc  ')).toBe(true)
    expect(isSpotifyLink('http://open.spotify.com/playlist/x')).toBe(false)
    expect(isSpotifyLink('https://open.spotify.com.evil.io/playlist/x')).toBe(false)
    expect(isSpotifyLink('javascript:alert(1)')).toBe(false)
  })
})
