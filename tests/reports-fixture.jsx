import { createRoot } from 'react-dom/client'
import { Provider } from 'react-redux'
import { MemoryRouter } from 'react-router-dom'
import { configureStore } from '@reduxjs/toolkit'
import Module from '../src/modules/Module'
import { moduleNames } from '../src/modules/routes'
import '../src/index.css'
import '../src/dashboard/Workspace.css'
const store = configureStore({
  reducer: (
    s = {
      roleAccess: { allowRefund: 1, allowDiscount: 1, allowPriceOverride: 1 },
      auth: { user: { isAdmin: 1, businessName: 'Demo' } },
    }
  ) => s,
})
const pages = moduleNames.map((name) => ({
  name,
  label: name,
  path: '/' + name,
}))
import { reports } from '../src/modules/routes'
import { reportConfig } from '../src/modules/utils/reportRequests'
const el = document.getElementById('root')
const pause = (ms = 40) => new Promise(resolve => setTimeout(resolve, ms))
const failed = [], passed = [], requests = [], files = [], prints = []
const register = { key: 'purchase_register', title: 'Purchase Register', group: 'Registers', filters: ['dates', 'supplier', 'product'] }
window.reportApi = (url, body) => {
  let data = []
  if (url.endsWith('/analytics')) {
    requests.push(body)
    data = { from:'01-12-2026', to:'23-12-2026', kpis:{ordered:125}, bills:{count:1}, payables:{ageing:[],topSuppliers:[]}, trend:[],poStatus:[],topSuppliers:[] }
  }
  if (url.endsWith('/searchProducts')) data = [{ productId:4, productCode:'P01', productFullName:'Tea', packSize:'500g', variantId:101 }]
  if (url.endsWith('/getReportVariants')) data = {variants:[{value:101,code:'P01',label:'Tea'}]}
  if (url.endsWith('/reports')) data = [register]
  if (url.includes('/reports/')) data = {
    ...register, columns: [{key:'supplier',title:'Supplier'}, {key:'amount',title:'Amount',type:'money'}],
    rows: Array.from({length:32}, () => ({supplier:'Demo supplier',amount:125})), totals: {amount:4000}
  }
  if (url.endsWith('Report')) {
    requests.push({url, ...body})
    const row = {id:1,date:'01-12-2026',paymentMode:'Cash',totalCollection:125,amount:125,qty:2}
    data = {rows:Array.from({length:body.exportAll ? 64 : 32}, (_,i)=>({...row,id:i+1,date:'Day '+i})), totals:{amount:8000}, totalCollection:8000,
      options:{categories:[{label:'Drinks',value:8}], users:[{label:'Demo',value:1}]}, pagination:{currentPage:body.page,lastPage:2,totalRecords:64}}
  }
  return { success:true, data }
}
window.alert = message => failed.push(message)
HTMLAnchorElement.prototype.click = function () { files.push(this.download) }
const append = document.body.append.bind(document.body)
document.body.append = node => {
  if (node.tagName === 'IFRAME') prints.push(node.srcdoc)
  else append(node)
}
function check(ok, message) { if (!ok) throw Error(message) }
async function click(node, label) {
  check(node && !node.disabled, 'Unavailable ' + label)
  node.click()
  await pause()
}
const action = label => click([...document.querySelectorAll('button,div,span')].find(n => !n.childElementCount && n.textContent.trim() === label)
  || [...document.querySelectorAll('button')].find(n=>n.textContent.trim() === label), label)
