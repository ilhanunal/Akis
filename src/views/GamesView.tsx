import { Link, useParams } from 'react-router-dom'
import { PageHeader } from '../components/common/PageHeader'
import { BesHarf } from '../components/games/BesHarf'
import { TavlaView } from '../components/games/tavla/TavlaView'
import { cloudEnabled, otherThan, personOf } from '../lib/cloud/config'
import { useCloud } from '../store/cloud'
import { useIsPhone } from '../lib/useMedia'

const GAMES = [
  { id: 'bes-harf', to: '/oyunlar', label: 'Beş Harf' },
  { id: 'tavla', to: '/oyunlar/tavla', label: 'Tavla' },
] as const

/** Little games to play against each other: Beş Harf, a word a day, and tavla, played live. */
export function GamesView() {
  const { game } = useParams()
  const person = useCloud((s) => s.person)
  const isPhone = useIsPhone()
  const me = cloudEnabled ? personOf(person) : { id: 'ben', name: 'Sen' }
  const other = cloudEnabled && person ? otherThan(person) : undefined
  const current = game === 'tavla' ? 'tavla' : 'bes-harf'

  const tabs = (
    <nav aria-label="Oyun" className="flex rounded-full border border-line p-0.5 text-sm">
      {GAMES.map((g) => (
        <Link
          key={g.id}
          to={g.to}
          replace
          aria-current={current === g.id ? 'page' : undefined}
          className={`rounded-full px-3.5 py-1 ${current === g.id ? 'bg-ink font-medium text-bg' : 'text-muted hover:text-ink'}`}
        >
          {g.label}
        </Link>
      ))}
    </nav>
  )

  if (current === 'tavla')
    return (
      <div className="mx-auto max-w-3xl">
        <PageHeader title="Oyunlar" subtitle="Tavla: masayı aç, karşına geçsin. Mars iki puan." actions={tabs} />
        {cloudEnabled && me && other ? (
          <TavlaView key={me.id} me={me as typeof other} other={other} />
        ) : (
          <TavlaView me={{ id: 'ben', name: 'Sen', color: '#888', to: 'sana' }} />
        )}
      </div>
    )

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Oyunlar" subtitle="Her gün bir kelime, ikinize de aynı. Kim daha hızlı bulacak?" actions={tabs} />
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
