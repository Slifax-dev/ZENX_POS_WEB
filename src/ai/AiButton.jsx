import { useState, useEffect, useRef } from 'react'
import { useData, result } from '../dashboard/operations'
import { Status } from '../dashboard/Tables'
import { postMethod } from '../api/axiosInstance'
export default function AiButton({ name, onApply }) {
  const [open, set] = useState(false)
  return (
    <>
      <button onClick={() => set(true)}>AI Fill</button>
      {open && <Draft name={name} onApply={onApply} close={() => set(false)} />}
    </>
  )
}
function Draft({ name, onApply, close }) {
  const ref = useRef(null)
  const credits = useData('api/ai/credits')
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    ref.current.showModal()
  }, [])
  async function submit(e) {
    e.preventDefault()
    const input = e.currentTarget.elements.product.value.trim()
    if (input.length < 3) return setError('Enter at least three characters.')
    setBusy(true)
    setError('')
    try {
      if (draft) {
        await onApply(draft)
        close()
        return
      }
      const data = await result(
        postMethod('api/ai/run/productFill', { name: input })
      )
      credits.refresh()
      if (!data?.result?.draft)
        throw Error(data?.result?.message || 'No draft returned.')
      setDraft(data.result.draft)
    } catch (e) {
      setError(e.response?.data?.message || e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <dialog
      ref={ref}
      className="product-modal small"
      onCancel={(e) => (busy ? e.preventDefault() : close())}
    >
      <h3>Create the product from its name</h3>
      <Status query={credits} />
      {credits.data && (
        <p>
          {credits.data.left} of {credits.data.daily} credits left today
        </p>
      )}
      <form onSubmit={submit} className="flex-col items-stretch!">
        <label>
          Product name
          <input
            name="product"
            defaultValue={name}
            required
            readOnly={!!draft}
          />
        </label>
        {draft && (
          <>
            <p>
              {draft.fullName} · {draft.shortName} · HSN {draft.hsn} ·{' '}
              {draft.packSize}
            </p>
            {['category', 'subCategory', 'brand', 'unit', 'tax'].map(
              (k) =>
                draft[k] && (
                  <div key={k}>
                    {k} · {draft[k].name} {draft[k].id ? '' : '(new)'}
                  </div>
                )
            )}
            <small>
              Applying creates missing master records immediately. Review prices
              before saving the product.
            </small>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="tools">
          <button disabled={busy} type="button" onClick={close}>
            Cancel
          </button>
          <button
            disabled={
              busy || (!draft && (!credits.data || credits.data.left < 1))
            }
            className="primary"
          >
            {draft ? 'Apply draft' : 'Generate · 1 credit'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
