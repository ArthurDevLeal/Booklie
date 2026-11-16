import { useCallback, useState } from 'react'
import { Button } from '../components/Button'
import { Celebration } from '../components/Celebration'
import * as Form from '../components/Form'
import { Sheet } from '../components/Sheet'
import { StarPicker } from '../components/Stars'
import { db, save, type Reading } from '../lib/db'
import { clip } from '../lib/text'

// rótulos do canvas "Avaliar"
const WORDS: Record<number, string> = { 1: 'Não gostei', 1.5: 'Não gostei', 2: 'Meh', 2.5: 'Ok', 3: 'Bom', 3.5: 'Muito bom', 4: 'Gostei muito', 4.5: 'Amei!', 5: 'Favorito da vida' }
const MAX = 2000

/** onSaved: depois de salvar (padrão: fechar). Vindo do "Terminei", o detalhe abre o adesivo de livro terminado. */
type Props = { reading: Reading; cheer?: string; onClose: () => void; onSaved?: () => void }

/** Avaliar (SCREENS §7): nota de 1 a 5 com meia e comentário, os dois opcionais (PRD §4.5). Montado só aberto. */
export function RateBook({ reading, cheer: initialCheer, onClose, onSaved = onClose }: Props) {
  const [rating, setRating] = useState(reading.rating)
  const [review, setReview] = useState(reading.review ?? '')
  const [cheer, setCheer] = useState(initialCheer)
  const [failed, setFailed] = useState(false)
  const endCheer = useCallback(() => setCheer(undefined), [])
  const label = rating ? `${String(rating).replace('.', ',')}, ${WORDS[rating]}` : 'Toque numa estrela'

  async function onSave() {
    try {
      // relê a linha: quem abriu o sheet pode ter uma cópia antiga (ex.: logo depois do "Terminei")
      const current = await db.readings.get(reading.id)
      if (current) await save('readings', { ...current, rating, review: clip(review.trim(), MAX) || null })
      onSaved()
    } catch {
      setFailed(true)
    }
  }

  return (
    <>
      <Sheet open onClose={onClose} title="Que nota ele merece?" subtitle="Toque na metade da estrela para dar meia nota">
        <div className="flex flex-col gap-[18px]">
          <div className="flex flex-col items-center gap-2">
            <StarPicker value={rating} onChange={setRating} valueText={label} />
            <p className={`font-display text-[19px] font-bold ${rating ? 'text-amber-ink' : 'text-ink-2'}`}>{label}</p>
          </div>

          <div className="flex flex-col gap-1">
            <Form.TextArea label="O que você achou?" value={review} onChange={(e) => setReview(e.target.value)} rows={4} maxLength={MAX} className="resize-none" />
            {review.length >= 1800 && (
              <p className="self-end text-[13px] text-ink-2 tabular-nums">
                {review.length}/{MAX}
              </p>
            )}
          </div>

          {failed && (
            <p role="alert" className="text-[15px] text-rose-ink">
              Não consegui salvar. Tente de novo.
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" onClick={onClose}>
              Depois
            </Button>
            <Button onClick={onSave}>Salvar</Button>
          </div>
        </div>
      </Sheet>
      {/* depois do Sheet: o popover precisa abrir depois do sheet para ficar por cima dele */}
      {cheer && <Celebration message={cheer} onDone={endCheer} />}
    </>
  )
}
