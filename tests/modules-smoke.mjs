import { build } from 'vite'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
const dialogs = process.argv.includes('--dialogs')
const fixture = dialogs ? './dialogs-fixture.jsx'
  : process.argv.includes('--reports') ? './reports-fixture.jsx' : './modules-fixture.jsx'
const entry = fileURLToPath(new URL(fixture, import.meta.url))
const output = await build({
  logLevel: 'error',
  plugins: [
    {
      name: 'mock-network',
      enforce: 'pre',
      load(id) {
        if (id.replaceAll('\\', '/').endsWith('/src/api/axiosInstance.js'))
          return `
 const product={id:4,productId:4,productFullName:'Tea',productShortName:'Tea',productCode:'P01',status:1,unitTypeName:'g'}
 let variants=[{id:101,variantCode:'V1',packSize:'500 g',variantQty:0,status:1},{id:102,variantCode:'V2',packSize:'250 g',variantQty:0,status:1}]
 export function getMethod(url,body){
 if(window.reportApi)return Promise.resolve(window.reportApi(url,body))
 if(window.saleApi)return Promise.resolve(window.saleApi(url,body))
 if(url==='api/integrations')return Promise.resolve({success:true,data:[{code:'demo',name:'Demo payments',description:'Payment gateway for retail billing',requestStatus:'requested'}]})
 if(url==='api/getHotKeys')return Promise.resolve({success:true,data:{hotKeys:[{...product,key:'F8',status:0}],pagination:{lastPage:1}}})
 if(url==='api/getKeyMappings')return Promise.resolve({success:true,data:[{keyMappingId:1,keyName:'Quantity override',shortKey:'F4'}]})
 if(url==='api/getBillCols')return Promise.resolve({success:true,data:[{billColId:1,colName:'Product Name',appStatus:1}]})
 if(url==='api/getProducts')return Promise.resolve({success:true,data:{products:[product],pagination:{lastPage:1}}})
 if(url==='api/getProductById')return Promise.resolve({success:true,data:{productDetails:product,variants}})
 if(url==='api/getProductCodePreview')return Promise.resolve({success:true,data:{productCode:'P02',variantCode:'P02-003'}})
 if(url==='api/purchase/product-sourcing')return Promise.resolve({success:true,data:[]})
 if(url==='api/deleteVariant'){
 window.variantRequests??=[]
 window.variantRequests.push(body.variantId)
 variants=variants.filter(v=>v.id!==body.variantId)
 return Promise.resolve({success:true})
 }
 const tea={productId:4,variantId:101,productFullName:'Tea',salePrice:100,packSize:'500 g'}
 if(url==='api/searchProducts')return Promise.resolve({success:true,data:[tea]})
 if(['api/searchItemWiseDiscount','api/searchPurchaseWiseDiscount'].includes(url))return Promise.resolve({success:true,data:[{...tea,id:42,fromDate:'01-12-2026',toDate:'01-12-2026',status:1,purchaseQty:2,discountPercentage:10,discounts:[{id:5,purchaseQty:2,salePrice:80}]}]})
 if(['api/updateItemWiseDiscount','api/updatePurchaseWiseDiscount'].includes(url)){window.lastOffer=body;return Promise.resolve({success:true})}
 if(url==='api/ai/run/offerIdeas'){window.ideaCalls=1;return Promise.resolve({success:true,data:{result:{headline:'Mock ideas',sections:[]}}})}
 if(!url)throw Error('Missing endpoint')
 const data=['suppliers/options','states','reports','products'].some(k=>url.endsWith('/'+k))?[]:url.includes('purchase/')?{bills:{count:0},payables:{ageing:[],topSuppliers:[]},fulfilment:{received:0,pending:0,shortClosed:0},supplierShare:[],categoryShare:[],supplierMix:[],paymentModes:[],topSuppliers:[],trend:[],poStatus:[],invoices:[],suppliers:[],rows:[],total:0,page:1,charts:{monthly:[],poStatus:[],topSuppliers:[],stockHealth:[]},lowStock:[]}:url.includes('Report')?{rows:[],totals:{},options:{},pagination:{}}:[]
 return Promise.resolve({success:true,data})
 }
 export const changeMethod=getMethod,postMethod=getMethod,downloadFile=getMethod`
      },
    },
  ],
  build: { write: false, rollupOptions: { input: entry } },
})
const chunks = output.output
const uri = chunks.find((x) => x.isEntry).fileName
const server = createServer((req, res) => {
  if (req.url === '/result') {
    let data = ''
    req.on('data', (c) => (data += c))
    req.on('end', () => {
      console.log(data)
      res.end()
      finish(JSON.parse(data).failed.length ? 1 : 0)
    })
    return
  }
  if (req.url === '/compact') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end('<!doctype html><iframe width="360" height="640" src="/"></iframe>')
    return
  }
  if (req.url === '/') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(
      '<!doctype html>' +
        chunks
          .filter((x) => x.fileName.endsWith('.css'))
          .map((x) => '<link rel="stylesheet" href="/' + x.fileName + '">')
          .join('') +
        '<div id="root"></div><script type="module" src="/' +
        uri +
        '"></script>'
    )
    return
  }
  const pathname = req.url.split('?')[0]
  const file = chunks.find((x) => '/' + x.fileName === pathname)
  if (!file) {
    res.writeHead(404)
    res.end()
    return
  }
  res.setHeader(
    'Content-Type',
    file.type === 'chunk'
      ? 'application/javascript'
      : file.fileName.endsWith('.css')
      ? 'text/css; charset=utf-8'
      : 'application/octet-stream'
  )
  res.end(file.code ?? file.source)
})
let browser, timer
function finish(code) {
  clearTimeout(timer)
  browser?.kill()
  server.closeAllConnections()
  server.close()
  process.exitCode = code
}
server.listen(0, '127.0.0.1', () => {
  browser = spawn(
    process.env.BROWSER_PATH ||
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    [
      '--headless=new',
      ...(dialogs ? ['--window-size=1320,880'] : []),
      '--disable-gpu',
      '--disable-background-networking',
      '--no-first-run',
      '--user-data-dir=' + mkdtempSync(join(tmpdir(), 'zenx-ui-')),
      'http://127.0.0.1:' + server.address().port +
        (dialogs && process.argv.includes('--compact') ? '/compact' : '/'),
    ],
    { windowsHide: true, stdio: 'ignore' }
  )
  timer = setTimeout(() => {
    console.error('Browser did not complete')
    finish(1)
  }, 75000)
})
