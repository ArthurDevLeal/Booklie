// Regras do cartão da lojinha (PRD §4.8). O saldo vem do servidor (shop_balance_of, migration 0006);
// aqui só o que a tela deriva dele. Mudou a regra lá, confere aqui.

/** Marcos que avisam o Arthur (uma vez cada), pelo saldo já sem a dívida. */
export const MILESTONES = [100, 500, 1000, 2000]

/** Saldo negativo é dívida; o limite é quanto ela pode dever. As próximas páginas pagam a dívida primeiro. */
export function card(balance: number, limit: number) {
  const debt = Math.max(0, -balance)
  return {
    debt,
    /** quanto ainda dá para gastar agora */
    available: Math.max(0, balance + limit),
    /** parte do limite já usada, de 0 a 100 */
    usedPct: limit > 0 ? Math.min(100, Math.round((debt / limit) * 100)) : debt > 0 ? 100 : 0,
  }
}

/** Mesma conta do shop_redeem: o saldo depois do resgate não pode passar de −limite. */
export const canAfford = (balance: number, limit: number, total: number) => balance - total >= -limit

/** Biscoitinhos com separador de milhar: 1.142. */
export const formatPoints = (n: number) => n.toLocaleString('pt-BR')

/** Próximo marco ainda não alcançado, ou null depois do último. */
export const nextMilestone = (balance: number) => MILESTONES.find((m) => m > balance) ?? null
