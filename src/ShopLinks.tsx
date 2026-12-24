import { GROUP_LABEL, SHOPS, type ShopGroup } from './shops'

/** Links that search Swedish shops for a product. Folded away until wanted. */
export function ShopLinks({ query, groups, open }: { query: string; groups: ShopGroup[]; open?: boolean }) {
  const q = query.trim()
  if (!q) return null
  return (
    <details className="fold shops" open={open}>
      <summary>Look up “{q}” in Swedish shops</summary>
      {groups.map((g) => (
        <div key={g}>
          <span className="lab">{GROUP_LABEL[g]}</span>
          <div className="chips wrap">
            {SHOPS.filter((s) => s.group === g).map((s) => (
              <a key={s.name} className="chip" href={s.url(q)} target="_blank" rel="noopener noreferrer">
                {s.name} ↗
              </a>
            ))}
          </div>
        </div>
      ))}
      <p className="muted small">These open the shop in your browser. The app cannot read prices or contents from the shops, so copy the values from the product page or scan the pack.</p>
    </details>
  )
}
