import { Camera, Library, type LucideIcon } from 'lucide-react'
import type { ChangeEvent } from 'react'
import type { PendingUpload } from '../lib/db'
import { shrink } from '../lib/photos'

type Kind = PendingUpload['kind']

const BUTTONS: [Kind, string, LucideIcon][] = [
  ['cover', 'Tirar foto da capa', Camera],
  ['spine', 'Foto da lombada', Library],
]

/** "Tirar foto da capa" / "Foto da lombada" (SCREENS §4): abre a câmera traseira e entrega a foto já reduzida. */
export function PhotoButtons({ onPhoto, taken = [] }: { onPhoto: (kind: Kind, blob: Blob) => void; taken?: Kind[] }) {
  const pick = (kind: Kind) => async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // a mesma foto de novo dispara o change
    if (!file) return
    try {
      onPhoto(kind, await shrink(file))
    } catch (error) {
      console.error('foto ilegível', error)
      alert('Não consegui usar essa foto. Tente outra.')
    }
  }

  return (
    <div className="flex justify-center gap-2">
      {BUTTONS.map(([kind, label, Icon]) => (
        <label key={kind} className={`flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold ${taken.includes(kind) ? 'bg-rose text-rose-ink-strong' : 'bg-surface text-ink-body'}`}>
          <Icon size={16} aria-hidden />
          {label}
          <input type="file" accept="image/*" capture="environment" onChange={pick(kind)} className="sr-only" />
        </label>
      ))}
    </div>
  )
}
