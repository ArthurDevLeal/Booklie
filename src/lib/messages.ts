// Textos da Amelie, copiados de docs/MESSAGES.md (mudou lá, muda aqui).
const MESSAGES = {
  goal: [
    'META BATIDA, {nome}! A Amelie tá correndo em círculos pela casa 🎉',
    'Aí sim, {nome}! A Amelie trouxe a bolinha pra comemorar 🎾',
    'Hoje tá pago! A Amelie te dá uma lambida de parabéns 🐶',
    '{nome} lendo assim, a Amelie vai precisar de uma estante maior.',
    'Meta do dia: ✅. Carinho na barriga da Amelie: liberado.',
    'Orgulho define, {nome}. A Amelie tá abanando o rabo sem parar.',
    'Foguinho alimentado 🔥 A Amelie tá de guarda pra ele não apagar.',
    'Você leu tudo de hoje! A Amelie vai contar pra todos os cachorros do bairro.',
    'Leitora oficial da casa: {nome}. Assinado: Amelie 🐾',
    'Mais um dia lindo de leitura. A Amelie pede petisco pra comemorar.',
  ],
}

const NICKNAMES = ['Calanguda', 'Mocinho', 'Pelacunda', 'Beicuda']

/** Sorteia uma mensagem da situação sem repetir a última mostrada (MESSAGES.md, regras). */
export function pickMessage(kind: keyof typeof MESSAGES, vars: Record<string, string | number>, random = Math.random) {
  const list = MESSAGES[kind]
  const key = `amelie-last-${kind}`
  let last = -1
  try {
    last = Number(localStorage.getItem(key) ?? -1)
  } catch {
    // sem localStorage (aba privada): só pode repetir
  }
  const repeatable = !(last >= 0 && last < list.length)
  let i = Math.floor(random() * (repeatable ? list.length : list.length - 1))
  if (!repeatable && i >= last) i++ // pula a última sem viciar o sorteio
  try {
    localStorage.setItem(key, String(i))
  } catch {
    // idem
  }
  // cerca de 1 vez em 4, um dos apelidos no lugar do nome
  const nome = random() < 0.25 ? NICKNAMES[Math.floor(random() * NICKNAMES.length)] : vars.nome
  return list[i].replace(/\{(\w+)\}/g, (_, name: string) => String(name === 'nome' ? nome : (vars[name] ?? '')))
}
