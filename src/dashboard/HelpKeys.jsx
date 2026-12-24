import { useLayoutEffect, useRef } from 'react'
import { CircleHelp, X } from 'lucide-react'
import { actions } from './billingPreferences'
import { Status } from './Tables'

export function HelpKeys({ panel, mappings, close }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    const place = () => {
      const box = panel.side.getBoundingClientRect()
      const width = Math.min(innerWidth - 24, Math.max(320, Math.min(box.width, innerWidth * 0.27)))
      const right = Math.max(12, innerWidth - box.right)
      dialog.style.width = width + 'px'
      dialog.style.right = Math.min(right, innerWidth - width - 12) + 'px'
      dialog.style.top = Math.max(12, Math.min(box.top + box.height * 0.1, innerHeight * 0.14)) + 'px'
      dialog.style.height = Math.min(box.height * 0.75, innerHeight * 0.8) + 'px'
    }
    place()
    dialog.showModal()
    window.addEventListener('resize', place)
    return () => {
      window.removeEventListener('resize', place)
      dialog.close()
    }
  }, [panel])

  return (
    <dialog
      ref={ref}
      className="help-keys"
      aria-labelledby="help-keys-title"
      onCancel={close}
      onClick={event => {
        if (event.target !== event.currentTarget) return
        const box = event.currentTarget.getBoundingClientRect()
        if (event.clientX < box.left || event.clientX > box.right ||
            event.clientY < box.top || event.clientY > box.bottom) close()
      }}
    >
      <div className="help-keys-header">
        <CircleHelp size={18} />
        <h3 id="help-keys-title">Help Keys</h3>
        <button type="button" aria-label="Close" onClick={close}><X size={19} /></button>
      </div>
      <div className="help-keys-grid">
        <Status query={mappings} />
        {Array.isArray(mappings.data) && mappings.data.map(item => {
          const target = panel.buttons.get(actions[item.keyName])
          return (
            <button
              type="button"
              key={item.id ?? item.keyName}
              disabled={!target}
              onClick={() => {
                ref.current.close()
                close()
                if (target.isConnected && !target.matches(':disabled')) target.click()
              }}
            >
              <span>{item.keyName.replaceAll('/', '/\u200b')}</span>
              {item.shortKey && <kbd>{item.shortKey}</kbd>}
            </button>
          )
        })}
      </div>
    </dialog>
  )
}
