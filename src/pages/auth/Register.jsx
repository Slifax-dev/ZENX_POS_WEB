import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import api from '../../api/apiServices'
import { getMethod, postMethod } from '../../api/axiosInstance'
import { AuthCard, Heading, Terms, Feedback, Dialog } from './AuthControls'

const empty = {
  businessName: '',
  contactPersonName: '',
  mobile: '',
  email: '',
  businessTypeId: null,
  city: '',
  address: '',
  notes: '',
};

const validate = (values) => {
  const errors = {};
  if (values.businessName.trim().length < 2) errors.businessName = 'Enter your business name.';
  if (values.contactPersonName.trim().length < 2) errors.contactPersonName = 'Enter the contact person name.';
  if (!/^[6-9]\d{9}$/.test(values.mobile.trim())) errors.mobile = 'Enter a valid 10-digit mobile number.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) errors.email = 'Enter a valid email address.';
  return errors;
};

const fields = {
  businessName: 'Business name', contactPersonName: 'Contact person',
  mobile: 'Mobile number', email: 'Email', businessTypeId: 'Business type',
  city: 'City', address: 'Address', notes: 'Anything else?',
}

export default function Register({ close }) {
  const [types, setTypes] = useState([])
  const [values, setValues] = useState(empty)
  const [errors, setErrors] = useState({})
  const [review, setReview] = useState(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  useEffect(() => {
    getMethod(api.zenxposRegistrationBusinessTypes)
      .then(res => setTypes(res.data || []))
      .catch(() => toast.warning('Could not load business types.', { id: 'types' }))
  }, [])

  function check(e) {
    e.preventDefault()
    const found = validate(values)
    setErrors(found)
    if (Object.keys(found).length) return toast.error('Please fill the highlighted fields.')
    if (!new FormData(e.currentTarget).has('terms')) return toast.error('Please accept Terms & Conditions')
    setReview(true)
  }

  async function submit() {
    setBusy(true)
    try {
      const result = await postMethod(api.zenxposRegisterBusiness, { ...values, email: values.email.trim() })
      if (result?.success === false) return toast.error(String(result.errors || result.message || 'Registration failed'))
      setReview(false)
      setDone(true)
    } catch (err) {
      toast.error(String(err.response?.data?.errors || 'Could not submit. Please try again.'))
    } finally { setBusy(false) }
  }

  return <AuthCard>
    <Heading>Register your business</Heading>
    <form onSubmit={check}>
      <div className="grid gap-3 text-sm sm:grid-cols-2">
        {Object.entries(fields).map(([key, label], index) => {
          const Input = key === 'businessTypeId' ? 'select' : ['address','notes'].includes(key) ? 'textarea' : 'input'
          return <label key={key}>{label}{index < 4 ? ' *' : ' (optional)'}
            <Input className="field" value={values[key] ?? ''} inputMode={key === 'mobile' ? 'numeric' : undefined}
              onChange={e => {
                let value = e.target.value
                if (key === 'mobile') value = value.replace(/\D/g, '').slice(0,10)
                if (key === 'businessTypeId') value = types.find(t => String(t.id) === value)?.id ?? null
                setValues({ ...values, [key]: value })
                setErrors({ ...errors, [key]: '' })
              }}>
              {Input === 'select' ? <><option value="">Select business type</option>
                {types.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</> : undefined}
            </Input>
            <Feedback error={errors[key]} />
          </label>
        })}
      </div>
      <Terms />
      <button className="primary">Submit Registration</button>
      <p className="mt-4 text-center text-sm">Already have an account? <button className="underline" type="button" onClick={close}>Sign in</button></p>
    </form>
    {review && <Dialog title="Review your details" busy={busy} close={() => setReview(false)}>
      <dl>{Object.entries(fields).map(([key,label]) => <div key={key} className="border-b border-line py-1">
        <dt className="text-xs">{label}</dt>
        <dd>{(key === 'businessTypeId' ? types.find(t => t.id === values[key])?.name : values[key]) || 'Not provided'}</dd>
      </div>)}</dl>
      <button disabled={busy} className="primary" onClick={submit}>Submit</button>
      <button disabled={busy} onClick={() => setReview(false)}>Cancel</button>
    </Dialog>}
    {done && <Dialog title="Registration received" close={close}>
      <p>Thanks {values.contactPersonName}. We've received your request for {values.businessName}. Our team will call you on {values.mobile} within 1 business day.</p>
      <button className="primary" onClick={close}>Back to login</button>
    </Dialog>}
  </AuthCard>
}
