import { useState } from 'react'
import { toast } from 'sonner'
import { Check, ChevronDown, ChevronUp, Tags, X } from 'lucide-react'
import { SaleDialog } from './SaleDialog'
import { money } from './operations'

// The app's Bill Buster window: one card per scheme, tick the offers, then Apply.
// Offers from only one scheme can be ticked at a time.
export function BillBusterDialog({ offers, busy, apply, close }) {
  const [open, setOpen] = useState(null)
  const [picked, setPicked] = useState([])
  const schemes = [...new Set(offers.map((o) => o.scheme))]
  const toggle = (offer) =>
    setPicked((list) =>
      list.includes(offer) ? list.filter((o) => o !== offer) : [...list, offer]
    )
  const box = (offer, name) => (
    <input
      type="checkbox"
      aria-label={name}
      checked={picked.includes(offer)}
      disabled={!!picked.length && picked[0].scheme !== offer.scheme}
      onChange={() => toggle(offer)}
    />
  )
  return (
    <SaleDialog icon={Tags} title="Bill Buster" close={close}>
      <p className="buster-hint">Choose an offer to apply to this bill</p>
      <div className="buster-list">
        {schemes.map((scheme, index) => {
          const items = offers.filter((o) => o.scheme === scheme)
          const name = scheme.schemeName || 'Bill Buster'
          const expanded = open === index
          return (
            <section className="buster-card" data-open={expanded} key={index}>
              <button
                type="button"
                className="buster-scheme"
                aria-expanded={expanded}
                onClick={() => setOpen(expanded ? null : index)}
              >
                <span>{name}</span>
                {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
              {expanded &&
                (items[0].product ? (
                  <div className="buster-items">
                    <div className="buster-row buster-head">
                      <span />
                      <span>Product Name</span>
                      <span>Pack Size</span>
                      <span>Discount</span>
                      <span>Free Qty</span>
                    </div>
                    {items.map((offer, i) => {
                      const product =
                        offer.child.productFullName || offer.child.productName || '-'
                      return (
                        <label className="buster-row" key={i}>
                          {box(offer, product)}
                          <span>{product}</span>
                          <span>{offer.child.packSize || '-'}</span>
                          <span className="buster-discount">
                            {offer.body.discountPercentage
                              ? offer.body.discountPercentage + '%'
                              : '-'}
                          </span>
                          <span>{offer.body.freeQty || '-'}</span>
                        </label>
                      )
                    })}
                  </div>
                ) : (
                  <label className="buster-bill">
                    {box(items[0], name)}
                    <dl>
                      <dt>Bill Amount</dt>
                      <dd>{money(Number(scheme.billAmount || 0))}</dd>
                      <dt>Discount</dt>
                      <dd className="buster-discount">{items[0].body.discountPercentage}%</dd>
                      <dt>From Date</dt>
                      <dd>{scheme.fromDate || '-'}</dd>
                      <dt>To Date</dt>
                      <dd>{scheme.toDate || '-'}</dd>
                    </dl>
                  </label>
                ))}
            </section>
          )
        })}
      </div>
      <div className="dialog-footer">
        <button type="button" onClick={close}>
          <X size={16} />
          Cancel
        </button>
        <button
          type="button"
          className="primary"
          disabled={busy}
          onClick={() =>
            picked.length ? apply(picked) : toast.info('Please select at least one Bill Buster.')
          }
        >
          <Check size={16} />
          Apply
        </button>
      </div>
    </SaleDialog>
  )
}
