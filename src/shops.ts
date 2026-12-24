// Swedish shops and pharmacies, as "look it up there" links.
//
// A browser app cannot read these shops' pages (they do not allow it), so the app does not show their
// prices or stock. It opens the shop's own search for the product instead. Where a shop's search address
// could be confirmed it is used directly; the others go through a web search limited to that shop.

export type ShopGroup = 'pharmacy' | 'sport' | 'grocery' | 'alcohol'
export interface Shop {
  name: string
  group: ShopGroup
  /** Builds the address that searches this shop for the words. */
  url: (q: string) => string
}
const direct = (base: string) => (q: string) => base + encodeURIComponent(q)
const viaWeb = (site: string) => (q: string) => `https://www.google.com/search?q=${encodeURIComponent(`${q} site:${site}`)}`

export const SHOPS: Shop[] = [
  { name: 'Apotea', group: 'pharmacy', url: viaWeb('apotea.se') },
  { name: 'Apoteket', group: 'pharmacy', url: direct('https://www.apoteket.se/sok/?q=') },
  { name: 'Kronans Apotek', group: 'pharmacy', url: viaWeb('kronansapotek.se') },
  { name: 'Apotek Hjärtat', group: 'pharmacy', url: viaWeb('apotekhjartat.se') },
  { name: 'Apohem', group: 'pharmacy', url: direct('https://www.apohem.se/sok?q=') },
  { name: 'Meds', group: 'pharmacy', url: direct('https://www.meds.se/sok?q=') },
  { name: 'DOZ Apotek', group: 'pharmacy', url: viaWeb('doz.se') },
  { name: 'Gymgrossisten', group: 'sport', url: direct('https://www.gymgrossisten.com/search?q=') },
  { name: 'Svenskt Kosttillskott', group: 'sport', url: direct('https://www.svensktkosttillskott.se/search?q=') },
  { name: 'Tyngre', group: 'sport', url: viaWeb('tyngre.se') },
  { name: 'Bodystore', group: 'sport', url: viaWeb('bodystore.com') },
  { name: 'MM Sports', group: 'sport', url: viaWeb('mmsports.se') },
  { name: 'Proteinbolaget', group: 'sport', url: viaWeb('proteinbolaget.se') },
  { name: 'Life', group: 'sport', url: viaWeb('life.se') },
  { name: 'ICA', group: 'grocery', url: viaWeb('ica.se') },
  { name: 'Coop', group: 'grocery', url: direct('https://www.coop.se/handla/sok/?q=') },
  { name: 'Willys', group: 'grocery', url: direct('https://www.willys.se/sok?q=') },
  { name: 'Hemköp', group: 'grocery', url: direct('https://www.hemkop.se/sok?q=') },
  { name: 'Mathem', group: 'grocery', url: direct('https://www.mathem.se/se/search/products/?q=') },
  { name: 'Matsmart', group: 'grocery', url: viaWeb('matsmart.se') },
  { name: 'Systembolaget', group: 'alcohol', url: direct('https://www.systembolaget.se/sortiment/?q=') },
]
export const GROUP_LABEL: Record<ShopGroup, string> = { pharmacy: 'Pharmacies', sport: 'Sports nutrition shops', grocery: 'Grocery shops', alcohol: 'Alcohol' }
