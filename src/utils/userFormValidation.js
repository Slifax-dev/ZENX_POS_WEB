export const managedUserPasswordHelp =
  'Use 8-72 characters. When editing, leave blank to keep the current password.'

export function validateManagedUser(values, editing = false) {
  const errors = {}
  const name = String(values.name ?? '').trim()
  const email = String(values.email ?? '').trim()
  const mobile = String(values.mobile ?? '').trim()
  const password = String(values.password ?? '')
  const discount = String(values.maxDiscountPercentage ?? '').trim()
  const roleId = Number(values.roleId)
  if (name.length < 3 || name.length > 100)
    errors.name = 'Enter a full name with 3-100 characters.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 100)
    errors.email = 'Enter a valid email address of up to 100 characters.'
  if (!/^[6-9][0-9]{9}$/.test(mobile))
    errors.mobile = 'Enter a 10-digit mobile number starting with 6, 7, 8 or 9.'
  if ((!editing || password !== '') && !password.trim()) {
    errors.password = 'Enter a password.'
  } else if (
    (!editing || password !== '') &&
    (password.length < 8 || password.length > 72)
  ) {
    errors.password = 'Password must be 8-72 characters.'
  }
  if (!Number.isSafeInteger(roleId) || roleId < 1)
    errors.roleId = 'Select a role.'
  if (
    !discount ||
    !Number.isFinite(Number(discount)) ||
    Number(discount) < 0 ||
    Number(discount) > 100
  )
    errors.maxDiscountPercentage = 'Enter a percentage from 0 to 100.'
  return errors
}

export function managedUserPayload(values, editData) {
  return {
    name: String(values.name).trim(),
    email: String(values.email).trim().toLowerCase(),
    mobile: String(values.mobile).trim(),
    password: editData && !values.password ? null : values.password,
    roleId: Number(values.roleId),
    maxDiscountPercentage: Number(values.maxDiscountPercentage),
    status: values.status,
    ...(editData ? { id: editData.id } : {}),
  }
}
