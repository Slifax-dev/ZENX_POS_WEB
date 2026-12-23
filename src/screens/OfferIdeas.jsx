import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Modal, postMethod } from './PromotionShared'
import { result } from '../dashboard/operations'
export default function OfferIdeas() {
  const enabled = useSelector((s) => s.auth.user?.aiEnabled) !== false
  const [open, show] = useState(false)
  const [ideas, setIdeas] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function generate() {
    setBusy(true)
    setError('')
    try {
      const data = await result(postMethod('api/ai/run/offerIdeas', {}))
      if (!data?.result) throw Error('No suggestions returned')
      setIdeas(data.result)
    } catch (e) {
      setError(
        String(
          e.response?.data?.errors || e.response?.data?.message || e.message
        )
      )
    } finally {
      setBusy(false)
    }
  }
  if (!enabled) return null
  return (
    <>
      <button className="retail-button" onClick={() => show(true)}>
        AI Offer Ideas
      </button>
      {open && (
        <Modal title="Combo and offer ideas" close={() => show(false)} wide>
          <div className="space-y-4">
            {!ideas && (
              <p>
                Find products often sold together and quieter hours from your
                sales history.
              </p>
            )}
            {error && <p role="alert">{error}</p>}
            {ideas && (
              <>
                <strong>{ideas.headline}</strong>
                {ideas.sections?.map((section) => (
                  <section key={section.title} className="space-y-2">
                    <h3>{section.title}</h3>
                    <p>{section.note}</p>
                    {section.rows?.length > 0 && (
                      <div className="overflow-x-auto">
                        <table>
                          <thead>
                            <tr>
                              {section.columns.map((c) => (
                                <th key={c.key}>{c.label}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {section.rows.map((row, i) => (
                              <tr key={i}>
                                {section.columns.map((c) => (
                                  <td key={c.key}>{row[c.key]}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                ))}
              </>
            )}
            <button
              type="button"
              className="retail-primary"
              disabled={busy}
              onClick={generate}
            >
              {busy ? 'Analysing sales…' : 'Generate ideas · 3 credits'}
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
