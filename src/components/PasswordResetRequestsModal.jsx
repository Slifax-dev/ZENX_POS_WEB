import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import api from '../api/apiServices'
import { postMethod } from '../api/axiosInstance'
import { result, useData } from '../dashboard/operations'
import { Status } from '../dashboard/Tables'

export default function PasswordResetRequestsModal({ onClose }) {
  const ref = useRef(null)
  const [selected, setSelected] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const query = useData(api.zenxposPasswordResetRequests)
  useEffect(() => {
    ref.current.showModal()
  }, [])
  async function reset(e) {
    e.preventDefault()
    if (busy || !selected) return
    const { newPassword, confirmPassword } = Object.fromEntries(
      new FormData(e.currentTarget)
    )
    if (newPassword !== confirmPassword)
      return setError('Passwords do not match.')
    setBusy(true)
    try {
      await result(
        postMethod(api.zenxposResetRequestedPassword, {
          requestId: selected.requestId,
          newPassword,
          confirmPassword,
        })
      )
      setSelected(null)
      setError('')
      query.refresh()
      toast.success('Password reset')
    } catch (e) {
      setError(e.response?.data?.message || e.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <dialog
      ref={ref}
      aria-label="Password Requests"
      className="pos-page p-4! m-auto w-[min(480px,94vw)] rounded-xl bg-[var(--dropdown-bg)] text-[var(--text-color)] backdrop:bg-black/50"
      onCancel={(e) => (busy ? e.preventDefault() : onClose())}
    >
      <div className="flex items-center justify-between gap-3">
        <h3>Password Requests</h3>
        <button disabled={busy} onClick={onClose}>
          Close
        </button>
      </div>
      <Status query={query} />
      {query.data?.length === 0 && <p>No pending requests.</p>}
      {query.data?.map((row) => (
        <button
          key={row.requestId}
          disabled={busy}
          aria-pressed={selected === row}
          onClick={() => {
            setSelected(row)
            setError('')
          }}
        >
          {row.name} · {row.mobile} · {row.requestedAt}
        </button>
      ))}
      {selected && (
        <form key={selected.requestId} onSubmit={reset}>
          <h3>Reset password for {selected.name}</h3>
          {['newPassword', 'confirmPassword'].map((key, i) => (
            <label className="w-full" key={key}>
              {i ? 'Confirm Password' : 'New Password'}
              <input
                required
                type="password"
                autoComplete="new-password"
                name={key}
              />
            </label>
          ))}
          {error && <p role="alert">{error}</p>}
          <button className="primary w-auto" disabled={busy}>
            Reset Password
          </button>
        </form>
      )}
    </dialog>
  )
}
