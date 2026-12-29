export const RESTAURANT_ACCOUNT_MESSAGE =
  'This is a restaurant account. Please sign in with the ZenxPOS Restaurant app.'

// Food & Beverage is the restaurant business type; restaurants use the restaurant app.
export const isRestaurantAccount = (user) => {
  const type = String(user?.businessType ?? '').trim().toLowerCase()
  return type === 'food & beverage' || type.includes('restaurant')
}
