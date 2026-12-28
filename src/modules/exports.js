export function download(blob, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
export function printHtml(html) {
  const frame = document.createElement('iframe')
  frame.setAttribute('sandbox', 'allow-same-origin allow-modals')
  frame.style.cssText =
    'width:1px;height:1px;position:fixed;bottom:0;border:none'
  frame.onload = () => {
    frame.contentWindow.print()
    setTimeout(() => frame.remove(), 30000)
  }
  frame.srcdoc = html
  document.body.append(frame)
}
export function matrix(rows, headers) {
  const keys = Object.keys(rows[0] || {})
  return [
    headers || keys,
    ...rows.map((row) =>
      Array.isArray(row) ? row : keys.map((k) => row[k] ?? '')
    ),
  ]
}
export function cell(v) {
  let text = String(v ?? '')
  if (
    typeof v === 'string' &&
    /^\s*[=+@-]/.test(text) &&
    !Number.isFinite(Number(text))
  )
    text = "'" + text
  return '"' + text.replaceAll('"', '""') + '"'
}
// Filter details of a report: [{ label, value }]; empty values are left out.
const metaRows = (meta) =>
  (Array.isArray(meta) ? meta : []).filter(
    (row) => row?.label && String(row.value ?? '').trim() !== ''
  )
// Same heading as the mobile app: store, report title and filter details above the table.
export function exportToCSV(rows, headers, name, company, title, meta) {
  const details = metaRows(meta)
  const heading =
    company || title || details.length
      ? [
          ...[company, title].filter(Boolean).map((text) => [text]),
          ...details.map((row) => [row.label, row.value]),
          [],
        ]
      : []
  download(
    new Blob(
      [
        '\ufeff',
        [...heading, ...matrix(rows, headers)]
          .map((r) => r.map(cell).join(','))
          .join('\r\n'),
      ],
      { type: 'text/csv;charset=utf-8' }
    ),
    name + '.csv'
  )
}
export function exportToPDF(rows, headers, name, title, subtitle, meta = []) {
  const escape = (t) =>
    String(t ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
  const body = matrix(rows, headers)
    .map(
      (r, i) =>
        '<tr>' +
        r
          .map((v) =>
            i ? '<td>' + escape(v) + '</td>' : '<th>' + escape(v) + '</th>'
          )
          .join('') +
        '</tr>'
    )
    .join('')
  printHtml(
    '<style>@page{size:landscape}body{font:12px system-ui}table{border-collapse:collapse;width:100%}th,td{padding:5px;border:1px solid #ccc}</style><h2>' +
      escape(title || name) +
      '</h2>' +
      escape(subtitle) +
      '<p>' +
      escape(
        metaRows(meta)
          .map((row) => row.label + ': ' + row.value)
          .join(' · ')
      ) +
      '</p><table>' +
      body +
      '</table>'
  )
}
