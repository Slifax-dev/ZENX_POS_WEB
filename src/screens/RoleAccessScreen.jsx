import { managementAccess } from '../utils/managementAccess'
import { useState } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import api from '../api/apiServices'
import { postMethod } from '../api/axiosInstance'
import { useData, useAction, result } from '../dashboard/operations'
import { Status } from '../dashboard/Tables'
import { setBillingAccessRole } from '../redux/roleAccessSlice'

const permissions = { isAdd: 'Add', isEdit: 'Edit', isView: 'View' }
const billing = {
  allowDiscount: 'Allow Discount',
  allowPriceOverride: 'Allow Price Override',
  allowRefund: 'Allow Refund',
}
const flag = (value) => (Number(value) === 1 ? 1 : 0)
const allowed = (row, key) =>
  !row.limit || flag(row.limit[permissions[key].toLowerCase()]) === 1
function toggle(row, key, on) {
  if (key !== 'status')
    return { ...row, [key]: on, status: on || flag(row.status) }
  const next = { ...row, status: on }
  for (const k of Object.keys(permissions)) next[k] = allowed(row, k) ? on : 0
  return next
}
function serialize(row, locked) {
  return {
    status: flag(row.status),
    ...Object.fromEntries(
      Object.keys(permissions).map((k) => [
        k,
        locked || allowed(row, k) ? flag(row[k]) : 0,
      ])
    ),
  }
}
function Choice({ label, on, change, disabled }) {
  return (
    <label className="inline-flex! cursor-pointer items-center gap-2!">
      <input
        type="checkbox"
        className="size-4 min-h-0! shrink-0 p-0! accent-[var(--blue)]"
        disabled={disabled}
        checked={!!flag(on)}
        onChange={(e) => change(Number(e.target.checked))}
      />
      {label}
    </label>
  )
}

