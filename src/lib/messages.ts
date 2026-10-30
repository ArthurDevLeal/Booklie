import type { NoticeKind } from './shop'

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
  finished: [
    'VOCÊ TERMINOU {livro}, {nome}!!! A Amelie tá dando piruetas 🎉',
    'Mais um pra estante dos lidos! A Amelie quer saber: quantas estrelinhas?',
    'Fim de {livro}! A Amelie tá emocionada (ou é só fome, difícil saber).',
    '{nome} terminou mais um! A Amelie vai pendurar sua medalha 🏅',
    'Livro concluído! Conta pra Amelie: amou ou odiou?',
    'Que leitora, {nome}! A Amelie já tá farejando o próximo livro.',
    '{livro}: lido ✅. A Amelie aprova (ela aprova tudo que você faz).',
    'Última página virada! A Amelie latiu de alegria 🐶',
    'Parabéns, {nome}! Hora de escolher o próximo na estante.',
    'Mais uma história pra sua coleção. A Amelie tá muito orgulhosa.',
  ],
  risk: [
    'O foguinho de {dias} dias tá tremendo, {nome}! 🔥 Uma página salva ele.',
    'A Amelie tá soprando o foguinho pra ele não apagar… ajuda ela?',
    '{dias} dias seguidos! Não deixa a Amelie ver essa sequência acabar 🥺',
    'Uma página só, {nome}. A Amelie promete não contar pra ninguém que foi só uma.',
    'O dia tá acabando e o livro tá fechado… a Amelie tá preocupada.',
    'Psiu, {nome}! Ainda dá tempo de salvar o foguinho 🔥',
    'A Amelie trouxe {livro} na boca. É um sinal.',
    'Lê um pouquinho antes de dormir? A Amelie deita do seu lado.',
    'Sequência de {dias} dias em perigo! Chamando a {nome}!',
    'A Amelie fez a cara mais triste do mundo. Só uma página resolve.',
  ],
  comeback: [
    '{nome} voltou!!! A Amelie tá pulando de alegria 🐶',
    'Que saudade, {nome}! A Amelie guardou seu marcador de página.',
    'Bem-vinda de volta! Bora recomeçar com poucas páginas hoje?',
    'A Amelie esperou {dias} dias na porta. Valeu a pena!',
    'Sem culpa, {nome}: todo dia é dia de recomeçar 📖',
    'Você voltou! A Amelie já tirou a poeira do livro.',
    '{nome}! A Amelie quase esqueceu como é sua cara lendo. Mata a saudade?',
    'Novo começo, novo foguinho 🔥 A Amelie tá pronta.',
    'A Amelie sabia que você ia voltar. Ela sempre sabe.',
    'Oi de novo, {nome}! Que tal só 5 páginas pra começar?',
  ],
  redeemed: [
    'Pedido feito, {nome}! A Amelie já saiu correndo pra avisar 🐾',
    'Resgatado! A Amelie vai ficar de olho na porta esperando a entrega.',
    '{nome} gastando biscoitinhos com estilo. A Amelie aprova 🦴',
    'Anotado! Agora é só esperar. A Amelie espera junto.',
    'Biscoitinhos bem gastos, {nome}! A Amelie queria um também.',
  ],
  day: [
    'Bom dia, {nome}! O que vamos ler hoje?',
    'Oi, {nome}! A Amelie já tá no colo esperando a leitura.',
    '{nome}, hoje tem {falta} páginas te esperando 📖',
    'A Amelie escolheu o sofá. Você escolhe o livro.',
    'Dia lindo pra ler, {nome}!',
  ],
}

