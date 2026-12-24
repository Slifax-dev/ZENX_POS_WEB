import { useEffect, useRef, useState } from 'react'
import { Tag, Shapes, X, Check } from 'lucide-react'
import { toast } from 'sonner'
import api from '../api/apiServices'
import { postMethod } from '../api/axiosInstance'
import { result } from '../dashboard/operations'

export default function AddNewCategoryModal({ editData, onClose, onSuccess }) {
  const dialog = useRef(null)
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    dialog.current.showModal()
  }, [])

  async function save(e) {
    e.preventDefault()
    if (loading) return
    const { categoryCode, categoryName, status } = Object.fromEntries(
      new FormData(e.currentTarget)
    )
    const invalid = {}
    if (!categoryCode.trim())
      invalid.categoryCode = 'Please enter category code'
    else if (!/^(?=.*[A-Za-z])[A-Za-z0-9]+$/.test(categoryCode.trim()))
      invalid.categoryCode =
        'Category code must contain at least one letter and only letters/numbers are allowed'
    if (!categoryName.trim())
      invalid.categoryName = 'Please enter category name'
    else if (!/^(?=.*[A-Za-z])[A-Za-z0-9\s]+$/.test(categoryName.trim()))
      invalid.categoryName =
        'Category name must contain at least one letter and only letters, numbers, and spaces are allowed'
    setErrors(invalid)
    if (Object.keys(invalid).length) return
    setLoading(true)
    try {
      const payload = {
        categoryCode,
        categoryName,
        status: Number(status),
        printerPath: editData?.printerPath ?? '',
      }
      if (editData) payload.id = editData.id
      await result(
        postMethod(
          editData ? api.zenxposUpdateCategory : api.zenxposAddCategory,
          payload
        )
      )
      toast.success(
        editData
          ? 'Category updated successfully'
          : 'Category added successfully'
      )
      onSuccess()
    } catch (error) {
      const data = error.response?.data
      setErrors({
        server: data?.errors
          ? Object.values(data.errors).flat().join(' ')
          : data?.message || error.message,
      })
      setLoading(false)
    }
  }

  function field(key, title, icon, pattern) {
    return (
      <label className="flex w-full flex-col gap-1!">
        <span className="text-sm font-medium">
          {title} <span className="text-[var(--red)]">*</span>
        </span>
        <span className="relative flex items-center">
          <span className="absolute left-0 grid h-full w-11 place-items-center rounded-l-[10px] bg-[image:var(--action)] text-white">
            {icon}
          </span>
          <input
            className="h-10 w-full"
            style={{ paddingLeft: 52 }}
            aria-required="true"
            name={key}
            defaultValue={editData?.[key]}
            placeholder={'Enter ' + title.toLowerCase()}
            onChange={(e) => {
              e.target.value = e.target.value.replace(pattern, '')
              setErrors({ ...errors, [key]: null, server: null })
            }}
          />
        </span>
        {errors[key] && (
          <span role="alert" className="text-xs text-[var(--red)]">
            {errors[key]}
          </span>
        )}
      </label>
    )
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="category-title"
      onCancel={(e) => (loading ? e.preventDefault() : onClose())}
      className="m-auto w-[min(460px,94vw)] rounded-2xl bg-[var(--dropdown-bg)] p-4 text-[var(--text-color)] shadow-xl backdrop:bg-black/50"
    >
      {/* Header */}
      <div className="mb-3 flex items-center justify-between gap-3 border-b border-[var(--border-color)] pb-2">
        <h3 id="category-title" className="text-lg font-semibold">
          {editData ? 'Edit Category' : 'Create Category'}
        </h3>
        <button
          type="button"
          disabled={loading}
          onClick={onClose}
          aria-label="Close"
          className="grid h-8 w-8 place-items-center rounded-lg"
        >
          <X size={18} />
        </button>
      </div>

      {/* Form */}
      <form onSubmit={save} className="flex flex-col flex-nowrap! items-stretch! gap-2.5!">
        {field(
          'categoryCode',
          'Category Code',
          <Tag size={17} />,
          /[^A-Za-z0-9]/g
        )}
        {field(
          'categoryName',
          'Category Name',
          <Shapes size={17} />,
          /[^A-Za-z0-9\s]/g
        )}

        {/* Status radios */}
        <div
          className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 text-sm"
          role="radiogroup"
          aria-label="Change Status"
        >
          <span className="font-medium">Status:</span>
          <div className="flex items-center gap-3">
            {['Active', 'Inactive'].map((label, i) => (
              <label
                key={label}
                className="inline-flex! min-h-8 cursor-pointer items-center gap-1.5! whitespace-nowrap"
              >
                <input
                  type="radio"
                  className="size-4 min-h-0! shrink-0 cursor-pointer p-0! accent-[var(--blue)]"
                  name="status"
                  value={1 - i}
                  defaultChecked={Number(editData?.status ?? 1) === 1 - i}
                  onChange={() => setErrors({ ...errors, server: null })}
                />
                {label}
              </label>
            ))}
          </div>
        </div>

        {/* Server error */}
        {errors.server && (
          <p role="alert" className="text-sm text-[var(--red)]">
            {errors.server}
          </p>
        )}

        {/* Actions */}
        <div className="flex w-full flex-wrap justify-end gap-2 border-t border-[var(--border-color)] pt-3">
          <button
            className="flex h-10 items-center gap-2 px-4"
            type="button"
            disabled={loading}
            onClick={onClose}
          >
            <X size={16} />
            Cancel
          </button>
          <button
            className="primary inline-flex w-auto shrink-0 justify-center whitespace-nowrap h-10 items-center gap-2 px-4"
            disabled={loading}
          >
            <Check size={16} />
            {loading ? 'Saving…' : editData ? 'Update Changes' : 'Save'}
          </button>
        </div>
      </form>
    </dialog>
  )
}