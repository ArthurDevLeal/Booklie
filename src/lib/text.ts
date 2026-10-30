/** Corta por caractere (não quebra emoji ao meio) e tira \u0000, que o Postgres recusa e trava a fila de envio. */
export const clip = (text: string, max: number) => Array.from(text.replaceAll('\u0000', '')).slice(0, max).join('')

/**
 * Texto lido da foto da página → trecho corrido: junta a palavra hifenizada no fim da linha,
 * troca quebra de linha por espaço e só mantém parágrafo (linha em branco) depois de fim de frase,
 * porque o Tesseract às vezes separa cada linha da página com linha em branco.
 */
export const tidyScan = (text: string) =>
  text
    .replace(/(\p{L})-\n\s*(\p{L})/gu, '$1$2')
    .replace(/([^.!?…:"”»\s])[ \t]*\n\s*\n/gu, '$1\n')
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n\n')