// Avisos do sino da lojinha (MESSAGES.md, "Avisos da lojinha"): um texto fixo por tipo, com os dados do aviso
const NOTICES: Record<NoticeKind, string> = {
  milestone: '{nome} juntou {pontos} biscoitinhos! 🦴',
  redeemed: '{nome} resgatou {item} por {total} biscoitinhos. Hora de providenciar!',
  canceled: '{nome} cancelou o pedido de {item}. Os {total} biscoitinhos voltaram pra ela.',
  delivered: '{item} entregue! A Amelie conferiu o pacote 🐾',
  refused: 'O pedido de {item} foi recusado e os {total} biscoitinhos voltaram pro seu cartão.',
  bonus: 'Bônus de {pontos} biscoitinhos: {motivo} 🎁',
  reward: '{nome} ganhou {pontos} biscoitinhos: {motivo} 🏅',
}

export function noticeText(kind: NoticeKind, data: Record<string, string | number>) {
  const quantity = Number(data.quantity ?? 1)
  const vars: Record<string, string | number | undefined> = {
    nome: data.name,
    pontos: data.points,
    item: quantity > 1 ? `${data.item} ×${quantity}` : data.item,
    total: data.total,
    motivo: data.reason,
  }
  return NOTICES[kind].replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? ''))
}

/** Comemoração de selo/desafio (MESSAGES.md, "Conquistas"). points = 0 quando não tem lojinha. */
export function rewardCheer(items: { title: string }[], points: number) {
  if (items.length > 1) return `${items.length} conquistas novas! Vem ver 🏅`
  return points > 0 ? `${items[0].title}! +${points} biscoitinhos 🦴` : `${items[0].title}! A Amelie tá orgulhosa 🏅`
}

/** Primeira vez no aparelho: o que já estava conquistado paga junto, numa comemoração só. */
export const firstRewardCheer = (points: number) => `Suas conquistas renderam +${points} biscoitinhos 🦴`

/** Fim da retrospectiva (MESSAGES.md, "Retrospectiva"). */
export const reviewGoodbye = (year: number) => `A Amelie tá orgulhosa de cada página de ${year}. Bora pro próximo? 🐾`

/** Textos fixos do chat (MESSAGES.md, "Chat com a Amelie"); as respostas vêm da IA. */
export const CHAT = {
  hello: (nome: string) => `Oi, ${nome}! Quer uma dica de livro, saber da sua meta ou contar quanto leu? 🐾`,
  offline: 'Sem internet a Amelie não consegue conversar. Volta quando o sinal voltar 🐾',
  limit: 'A Amelie conversou demais hoje e foi tirar uma soneca. Amanhã tem mais 😴',
  failed: 'A Amelie se distraiu com um passarinho e não respondeu.',
}

const NICKNAMES =['Calanguda', 'Mocinho', 'Pelacunda', 'Beicuda']

/**
 * Sorteia uma mensagem da situação sem repetir a última mostrada (MESSAGES.md, regras).
 * Mensagem que pede um dado ausente em `vars` (ex.: {falta} sem prazo, {livro} sem livro) fica fora do sorteio.
 */
export function pickMessage(kind: keyof typeof MESSAGES, vars: Record<string, string | number | undefined>, random = Math.random) {
  const list = MESSAGES[kind]
  const key = `amelie-last-${kind}`
  let last = -1
  try {
    last = Number(localStorage.getItem(key) ?? -1)
  } catch {
    // sem localStorage (aba privada): só pode repetir
  }
  const usable = list.flatMap((text, i) => ([...text.matchAll(/\{(\w+)\}/g)].every(([, name]) => name === 'nome' || vars[name] != null) ? [i] : []))
  const pool = usable.length > 1 ? usable.filter((i) => i !== last) : usable
  const i = pool[Math.floor(random() * pool.length)]
  try {
    localStorage.setItem(key, String(i))
  } catch {
    // idem
  }
  // cerca de 1 vez em 4, um dos apelidos no lugar do nome
  const nome = random() < 0.25 ? NICKNAMES[Math.floor(random() * NICKNAMES.length)] : vars.nome
  return list[i].replace(/\{(\w+)\}/g, (_, name: string) => String(name === 'nome' ? nome : vars[name]))
}
