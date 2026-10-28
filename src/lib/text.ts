/** Corta por caractere (não quebra emoji ao meio) e tira \u0000, que o Postgres recusa e trava a fila de envio. */
export const clip = (text: string, max: number) => Array.from(text.replaceAll('\u0000', '')).slice(0, max).join('')
