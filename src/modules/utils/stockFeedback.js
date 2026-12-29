import { Toast } from '../browser'

export function stockAlert(nativeAlert, title, message, buttons) {
  if (buttons?.length) return nativeAlert.alert(title, message, buttons)

  const label = String(title || '')
  const text = String(message || '')
  const type = /validation|no data/i.test(label) ? 'warning' : 'error'
  Toast.show({ type, text1: label, text2: text })
}
