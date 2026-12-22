export const formatPackSizeWithUnit = (packSize, unitTypeName) => {
  const size = String(packSize ?? '').trim()
  const unit = String(unitTypeName ?? '').trim()

  if (!size) return ''
  if (!unit || size.toLocaleLowerCase().endsWith(unit.toLocaleLowerCase())) {
    return size
  }

  return `${size} ${unit}`
}
