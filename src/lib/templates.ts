import { fmt } from './dates'

/** Starting points for a new page, in BlockNote's partial block format. */
export interface Template {
  id: string
  name: string
  icon: string
  title: () => string
  blocks: () => unknown[]
}

const h = (text: string, level = 2) => ({ type: 'heading', props: { level }, content: text })
const p = (text = '') => ({ type: 'paragraph', content: text })
const todo = (text = '') => ({ type: 'checkListItem', content: text })
const bullet = (text = '') => ({ type: 'bulletListItem', content: text })

export const TEMPLATES: Template[] = [
  {
    id: 'gunluk',
    name: 'Günlük',
    icon: '📔',
    title: () => fmt(new Date(), 'd MMMM yyyy, EEEE'),
    blocks: () => [h('Bugün nasıldı?'), p(), h('Minnettar olduğum üç şey'), bullet(), bullet(), bullet(), h('Yarın için'), todo()],
  },
  {
    id: 'yapilacak',
    name: 'Yapılacaklar',
    icon: '✅',
    title: () => 'Yapılacaklar',
    blocks: () => [todo(), todo(), todo()],
  },
  {
    id: 'toplanti',
    name: 'Toplantı notu',
    icon: '🗓️',
    title: () => `Toplantı · ${fmt(new Date(), 'd MMMM')}`,
    blocks: () => [h('Katılanlar'), bullet(), h('Gündem'), bullet(), h('Notlar'), p(), h('Sonraki adımlar'), todo()],
  },
  {
    id: 'plan',
    name: 'Plan',
    icon: '🎯',
    title: () => '',
    blocks: () => [h('Amaç'), p(), h('Adımlar'), todo(), todo(), h('Gerekenler'), bullet(), h('Bütçe ve tarih'), p()],
  },
  {
    id: 'okuma',
    name: 'Kitap / film notu',
    icon: '📚',
    title: () => '',
    blocks: () => [p('Puan: ★★★★☆'), h('Özet'), p(), h('Akılda kalanlar'), bullet(), h('Alıntılar'), { type: 'quote', content: '' }],
  },
  {
    id: 'liste',
    name: 'Alışveriş listesi',
    icon: '🛒',
    title: () => 'Alışveriş listesi',
    blocks: () => [h('Market', 3), todo(), todo(), h('Diğer', 3), todo()],
  },
]
