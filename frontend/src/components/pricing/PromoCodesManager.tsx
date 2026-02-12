import { useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import api from '@/api/axios'
import type { PromoCode, CreatePromoRequest, PromoType } from '@/api/types'

interface PromoWithStats extends PromoCode {
  stats?: { uses: number; discount_total: number }
}

const fetchMyPromos = (): Promise<{ data: PromoWithStats[] }> =>
  api.get('/promo').then(r => r.data)

const createPromo = (req: CreatePromoRequest): Promise<{ promo: PromoCode }> =>
  api.post('/promo', req).then(r => r.data)

const deletePromo = (id: string): Promise<void> =>
  api.delete(`/promo/${id}`).then(() => undefined)

export function PromoCodesManager() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [showForm, setShowForm] = useState(false)

  // Форма
  const [code, setCode] = useState('')
  const [type, setType] = useState<PromoType>('percent')
  const [value, setValue] = useState('')
  const [minNights, setMinNights] = useState('')
  const [maxUses, setMaxUses] = useState('')
  const [validFrom, setValidFrom] = useState('')
  const [validUntil, setValidUntil] = useState('')
  const [formError, setFormError] = useState('')

  const typeOptions = useMemo(() => [
    { value: 'percent', label: t('promo.type_percent') },
    { value: 'fixed', label: t('promo.type_fixed') },
  ], [t])

  const { data, isLoading } = useQuery({
    queryKey: ['my-promos'],
    queryFn: fetchMyPromos,
  })

  const createMutation = useMutation({
    mutationFn: createPromo,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-promos'] })
      setShowForm(false)
      resetForm()
    },
    onError: (err: Error & { response?: { data?: { error?: string } } }) => {
      setFormError(err.response?.data?.error ?? t('common.error'))
    },
  })

  const deleteMutation = useMutation({
    mutationFn: deletePromo,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-promos'] }),
  })

  const resetForm = () => {
    setCode('')
    setType('percent')
    setValue('')
    setMinNights('')
    setMaxUses('')
    setValidFrom('')
    setValidUntil('')
    setFormError('')
  }

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault()
    if (!code.trim() || !value) {
      setFormError(t('common.required_fields'))
      return
    }
    const req: CreatePromoRequest = {
      code: code.trim().toUpperCase(),
      type,
      value: parseFloat(value),
      min_nights: minNights ? parseInt(minNights) : 1,
      max_uses: maxUses ? parseInt(maxUses) : undefined,
      valid_from: validFrom || undefined,
      valid_until: validUntil || undefined,
    }
    createMutation.mutate(req)
  }

  const promos = data?.data ?? []

  const isExpired = (p: PromoCode) => new Date(p.valid_until) < new Date()

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h3 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>{t('promo.title')}</h3>
        <button
          onClick={() => setShowForm(!showForm)}
          style={{
            padding: '8px 16px', borderRadius: 8,
            background: '#2563eb', color: '#fff',
            border: 'none', fontSize: 14, fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          + {t('promo.create')}
        </button>
      </div>

      {/* Форма создания */}
      <AnimatePresence>
        {showForm && (
          <motion.form
            onSubmit={handleCreate}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            style={{
              border: '1px solid #e5e7eb', borderRadius: 12,
              padding: 20, marginBottom: 20, overflow: 'hidden',
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 14 }}>
              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>
                  {t('promo.code')}
                </label>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="SUMMER20"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid #d1d5db', fontSize: 14, boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>
                  {t('promo.type')}
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as PromoType)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid #d1d5db', fontSize: 14 }}
                >
                  {typeOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>
                  {t('promo.value')} {type === 'percent' ? '%' : '$'}
                </label>
                <input
                  type="number"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  min={0}
                  step="0.01"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid #d1d5db', fontSize: 14, boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>
                  {t('promo.min_nights')}
                </label>
                <input
                  type="number"
                  value={minNights}
                  onChange={(e) => setMinNights(e.target.value)}
                  min={1}
                  placeholder="1"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid #d1d5db', fontSize: 14, boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>
                  {t('promo.max_uses')}
                </label>
                <input
                  type="number"
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                  min={1}
                  placeholder={t('promo.unlimited')}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid #d1d5db', fontSize: 14, boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>
                  {t('promo.valid_from')}
                </label>
                <input
                  type="date"
                  value={validFrom}
                  onChange={(e) => setValidFrom(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid #d1d5db', fontSize: 14, boxSizing: 'border-box' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 13, fontWeight: 500, marginBottom: 4 }}>
                  {t('promo.valid_until')}
                </label>
                <input
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: 6, border: '1px solid #d1d5db', fontSize: 14, boxSizing: 'border-box' }}
                />
              </div>
            </div>

            {formError && <p style={{ color: '#ef4444', fontSize: 13, marginTop: 10 }}>{formError}</p>}

            <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
              <button type="submit" disabled={createMutation.isPending} style={{
                padding: '8px 20px', borderRadius: 8,
                background: '#2563eb', color: '#fff', border: 'none',
                fontSize: 14, fontWeight: 600, cursor: 'pointer',
              }}>
                {t('wishlist.save')}
              </button>
              <button type="button" onClick={() => { setShowForm(false); resetForm() }} style={{
                padding: '8px 20px', borderRadius: 8,
                border: '1px solid #d1d5db', background: '#fff',
                fontSize: 14, cursor: 'pointer',
              }}>
                {t('common.cancel')}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Список промокодов */}
      {isLoading ? (
        <p style={{ color: '#6b7280' }}>...</p>
      ) : promos.length === 0 ? (
        <p style={{ color: '#6b7280', textAlign: 'center', padding: 32 }}>{t('promo.empty')}</p>
      ) : (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ background: '#f9fafb' }}>
                {[t('promo.code'), t('promo.type'), t('promo.value'), t('promo.min_nights'), t('promo.max_uses'), t('promo.uses'), t('promo.revenue'), t('promo.valid_until'), ''].map(h => (
                  <th key={h} style={{ padding: '10px 12px', textAlign: 'left', fontWeight: 600, color: '#374151', borderBottom: '1px solid #e5e7eb' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {promos.map(p => (
                <tr key={p.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                  <td style={{ padding: '10px 12px', fontWeight: 600, fontFamily: 'monospace' }}>
                    {p.code}
                    {isExpired(p) && (
                      <span style={{ marginLeft: 6, fontSize: 11, color: '#ef4444', background: '#fee2e2', padding: '1px 6px', borderRadius: 4 }}>
                        {t('promo.expired')}
                      </span>
                    )}
                  </td>
                  <td style={{ padding: '10px 12px', color: '#6b7280' }}>
                    {p.type === 'percent' ? t('promo.type_percent') : t('promo.type_fixed')}
                  </td>
                  <td style={{ padding: '10px 12px' }}>
                    {p.type === 'percent' ? `${p.value}%` : `$${p.value}`}
                  </td>
                  <td style={{ padding: '10px 12px', color: '#6b7280' }}>{p.min_nights}</td>
                  <td style={{ padding: '10px 12px', color: '#6b7280' }}>
                    {p.max_uses ?? t('promo.unlimited')}
                  </td>
                  <td style={{ padding: '10px 12px' }}>{p.stats?.uses ?? p.uses_count}</td>
                  <td style={{ padding: '10px 12px' }}>
                    ${(p.stats?.discount_total ?? 0).toFixed(2)}
                  </td>
                  <td style={{ padding: '10px 12px', color: '#6b7280', fontSize: 13 }}>
                    {new Date(p.valid_until).toLocaleDateString()}
                  </td>
                  <td style={{ padding: '10px 12px' }}>
                    <button
                      onClick={() => {
                        if (confirm(t('promo.delete_confirm'))) {
                          deleteMutation.mutate(p.id)
                        }
                      }}
                      style={{
                        padding: '4px 10px', borderRadius: 6,
                        border: '1px solid #fecaca', background: '#fff',
                        color: '#ef4444', fontSize: 12, cursor: 'pointer',
                      }}
                    >
                      {t('archive.archive_btn')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
