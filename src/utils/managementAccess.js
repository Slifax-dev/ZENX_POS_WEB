function permissionRow(groups, label) {
  const name = (row) => row.subFeature ?? row.subFeatureName
  const group =
    groups.find((g) => g.subFeatures?.some((s) => name(s) === label)) ||
    groups.find((g) => (g.feature ?? g.featureName) === label)
  const child =
    group?.subFeatures?.find((s) => name(s) === label) ||
    group?.subFeatures?.find((s) => name(s) == null)
  const item = child || group
  if (!item) return null
  return {
    visible:
      Number(group.status ?? 1) === 1 &&
      Number(item.status ?? 1) === 1 &&
      Number(item.view ?? item.isView ?? group.view ?? group.isView) === 1,
    locked: Boolean(Number(group.locked) || Number(item.locked)),
    add: item.add ?? item.isAdd,
    edit: item.edit ?? item.isEdit,
  }
}
export function managementAccess(user, label, features = []) {
  const menu = permissionRow(user?.permissions || [], label)
  const role = permissionRow(features, label)
  function can(action) {
    if (
      !menu?.visible ||
      menu.locked ||
      role?.locked ||
      role?.visible === false
    )
      return false
    const flags = [menu[action], role?.[action]].filter((v) => v != null)
    return flags.length > 0 && flags.every((v) => Number(v) === 1)
  }
  return { add: can('add'), edit: can('edit') }
}

export function userControls(data, access) {
  const allowed = Number(data?.canManageUsers) === 1
  const limit = data?.userLimit
  const max = limit?.max ?? 3
  const used =
    limit?.used ??
    data?.users?.filter((r) => Number(r.status) === 1).length ??
    0
  const reached =
    used >= max || (limit?.max != null && Number(limit.reached) === 1)
  return {
    allowed,
    max,
    used,
    reached,
    noAdd: !allowed || !access.add || reached,
    noEdit: (row) =>
      !allowed ||
      !access.edit ||
      (row.canEdit != null && Number(row.canEdit) !== 1),
  }
}
