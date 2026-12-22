import { useState } from 'react'
import { Download } from 'lucide-react'
export default function MasterExportButton({ labels, values, title }) {
  const [open, setOpen] = useState(false)
  function csv() {
    setOpen(false)
    const quote = (s) =>
      '"' + (/^\s*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
    const text = [labels, ...values]
      .map((row) => row.map((v) => quote(String(v))).join(','))
      .join('\r\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(
      new Blob(['\ufeff', text], { type: 'text/csv;charset=utf-8' })
    )
    link.download = title.toLowerCase().replace(/[^a-z0-9]+/g, '_') + '.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  return (
    <>
      <div
        className="relative print:hidden"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false)
        }}
      >
        <button
          className="flex h-10 items-center gap-2 px-4"
          disabled={!values.length}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <Download size={16} />
          Export
        </button>
        {open && (
          <div className="absolute right-0 z-10 mt-1 grid min-w-36 gap-1 rounded-xl bg-[var(--dropdown-bg)] p-2 shadow-lg">
            <button onClick={csv}>CSV</button>
            <button
              onClick={() => {
                setOpen(false)
                window.print()
              }}
            >
              PDF
            </button>
          </div>
        )}
      </div>
      <table className="hidden print:table">
        <thead>
          <tr>
            {labels.map((l) => (
              <th key={l}>{l}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {values.map((row, i) => (
            <tr key={i}>
              {row.map((v, j) => (
                <td key={labels[j]}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
