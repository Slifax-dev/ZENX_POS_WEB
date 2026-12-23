import { useEffect, useRef, useState } from 'react'
import { Download, Printer } from 'lucide-react'
import './reports.css'

export default function ReportHeader({
  title, showReportType, reportType, onReportTypeChange, reportTypeOptions,
  onExportCSV, onExportPDF, onPrint, disabled, extra,
}) {
  const [open, setOpen] = useState(false)
  const menu = useRef(null)
  useEffect(() => {
    if (!open) return
    function dismiss(event) {
      if (event.key === 'Escape' || !menu.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', dismiss)
    }
  }, [open])

  return (
    <div className="report-toolbar">
      <div>
        <h2>{title}</h2>
        {extra}
      </div>
      {showReportType && (
        <div role="group" aria-label="Report type">
          {reportTypeOptions.map(({ value, label }) => (
            <button key={value} disabled={disabled} aria-pressed={reportType === value}
              onClick={() => onReportTypeChange(value)}>{label}</button>
          ))}
        </div>
      )}
      <div>
        <div className="relative" ref={menu}>
          <button disabled={disabled} aria-expanded={open} onClick={() => setOpen(!open)}>
            <Download size={16} />Export
          </button>
          {open && (
            <div className="report-formats">
              {Object.entries({ CSV: onExportCSV, PDF: onExportPDF }).map(([label, action]) => (
                <button key={label} disabled={disabled} onClick={() => {
                  setOpen(false)
                  action()
                }}>{label}</button>
              ))}
            </div>
          )}
        </div>
        <button className="report-print" disabled={disabled} onClick={onPrint}>
          <Printer size={16} />Print Report
        </button>
      </div>
    </div>
  )
}