export default function RoleAccessScreen({ onAccessChange }) {
  const roles = useData(api.zenxposGetRoles, {
    searchStr: '',
    status: '',
    page: '',
  })
  const active = roles.data?.roles?.filter((r) => flag(r.status)) || []
  const [selected, setSelected] = useState('')
  const roleId =
    active.find((r) => String(r.id) === selected)?.id ?? active[0]?.id
  const access = useData(roleId ? api.zenxposGetRoleAccessLevels : null, {
    roleId,
  })
  const [drafts, setDrafts] = useState({})
  const draft = drafts[roleId]
  function setDraft(value) {
    setDrafts((old) => ({ ...old, [roleId]: value }))
  }
  const data = draft ?? access.data
  const features = data?.features || []
  const { busy, run } = useAction()
  const dispatch = useDispatch()
  const user = useSelector((s) => s.auth.user)
  const editable = managementAccess(
    user,
    'Access Levels',
    useSelector((s) => s.roleAccess?.features)
  ).edit
  function change(i, j, key, on) {
    const feature = features[i]
    if (!editable || flag(feature.locked) || busy) return
    const subs = feature.subFeatures || []
    let next
    if (j !== null) {
      const children = subs.map((row, index) =>
        index === j ? toggle(row, key, on) : row
      )
      const enabled = children.some((r) => flag(r.status))
      next = {
        ...(enabled ? feature : toggle(feature, 'status', 0)),
        status: Number(enabled),
        subFeatures: children,
      }
    } else if (subs.length) {
      next = {
        ...(on ? feature : toggle(feature, 'status', 0)),
        status: on,
        subFeatures: subs.map((r) => toggle(r, 'status', on)),
      }
    } else next = toggle(feature, key, on)
    setDraft({
      ...data,
      features: features.map((r, index) => (i === index ? next : r)),
    })
  }
  function save() {
    if (
      !editable ||
      !data ||
      !roleId ||
      busy ||
      !Array.isArray(data.features) ||
      !data.billingAccess
    )
      return
    const billingAccess = Object.fromEntries(
      Object.keys(billing).map((k) => [k, flag(data.billingAccess?.[k])])
    )
    for (const row of features) {
      if (flag(row.locked)) continue
      const children = row.subFeatures || []
      if (
        children.length &&
        !!flag(row.status) !== children.some((c) => flag(c.status))
      )
        return toast.error('Check sub-features for ' + row.featureName)
      for (const item of [row, ...children]) {
        if (
          !flag(item.status) &&
          Object.keys(permissions).some((k) => flag(item[k]))
        )
          return toast.error(
            'Select ' + (item.subFeatureName || item.featureName) + ' first'
          )
      }
    }
    const payload = {
      roleId,
      billingAccess,
      features: features.map((f) => ({
        featureId: f.featureId,
        ...serialize(f, flag(f.locked)),
        subFeatures: (f.subFeatures || []).map((s) => ({
          subFeatureId: s.subFeatureId,
          ...serialize(s, flag(f.locked)),
        })),
      })),
    }
    run(async () => {
      await result(postMethod(api.zenxposSaveRoleAccessLevels, payload))
      if (String(user?.roleId) === String(roleId))
        dispatch(setBillingAccessRole(billingAccess))
      setDraft(null)
      access.refresh()
      onAccessChange?.()
      toast.success('Access levels saved')
    })
  }
  function row(item, i, j) {
    return (
      <div
        className={
          'flex flex-wrap items-center justify-between gap-3 py-2 ' +
          (j === null ? 'font-semibold' : 'pl-5')
        }
      >
        <Choice
          label={item.subFeatureName || item.featureName}
          on={item.status}
          change={(on) => change(i, j, 'status', on)}
        />
        {!item.subFeatures?.length && (
          <div className="flex gap-4">
            {Object.entries(permissions).map(([key, label]) => (
              <Choice
                key={key}
                label={label}
                disabled={!allowed(item, key) && !flag(item[key])}
                on={item[key]}
                change={(on) => change(i, j, key, on)}
              />
            ))}
          </div>
        )}
      </div>
    )
  }
  return (
    <section className="pos-page retail-panel">
      <div>
        <h2>Role Access Levels</h2>
        <p className="text-sm text-[var(--muted-color)]">
          Create or Manage Roles
        </p>
      </div>
      {!editable && (
        <p role="status">You have view-only access to these settings.</p>
      )}
      {data && (!Array.isArray(data.features) || !data.billingAccess) && (
        <p role="alert">Incomplete access data. Reload before saving.</p>
      )}
      <Status query={roles} />
      {roles.data && !active.length && <p>No active roles found.</p>}
      <div className="grid items-start gap-5 md:grid-cols-[minmax(200px,30%)_1fr]">
        <div className="grid gap-4 rounded-xl border border-[var(--border-color)] p-4">
          <label>
            Role
            <select
              value={roleId ?? ''}
              disabled={busy || !active.length}
              onChange={(e) => {
                setSelected(e.target.value)
              }}
            >
              {active.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.roleTitle}
                </option>
              ))}
            </select>
          </label>
          <h3>Access</h3>
          {Object.entries(billing).map(([key, label]) => (
            <Choice
              key={key}
              label={label}
              disabled={!editable || !data || busy}
              on={data?.billingAccess?.[key]}
              change={(on) =>
                setDraft({
                  ...data,
                  billingAccess: { ...data.billingAccess, [key]: on },
                })
              }
            />
          ))}
          <button
            disabled={
              !editable ||
              busy ||
              !Array.isArray(data?.features) ||
              !data?.billingAccess
            }
            className="primary"
            onClick={save}
          >
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
        <div className="min-w-0">
          <h3>Module Access</h3>
          <Status query={access} />
          {features.map((f, i) => (
            <div
              key={f.featureId}
              className="border-b border-[var(--border-color)] py-2"
            >
              {!!flag(f.locked) && (
                <p className="text-sm">
                  {f.lockedMessage || 'Locked'}{' '}
                  {Number(user?.isAdmin) === 1 && (
                    <Link to="/subscription" className="underline">
                      Upgrade
                    </Link>
                  )}
                </p>
              )}
              <fieldset
                disabled={!editable || !!flag(f.locked) || busy}
                className="min-w-0 disabled:opacity-60"
              >
                {row(f, i, null)}
                {f.subFeatures?.map((s, j) => (
                  <div key={s.subFeatureId}>{row(s, i, j)}</div>
                ))}
              </fieldset>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
