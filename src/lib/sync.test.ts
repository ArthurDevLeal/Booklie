import { describe, expect, it, vi } from 'vitest'

vi.mock('./supabase', () => ({ supabase: {} }))
const { shouldApply } = await import('./sync')

const at = (updated_at: string) => ({ updated_at })

describe('shouldApply (merge do pull)', () => {
  it('aplica linha que só existe no servidor', () => {
    expect(shouldApply(undefined, at('2026-10-28T10:00:00.000Z'))).toBe(true)
  })

  it('aplica a remota mais nova', () => {
    expect(shouldApply(at('2026-10-28T10:00:00.000Z'), at('2026-10-28T10:00:01.000Z'))).toBe(true)
  })

  it('mantém a local mais nova (edição ainda não enviada)', () => {
    expect(shouldApply(at('2026-10-28T10:00:01.000Z'), at('2026-10-28T10:00:00.000Z'))).toBe(false)
  })

  it('aplica a mesma edição de volta, mesmo no formato do Postgres', () => {
    expect(shouldApply(at('2026-10-28T10:00:00.123Z'), at('2026-10-28T10:00:00.123+00:00'))).toBe(true)
  })

  it('compara pelo instante, não pelo texto', () => {
    // em texto, "07:00...-03:00" pareceria mais antiga que "10:00...Z"
    expect(shouldApply(at('2026-10-28T10:00:00.123Z'), at('2026-10-28T07:00:00.5-03:00'))).toBe(true)
    expect(shouldApply(at('2026-10-28T10:00:00.600Z'), at('2026-10-28T07:00:00.5-03:00'))).toBe(false)
  })
})
