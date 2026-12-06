import { useCloud } from '../store/cloud'
import type { SkyState } from '../lib/sky'
import { useSky } from '../lib/useSky'
import { PageHeader } from '../components/common/PageHeader'
import { ConstellationPath, DayStrip, FreezeNote, SkyArchive, SkyHero, SkyStats, TodayParts } from '../components/stars/SkyParts'
import { SpecialBanner } from '../components/stars/SpecialDays'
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
        <StarsBody sky={sky} me={me} />
      )}
    </div>
  )
}

/** The sky, today's parts, the question and the road ahead; on narrow screens the question comes right after the sky. */
export function StarsBody({ sky, me }: { sky: SkyState; me: string }) {
  return (
    <div className="flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-10">
      <div className="min-w-0 max-lg:contents lg:space-y-8">
        <SpecialBanner className="max-lg:order-0" />
        <SkyHero sky={sky} />
        <div className="max-lg:order-4">
          <SkyStats sky={sky} />
        </div>
        <section aria-labelledby="path" className="max-lg:order-6">
          <h2 id="path" className="label mb-2">
            Takımyıldızı yolu
          </h2>
          <ConstellationPath sky={sky} />
        </section>
        <section aria-labelledby="archive" className="max-lg:order-7">
          <h2 id="archive" className="label mb-2">
            Arşiv gökyüzü
          </h2>
          <SkyArchive sky={sky} />
        </section>
      </div>
      <aside className="max-lg:contents lg:space-y-8">
        <section aria-labelledby="today-parts" className="max-lg:order-2">
          <h2 id="today-parts" className="label">
            Bugün
          </h2>
          <TodayParts sky={sky} me={me} />
          <p className="mt-2 text-sm text-muted">Bir görev ya da alışkanlık tamamlamak, günün payı için yeter.</p>
        </section>
        <section aria-labelledby="last-days" className="space-y-3 max-lg:order-5">
          <h2 id="last-days" className="label">
            Son 14 gün
          </h2>
          <DayStrip sky={sky} />
          <FreezeNote sky={sky} />
        </section>
        <div className="max-lg:order-3">
          <DayQuestion me={me} />
        </div>
      </aside>
    </div>
  )
}
