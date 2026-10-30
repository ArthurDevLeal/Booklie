// Transcrição da foto do trecho (Tesseract.js, roda no aparelho). Carregado só quando ela pede:
// o motor e o português (~5 MB) vêm do CDN na primeira vez e ficam guardados no IndexedDB.
import { tidyScan } from './text'

/** Lê o texto da foto (Blob da fila ou endereço do Storage) em português. Precisa de internet na primeira vez. */
export async function readPhoto(image: Blob | string) {
  const { createWorker } = await import('tesseract.js')
  const worker = await createWorker('por')
  try {
    return tidyScan((await worker.recognize(image)).data.text)
  } finally {
    void worker.terminate()
  }
}