async function run() {
  for (const page of pages.filter(p=>reports[p.name] || p.name === 'PurchaseReportsScreen' || p.name === 'PurchaseAnalyticsScreen')) {
    const kind = reports[page.name]
    const root = createRoot(el)
    try {
      el.className = 'retail-workspace'
      el.style.width = '1160px'
      el.dataset.theme = 'dark'
      root.render(<Provider store={store}><MemoryRouter><Module page={page} pages={pages} plan={{}} /></MemoryRouter></Provider>)
      for(let i=0;i<50 && !el.querySelector('[data-report],[data-purchase-reports],[data-analytics]');i++) await pause()
      await pause(100)
      const panel = el.querySelector('.web-module')
      check(panel, 'Missing module')
      for (const width of [1160,360]) {
        el.style.width = width+'px'
        el.dataset.theme = width===360 ? 'light' : 'dark'
        await pause()
        if (page.name !== 'PurchaseAnalyticsScreen') {
          const rows = panel.querySelector('[aria-label="Report rows"]')
          const head = panel.querySelector('[data-report-row="header"]')
          const total = panel.querySelector('[data-report-row="total"]')
          check(rows && head && total, 'Missing table regions')
          const top = head.getBoundingClientRect().top
          const bottom = total.getBoundingClientRect().bottom
          check(bottom <= panel.getBoundingClientRect().bottom+1, 'Hidden total '+width+' '+bottom)
          check(rows.clientHeight >= 30, 'Collapsed rows '+width+' '+rows.clientHeight)
          rows.scrollTop = 160
          await pause()
          check(rows.scrollTop > 0, 'Rows not scrolling '+width)
          check(top === head.getBoundingClientRect().top && bottom === total.getBoundingClientRect().bottom, 'Moving totals '+width)
          rows.scrollTop = 0
        }
        check(panel.scrollWidth <= panel.clientWidth+1,'Overflow '+width+' '+panel.scrollWidth)
      }
      el.style.width = '1160px'
      await pause()
      if (page.name === 'PurchaseAnalyticsScreen') {
        for(const [label, period] of Object.entries({'This month':'this_month','30 days':'last_30','90 days':'last_90','6 months':'last_180','This financial year':'this_fy'})) {
          await action(label)
          check(requests.at(-1).period === period, label)
        }
        const before = requests.length
        await action('Refresh')
        check(requests.length > before, 'Refresh')
        passed.push(page.name)
        root.unmount()
        continue
      }
      // Purchase Reports shows the date fields only for custom dates.
      if (page.name === 'PurchaseReportsScreen') {
        await action('This month')
        await action('Custom dates')
      }
      const dates = el.querySelectorAll('input[type=date]')
      check(dates.length === (kind === 'stock' ? 1 : 2), 'Inline date fields')
      check(Boolean(dates[0].max) === (!kind || kind === 'stock'), 'Date limit')
      await click(dates[0], 'date')
      check(!document.querySelector('dialog[open]'), 'Unexpected date dialog')
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(dates[0],'2025-01-02')
      dates[0].dispatchEvent(new Event('change', {bubbles:true}))
      await pause()
      check(dates[0].value === '2025-01-02', 'Date selection')
      if (kind) {
        const toolbar = el.querySelector('.report-toolbar')
        check(toolbar?.nextElementSibling?.matches('.report-filters') && !toolbar.querySelector('[aria-label="Open menu"]'), 'Inline report controls')
        const config = reportConfig[kind]
        check(requests.at(-1)?.url===config.endpoint,'Endpoint')
        for (const select of el.querySelectorAll('.report-select > button')) {
          // A ready period would replace the dates typed above.
          if (select.getAttribute('aria-label') === 'Period') continue
          await click(select,'open dropdown')
          const search = select.nextElementSibling?.querySelector('input[type=search]')
          check(search && document.activeElement === search, 'Inline dropdown search')
          if (select.getAttribute('aria-label') === 'Category') {
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(search,'drin')
            search.dispatchEvent(new Event('input',{bubbles:true}))
            await pause()
            check(el.querySelector('.report-options')?.innerText.trim() === 'Drinks','Filtered options')
          }
          await click(document.querySelector('.report-options button'),'option selection')
        }
        if(config.catalog) {
          const input = el.querySelector('input[aria-label="Search Product"]')
          input.focus()
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'Tea')
          input.dispatchEvent(new Event('input',{bubbles:true}))
          await pause(120)
          await action('Tea - 500g')
          await pause(320)
        }
        const count = requests.length
        await action('Search')
        check(requests.length>count,'Search')
        check((requests.at(-1).asOnDate || requests.at(-1).fromDate) === '02-01-2025','API date format')
        if(config.catalog) check(requests.at(-1).itemCode==='P01','Product filter')
        await click([...el.querySelectorAll('[aria-label="Report pagination"] div')].find(n => !n.childElementCount && n.textContent==='2'),'page 2')
        check(requests.at(-1).page===2,'Paging')
        if(config.types) {
          await click(el.querySelector('.report-toolbar [aria-pressed=false]'),'Type')
          check(requests.at(-1).reportType === (kind === 'salesman' ? 'sale' : 'detailed'), 'Report type')
        }
        if(kind==='payment') await action('By payment mode')
        if(kind==='sales') await action('Group by Tax')
        if(kind==='bills') await action('Show SM Code')
        await click(el.querySelector('[aria-label="Clear filters"]'),'reset')
        check(requests.at(-1).page===1 && !requests.at(-1).itemCode,'Reset')
      } else check(el.innerText.includes('Demo supplier'),'Register rows')
      const downloads = files.length, previews = prints.length
      for(const format of ['CSV','PDF']) {
        if(kind) await action('Export')
        await action(format === 'CSV' && !kind ? 'Excel' : format)
      }
      if(kind) check(requests.at(-1).exportAll && !requests.at(-1).itemCode,'Export filters')
      check(files.length===downloads+1 && files.at(-1).endsWith('.csv'),'CSV')
      if(kind) await action('Print Report')
      check(prints.length===previews+(kind?2:1) && prints.at(-1).includes('<table'),'Print/PDF')
      passed.push(page.name)
    } catch(e) { failed.push([page.name,e.message,el.innerText.slice(0,100)]) }
    root.unmount()
  }
  await fetch('/result',{method:'POST',body:JSON.stringify({passed,failed})})
}
run()
