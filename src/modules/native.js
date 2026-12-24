import { toast } from 'sonner'
export * from 'react-native-web'
export const ToastAndroid = { show: (message) => toast(message) }
export const Alert = {
  alert(title, message, buttons) {
    const text = [title, message].filter(Boolean).join('\n')
    if (!buttons?.length) {
      window.alert(text)
      return
    }
    if (buttons.length === 1) {
      window.alert(text)
      buttons[0].onPress?.()
      return
    }
    const dialog = document.createElement('dialog')
    dialog.style.cssText =
      'margin:auto;width:min(430px,90vw);padding:24px;border-radius:16px;background:var(--dropdown-bg);color:var(--text-color);white-space:pre-line;box-shadow:0 10px 48px #0004'
    const p = document.createElement('p')
    p.textContent = text
    const actions = document.createElement('div')
    actions.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;margin-top:20px'
    dialog.append(p, actions)
    for (const b of buttons) {
      const btn = document.createElement('button')
      btn.textContent = b.text
      btn.style.cssText =
        'flex:1 1 100px;min-height:40px;border:1px solid var(--border-color);padding:8px 14px;border-radius:8px;cursor:pointer'
      if (b.style === 'destructive') btn.style.color = 'var(--module-danger)'
      btn.onclick = () => {
        dialog.close()
        b.onPress?.()
      }
      actions.append(btn)
    }
    dialog.oncancel = () =>
      buttons.find((b) => b.style === 'cancel')?.onPress?.()
    dialog.onclose = () => dialog.remove()
    document.body.append(dialog)
    dialog.showModal()
  },
}
