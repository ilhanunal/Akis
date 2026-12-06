import { Gamepad2 } from 'lucide-react'
import { PageHeader } from '../components/common/PageHeader'
import { BesHarf } from '../components/games/BesHarf'
import { cloudEnabled, otherThan, personOf } from '../lib/cloud/config'
import { useCloud } from '../store/cloud'
import { useIsPhone } from '../lib/useMedia'

/** Little games to play against each other. For now there is one: Beş Harf, a word a day. */
export function GamesView() {
  const person = useCloud((s) => s.person)
  const isPhone = useIsPhone()
  const me = cloudEnabled ? personOf(person) : { id: 'ben', name: 'Sen' }
  const other = cloudEnabled && person ? otherThan(person) : undefined

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Oyunlar"
        subtitle="Her gün bir kelime, ikinize de aynı. Kim daha hızlı bulacak?"
        actions={
          <span className="flex items-center gap-1.5 rounded-full border border-ink px-3 py-1 text-sm font-medium">
            <Gamepad2 className="size-4" />
            Beş Harf
          </span>
        }
      />
      <details className="group mx-auto mb-4 max-w-[22rem] text-sm leading-relaxed text-muted md:mb-5" open={!isPhone}>
        <summary className="cursor-pointer list-none font-medium text-ink md:hidden">
          Nasıl oynanır? <span className="text-muted group-open:hidden">▾</span>
        </summary>
        <p className="max-md:mt-1">
          Her gün ikinize de aynı beş harfli kelime gelir; günde bir hakkınız var. Kelimeyi altı tahminde bul. Harf doğru yerdeyse <Swatch kind="bh-hit" letter="K" />, kelimede var ama başka
          yerdeyse <Swatch kind="bh-near" letter="E" />, kelimede yoksa <Swatch kind="bh-miss" letter="L" /> olur. Süre ilk harfle
          başlar, uygulamadan çıkınca durur.
        </p>
      </details>
      {me ? <BesHarf key={me.id} me={me} other={other} /> : <p className="text-muted">Yükleniyor…</p>}
    </div>
  )
}

/** A small tile in the colour of one kind of mark, for the rules above the game. */
function Swatch({ kind, letter }: { kind: string; letter: string }) {
  return (
    <span className={`${kind} inline-grid size-5 place-items-center rounded align-[-0.3em] text-[11px] font-semibold`} aria-hidden>
      {letter}
    </span>
  )
}
