import { useState } from 'react'
import { toast } from 'sonner'
import api from '../api/apiServices'
import { postMethod, getMethod } from '../api/axiosInstance'
import { result, useAction } from '../dashboard/operations'
export default function BulkUploadScreen({ onClose, onAdd }) {
  const { busy, run } = useAction()
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  function sample() {
    run(async () => {
      const data = await result(getMethod(api.zenxposGetProductSampleFile))
      if (!data?.fileUrl) throw Error('Sample unavailable')
      const link = document.createElement('a')
      const url = new URL(data.fileUrl, api.Base_URL)
      if (!['https:', 'http:'].includes(url.protocol))
        throw Error('Invalid sample URL')
      link.href = url.href
      link.download = data.fileName || 'sample_product_dataformat.csv'
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      link.click()
    })
  }
  function upload(e) {
    e.preventDefault()
    const form = e.currentTarget
    if (!file || !file.name.toLowerCase().endsWith('.csv'))
      return setError('Select a CSV file.')
    if (file.size > 5 * 1024 * 1024)
      return setError('CSV must be 5 MB or smaller.')
    run(async () => {
      const body = new FormData()
      body.append('file', file)
      try {
        await result(postMethod(api.zenxposProductsBulkUpload, body))
        toast.success('Products imported successfully')
        form.reset()
        setFile(null)
      } catch (e) {
        const msg =
          e.response?.data?.errors ?? e.response?.data?.message ?? e.message
        setError(typeof msg === 'string' ? msg : JSON.stringify(msg, null, 2))
      }
    })
  }
  return (
    <section className="pos-page retail-panel products">
      <div className="tools justify-between">
        <div>
          <h2>Product Bulk Upload</h2>
          <small>Create or manage products</small>
        </div>
        <div className="tools">
          <button disabled={busy} onClick={onClose}>
            Manage Products
          </button>
          <button className="primary" disabled={busy} onClick={onAdd}>
            Add New Product
          </button>
        </div>
      </div>
      <div className="product-section">
        <h3>1. Download sample CSV</h3>
        <p>Fill in your products using the sample columns and save as CSV.</p>
        <button disabled={busy} onClick={sample}>
          Download Sample
        </button>
      </div>
      <form onSubmit={upload} className="product-section">
        <label>
          2. Choose CSV file
          <input
            type="file"
            accept=".csv,text/csv"
            disabled={busy}
            onChange={(e) => {
              setError('')
              setFile(e.target.files[0])
            }}
          />
        </label>
        <button disabled={busy || !file} className="primary">
          Upload
        </button>
        <button
          type="reset"
          disabled={busy}
          onClick={() => {
            setFile(null)
            setError('')
          }}
        >
          Clear
        </button>
      </form>
      {error && (
        <pre role="alert" className="whitespace-pre-wrap">
          {error}
        </pre>
      )}
    </section>
  )
}
