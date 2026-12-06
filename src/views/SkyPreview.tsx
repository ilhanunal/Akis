// Development-only screen for checking the sky without a database: fakes both people's history.
import { useEffect, useMemo, useState } from 'react'
import { useGlobal } from '../store/global'
import { addDays } from 'date-fns'
import { CONSTELLATIONS } from '../lib/constellations'
import { computeSky, SKY_START } from '../lib/sky'
import { dayKey, fromKey } from '../lib/dates'
import { SkyCard } from '../components/stars/SkyParts'
import { StarsBody } from './StarsView'

export function SkyPreview() {
  const [days, setDays] = useState(9)
  const [sedefToday, setSedefToday] = useState(false)
  const [special, setSpecial] = useState(false)
  useEffect(() => {
    const id = 'preview-special'
    if (special)
      useGlobal.getState().put({
        id,
        workspace: 'ortak',
        kind: 'special',
        data: { id, title: 'Tanıştığımız gün', date: '2024-' + dayKey().slice(5), yearly: true, by: 'ilhan', createdAt: '' },
      })
    else useGlobal.getState().drop(id)
  }, [special])
  const sky = useMemo(() => {
    const today = dayKey(addDays(fromKey(SKY_START), days))
    const all = new Set(Array.from({ length: days }, (_, i) => dayKey(addDays(fromKey(SKY_START), i))))
    all.delete(dayKey(addDays(fromKey(SKY_START), 3))) // one missed day, saved by the freeze
    const ilhan = new Set([...all, today])
    const sedef = new Set([...all, ...(sedefToday ? [today] : [])])
    return computeSky({ ilhan, sedef }, ['ilhan', 'sedef'], today)
  }, [days, sedefToday])

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label>
          Gün: <input type="range" min={0} max={80} value={days} onChange={(e) => setDays(Number(e.target.value))} />
          {days}
        </label>
        <label>
          <input type="checkbox" checked={sedefToday} onChange={(e) => setSedefToday(e.target.checked)} /> Sedef bugün bitirdi
        </label>
        <label>
          <input type="checkbox" checked={special} onChange={(e) => setSpecial(e.target.checked)} /> Özel gün
        </label>
        <span>{CONSTELLATIONS.length} takımyıldızı</span>
      </div>
      <div className="max-w-xs">
        <SkyCard sky={sky} />
      </div>
      <StarsBody sky={sky} me="ilhan" />
    </div>
  )
}
