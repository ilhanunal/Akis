// The constellations the shared streak lights up, one star per day, in this order. Star positions
// follow each constellation's real shape as seen from the northern hemisphere (east to the left),
// on a 100×100 field; `mag` is the star's apparent magnitude (smaller is brighter).

export interface Star {
  name: string
  x: number
  y: number
  mag: number
}

export interface Constellation {
  id: string
  name: string
  latin: string
  /** A true thing about it, shown under the sky. */
  note: string
  /** Stars in the order the days light them. Their count is the streak the constellation needs. */
  stars: Star[]
  /** Lines between stars, by index. */
  lines: [number, number][]
}

export const CONSTELLATIONS: Constellation[] = [
  {
    id: 'cassiopeia',
    name: 'Kraliçe',
    latin: 'Cassiopeia',
    note: 'Kuzey gökyüzünde yılın her gecesi görülen W biçimli takımyıldızı; adını mitolojideki Etiyopya kraliçesinden alır.',
    stars: [
      { name: 'Segin', x: 10, y: 34, mag: 3.4 },
      { name: 'Ruchbah', x: 30, y: 62, mag: 2.7 },
      { name: 'Navi', x: 50, y: 42, mag: 2.2 },
      { name: 'Schedar', x: 70, y: 68, mag: 2.2 },
      { name: 'Caph', x: 90, y: 36, mag: 2.3 },
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4]],
  },
  {
    id: 'lyra',
    name: 'Çalgı',
    latin: 'Lyra',
    note: 'Küçük ama parlak: Vega, Yaz Üçgeni’nin köşelerinden biri ve gökyüzünün en parlak beşinci yıldızıdır.',
    stars: [
      { name: 'Vega', x: 42, y: 14, mag: 0.0 },
      { name: 'Epsilon', x: 56, y: 8, mag: 4.7 },
      { name: 'Zeta', x: 47, y: 34, mag: 4.3 },
      { name: 'Delta', x: 63, y: 40, mag: 4.2 },
      { name: 'Sulafat', x: 58, y: 80, mag: 3.3 },
      { name: 'Sheliak', x: 40, y: 74, mag: 3.5 },
    ],
    lines: [[0, 1], [0, 2], [2, 3], [3, 4], [4, 5], [5, 2]],
  },
  {
    id: 'ursa-major',
    name: 'Büyük Ayı',
    latin: 'Ursa Major',
    note: 'İçindeki Büyük Kepçe’nin ön iki yıldızı Merak ve Dubhe, Kutup Yıldızı’nı gösterir.',
    stars: [
      { name: 'Dubhe', x: 78, y: 26, mag: 1.8 },
      { name: 'Merak', x: 82, y: 54, mag: 2.4 },
      { name: 'Phecda', x: 56, y: 60, mag: 2.4 },
      { name: 'Megrez', x: 52, y: 36, mag: 3.3 },
      { name: 'Alioth', x: 36, y: 32, mag: 1.8 },
      { name: 'Mizar', x: 22, y: 30, mag: 2.2 },
      { name: 'Alkaid', x: 6, y: 44, mag: 1.9 },
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]],
  },
  {
    id: 'cygnus',
    name: 'Kuğu',
    latin: 'Cygnus',
    note: 'Samanyolu’nun üzerinde süzülen bir kuğu; “Kuzey Haçı” diye de bilinir. Kuyruğundaki Deneb binlerce ışık yılı uzaktadır.',
    stars: [
      { name: 'Deneb', x: 34, y: 10, mag: 1.3 },
      { name: 'Sadr', x: 46, y: 38, mag: 2.2 },
      { name: 'Gienah', x: 22, y: 54, mag: 2.5 },
      { name: 'Zeta', x: 8, y: 72, mag: 3.2 },
      { name: 'Delta', x: 70, y: 28, mag: 2.9 },
      { name: 'Kappa', x: 88, y: 14, mag: 3.8 },
      { name: 'Eta', x: 56, y: 62, mag: 3.9 },
      { name: 'Albireo', x: 66, y: 90, mag: 3.1 },
    ],
    lines: [[0, 1], [1, 2], [2, 3], [1, 4], [4, 5], [1, 6], [6, 7]],
  },
  {
    id: 'leo',
    name: 'Aslan',
    latin: 'Leo',
    note: 'Başını oluşturan ters soru işareti “Orak” diye anılır; kalbindeki Regulus, Güneş’in yolunun neredeyse tam üzerindedir.',
    stars: [
      { name: 'Regulus', x: 70, y: 76, mag: 1.4 },
      { name: 'Eta', x: 68, y: 56, mag: 3.5 },
      { name: 'Algieba', x: 62, y: 38, mag: 2.0 },
      { name: 'Adhafera', x: 68, y: 22, mag: 3.4 },
      { name: 'Rasalas', x: 80, y: 14, mag: 3.9 },
      { name: 'Epsilon', x: 90, y: 24, mag: 3.0 },
      { name: 'Zosma', x: 30, y: 40, mag: 2.6 },
      { name: 'Denebola', x: 8, y: 56, mag: 2.1 },
      { name: 'Chertan', x: 30, y: 62, mag: 3.3 },
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6], [6, 7], [7, 8], [8, 0], [6, 8]],
  },
  {
    id: 'orion',
    name: 'Avcı',
    latin: 'Orion',
    note: 'Kışın en kolay tanınan takımyıldızı. Kemerindeki üç yıldız dizisi, kılıcında ise yıldızların doğduğu Orion Bulutsusu var.',
    stars: [
      { name: 'Betelgeuse', x: 26, y: 22, mag: 0.5 },
      { name: 'Meissa', x: 44, y: 8, mag: 3.4 },
      { name: 'Bellatrix', x: 66, y: 26, mag: 1.6 },
      { name: 'Mintaka', x: 56, y: 50, mag: 2.2 },
      { name: 'Alnilam', x: 48, y: 54, mag: 1.7 },
      { name: 'Alnitak', x: 40, y: 58, mag: 1.8 },
      { name: 'Orion Bulutsusu', x: 47, y: 68, mag: 4.0 },
      { name: 'Hatysa', x: 47, y: 76, mag: 2.8 },
      { name: 'Saiph', x: 32, y: 90, mag: 2.1 },
      { name: 'Rigel', x: 70, y: 86, mag: 0.1 },
    ],
    lines: [[0, 1], [1, 2], [0, 5], [2, 3], [3, 4], [4, 5], [4, 6], [6, 7], [5, 8], [3, 9]],
  },
  {
    id: 'gemini',
    name: 'İkizler',
    latin: 'Gemini',
    note: 'Yan yana duran iki kardeş: Castor ve Pollux. Aralık ortasındaki İkizler meteor yağmuru buradan saçılır gibi görünür.',
    stars: [
      { name: 'Castor', x: 30, y: 10, mag: 1.6 },
      { name: 'Tau', x: 26, y: 30, mag: 4.4 },
      { name: 'Mebsuta', x: 22, y: 52, mag: 3.0 },
      { name: 'Tejat', x: 16, y: 74, mag: 2.9 },
      { name: 'Propus', x: 8, y: 84, mag: 3.3 },
      { name: 'Pollux', x: 54, y: 14, mag: 1.1 },
      { name: 'Upsilon', x: 50, y: 32, mag: 4.1 },
      { name: 'Wasat', x: 52, y: 50, mag: 3.5 },
      { name: 'Mekbuda', x: 46, y: 66, mag: 3.9 },
      { name: 'Alhena', x: 42, y: 88, mag: 1.9 },
      { name: 'Iota', x: 38, y: 30, mag: 3.8 },
      { name: 'Alzirr', x: 66, y: 84, mag: 3.4 },
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8], [8, 9], [7, 11], [1, 10], [10, 6]],
  },
  {
    id: 'scorpius',
    name: 'Akrep',
    latin: 'Scorpius',
    note: 'Yaz gecelerinde ufka yakın, kıvrık kuyruklu bir akrep. Kırmızı kalbi Antares, Güneş’ten yüzlerce kat büyük bir dev yıldızdır.',
    stars: [
      { name: 'Acrab', x: 86, y: 8, mag: 2.6 },
      { name: 'Dschubba', x: 88, y: 22, mag: 2.3 },
      { name: 'Sigma', x: 74, y: 28, mag: 2.9 },
      { name: 'Antares', x: 66, y: 34, mag: 1.0 },
      { name: 'Tau', x: 60, y: 42, mag: 2.8 },
      { name: 'Larawag', x: 54, y: 54, mag: 2.3 },
      { name: 'Mu', x: 52, y: 66, mag: 3.0 },
      { name: 'Zeta', x: 50, y: 78, mag: 3.6 },
      { name: 'Eta', x: 42, y: 88, mag: 3.3 },
      { name: 'Sargas', x: 28, y: 90, mag: 1.9 },
      { name: 'Iota', x: 16, y: 84, mag: 3.0 },
      { name: 'Kappa', x: 12, y: 72, mag: 2.4 },
      { name: 'Shaula', x: 20, y: 62, mag: 1.6 },
      { name: 'Lesath', x: 27, y: 60, mag: 2.7 },
    ],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13]],
  },
]

export const daysFor = (c: Constellation) => c.stars.length
