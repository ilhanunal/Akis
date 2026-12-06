import { useCloud } from '../store/cloud'
import { useSky } from '../lib/useSky'
import { PageHeader } from '../components/common/PageHeader'
import { ConstellationPath, DayStrip, FreezeNote, SkyHero, SkyStats, TodayParts } from '../components/stars/SkyParts'
import { DayQuestion } from '../components/stars/DayQuestion'

/** The shared streak as a night sky, the question of the day, and the road of constellations ahead. */
export function StarsView() {
  const me = useCloud((s) => s.person)
  const sky = useSky()

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Yıldızlar"
        subtitle="İkiniz de günün bir görevini ya da alışkanlığını bitirdiğinizde gökyüzüne bir yıldız eklenir. Takımyıldızı tamamlanınca sıradaki açılır."
      />
      {!sky || !me ? (
        <p className="text-muted">Gökyüzü yükleniyor…</p>
      ) : (
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0 space-y-8">
            <SkyHero sky={sky} />
            <SkyStats sky={sky} />
            <section aria-labelledby="path">
              <h2 id="path" className="label mb-2">
                Takımyıldızı yolu
              </h2>
              <ConstellationPath sky={sky} />
            </section>
          </div>
          <aside className="space-y-8">
            <section aria-labelledby="today-parts">
              <h2 id="today-parts" className="label">
                Bugün
              </h2>
              <TodayParts sky={sky} me={me} />
              <p className="mt-2 text-sm text-muted">Bir görev ya da alışkanlık tamamlamak, günün payı için yeter.</p>
            </section>
            <section aria-labelledby="last-days" className="space-y-3">
              <h2 id="last-days" className="label">
                Son 14 gün
              </h2>
              <DayStrip sky={sky} />
              <FreezeNote sky={sky} />
            </section>
            <DayQuestion me={me} />
          </aside>
        </div>
      )}
    </div>
  )
}
