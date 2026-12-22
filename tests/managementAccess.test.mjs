import test from 'node:test'
import assert from 'node:assert/strict'
import {
  managementAccess,
  userControls,
} from '../src/utils/managementAccess.js'
import {
  validateManagedUser,
  managedUserPayload,
} from '../src/utils/userFormValidation.js'
import reducer, {
  setRoleFeatures,
  setBillingAccessRole,
  clearBillingAccessRole,
} from '../src/redux/roleAccessSlice.js'

const permissions = [
  {
    feature: 'User Access',
    status: 1,
    subFeatures: [
      { subFeature: 'Users', view: 1, add: 0, edit: 1 },
      { subFeature: 'Roles', view: 1, add: '1', edit: '0' },
      { subFeature: 'Access Levels', view: 1, add: 0, edit: 0 },
    ],
  },
]
const user = { isAdmin: 1, roleId: 8, permissions }
const denied = { add: false, edit: false }

test('Each user management screen respects its own action permissions', () => {
  assert.deepEqual(managementAccess(user, 'Users'), { add: false, edit: true })
  assert.deepEqual(managementAccess(user, 'Roles'), { add: true, edit: false })
  assert.deepEqual(managementAccess(user, 'Access Levels'), denied)
  assert.deepEqual(
    managementAccess(
      { ...user, permissions: [{ ...permissions[0], status: 0 }] },
      'Users'
    ),
    denied
  )
  assert.deepEqual(managementAccess({ permissions: [] }, 'Users'), denied)
})
test('Explicit denials and plan locks take precedence across permission formats', () => {
  const role = [
    {
      featureName: 'User Access',
      subFeatures: [
        { subFeatureName: 'Users', status: 1, isView: 1, isAdd: 1, isEdit: 0 },
      ],
    },
  ]
  assert.deepEqual(managementAccess(user, 'Users', role), denied)
  const menu = {
    permissions: [{ featureName: 'Roles', isView: 1, isAdd: 1, isEdit: 1 }],
  }
  assert.deepEqual(managementAccess(menu, 'Roles'), { add: true, edit: true })
  assert.deepEqual(
    managementAccess(menu, 'Roles', [
      { featureName: 'Roles', isView: 1, isEdit: 1, locked: true },
    ]),
    denied
  )
})
test('User management requires server approval, available seats and editable rows', () => {
  const rights = { add: true, edit: true }
  const blocked = userControls({ canManageUsers: false }, rights)
  assert.ok(blocked.noAdd && blocked.noEdit({}))
  const data = { canManageUsers: true, userLimit: { used: 4, max: 4 } }
  const full = userControls(data, rights)
  assert.ok(full.noAdd)
  assert.equal(full.noEdit({ canEdit: true }), false)
  assert.equal(full.noEdit({ canEdit: 0 }), true)
  assert.equal(
    userControls({ canManageUsers: 1, users: [] }, rights).noAdd,
    false
  )
})
test('Editing without a new password preserves it and creating requires one', () => {
  const values = {
    name: 'Test User',
    email: 'test@example.com',
    mobile: '9000000000',
    password: '',
    roleId: '3',
    maxDiscountPercentage: '0',
    status: 1,
  }
  assert.ok(validateManagedUser(values).password)
  assert.deepEqual(validateManagedUser(values, true), {})
  const payload = managedUserPayload(values, { id: 12 })
  assert.equal(payload.password, null)
  assert.equal(payload.id, 12)
  assert.equal(payload.roleId, 3)
  assert.ok(
    validateManagedUser({ ...values, maxDiscountPercentage: 101 }, true)
      .maxDiscountPercentage
  )
})
test('Switching sessions clears role permissions and billing privileges', () => {
  let s = reducer(undefined, setRoleFeatures(permissions))
  s = reducer(
    s,
    setBillingAccessRole({
      allowDiscount: 1,
      allowRefund: 1,
      allowPriceOverride: 1,
    })
  )
  assert.equal(s.features.length, 1)
  assert.deepEqual(reducer(s, clearBillingAccessRole()), {
    features: [],
    allowDiscount: false,
    allowRefund: false,
    allowPriceOverride: false,
  })
})

test('View alone does not grant writes when the profile has no role ID', () => {
  const profile = { isAdmin: 1, permissions: [{ feature: 'Roles', view: 1 }] }
  assert.deepEqual(managementAccess(profile, 'Roles'), denied)
})
