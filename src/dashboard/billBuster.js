export function billBusterChoices(schemes) {
  return (schemes || []).flatMap((scheme) => {
    const name = scheme.schemeName || 'Bill Buster'
    if (!scheme.childBillBusters?.length) {
      const discountPercentage = Number(scheme.discountPercentage)
      if (!(discountPercentage > 0 && discountPercentage <= 100)) return []
      return [
        {
          label: name + ' \u00b7 ' + discountPercentage + '% off bill',
          product: false,
          scheme,
          body: { customerId: '', discountPercentage, discountValue: '' },
        },
      ]
    }
    return scheme.childBillBusters.flatMap((child) => {
      const { productId, variantId } = child
      const discountPercentage = Number(child.discountPercentage || 0)
      const freeQty = Number(child.freeQty || 0)
      if (
        !productId ||
        !(
          discountPercentage >= 0 &&
          discountPercentage <= 100 &&
          freeQty >= 0
        ) ||
        !(discountPercentage || freeQty)
      )
        return []
      return [
        {
          label: [
            name,
            child.productFullName || child.productName || productId,
            freeQty && freeQty + ' free',
            discountPercentage && discountPercentage + '% off',
          ]
            .filter(Boolean)
            .join(' \u00b7 '),
          product: true,
          scheme,
          child,
          body: { productId, variantId, discountPercentage, freeQty },
        },
      ]
    })
  })
}
