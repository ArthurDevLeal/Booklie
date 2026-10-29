import { Camera, Library, type LucideIcon } from 'lucide-react'
import { useState, type ChangeEvent } from 'react'
import type { PendingUpload } from '../lib/db'
import { ScanCrop } from '../screens/ScanCrop'

type Kind = PendingUpload['kind']

const BUTTONS: [Kind, string, LucideIcon][] = [
  ['cover', 'Tirar foto da capa', Camera],
  ['spine', 'Foto da lombada', Library],
]

/** "Tirar foto da capa" / "Foto da lombada" (SCREENS §4): abre a câmera traseira, passa pelo Recortar e entrega a foto já reduzida. */
export function PhotoButtons({ onPhoto, taken = [] }: { onPhoto: (kind: Kind, blob: Blob) => void; taken?: Kind[] }) {
  // o tipo fica depois de fechar: o título não troca durante a descida do painel
  const [kind, setKind] = useState<Kind>('cover')
  const [file, setFile] = useState<File | null>(null)

  const pick = (kind: Kind) => (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // a mesma foto de novo dispara o change
    if (file) {
      setKind(kind)
      setFile(file)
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
      <ScanCrop
        file={file}
        spine={kind === 'spine'}
        title={kind === 'spine' ? 'Recortar a lombada' : 'Recortar a capa'}
        onClose={() => setFile(null)}
        onDone={(blob) => {
          onPhoto(kind, blob)
          setFile(null)
        }}
      />
    </div>
  )
}
