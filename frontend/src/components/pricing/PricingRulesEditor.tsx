import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2, ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { getPricingRules, createPricingRule, deletePricingRule } from '../../api/pricing'
import type { PricingRule, PricingRuleType, CreatePricingRuleRequest } from '../../api/types'

interface PricingRulesEditorProps {
  propertyId: string
}

const DEFAULT_CONDITIONS: Record<PricingRuleType, Record<string, unknown>> = {
  weekend: {},
  season: { start_date: '', end_date: '' },
  lastminute: { days_before: 7 },
  earlybird: { days_before: 30 },
  occupancy: { min_occupancy_pct: 80 },
}

export function PricingRulesEditor({ propertyId }: PricingRulesEditorProps) {
  const { t } = useTranslation('common')
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)

  const RULE_LABELS = useMemo((): Record<PricingRuleType, string> => ({
    weekend: t('pricing.rule_weekend'),
    season: t('pricing.rule_season'),
    lastminute: t('pricing.rule_lastminute'),
    earlybird: t('pricing.rule_earlybird'),
    occupancy: t('pricing.rule_occupancy'),
  }), [t])
  const [formType, setFormType] = useState<PricingRuleType>('weekend')
  const [formModifier, setFormModifier] = useState(10)
  const [formConditions, setFormConditions] = useState<Record<string, unknown>>({})

  const { data: rules = [], isLoading } = useQuery({
    queryKey: ['pricing-rules', propertyId],
    queryFn: () => getPricingRules(propertyId),
  })

  const createMutation = useMutation({
    mutationFn: (input: CreatePricingRuleRequest) => createPricingRule(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pricing-rules', propertyId] })
      setShowForm(false)
      resetForm()
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deletePricingRule(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pricing-rules', propertyId] })
    },
  })

  const resetForm = () => {
    setFormType('weekend')
    setFormModifier(10)
    setFormConditions({})
  }

  const handleTypeChange = (type: PricingRuleType) => {
    setFormType(type)
    setFormConditions(DEFAULT_CONDITIONS[type])
  }

  const handleSubmit = () => {
    const conditions = { ...DEFAULT_CONDITIONS[formType], ...formConditions }
    createMutation.mutate({
      property_id: propertyId,
      type: formType,
      modifier_pct: formModifier,
      conditions,
    })
  }

  const formatModifier = (pct: number) =>
    pct >= 0 ? `+${pct}%` : `${pct}%`

  const renderConditions = (rule: PricingRule) => {
    try {
      const cond = typeof rule.conditions === 'object'
        ? rule.conditions
        : JSON.parse(rule.conditions as unknown as string)
      if (!cond || Object.keys(cond).length === 0) return null
      if (rule.type === 'season') {
        return <span className="rule-conditions">{cond.start_date as string} — {cond.end_date as string}</span>
      }
      if (rule.type === 'lastminute' || rule.type === 'earlybird') {
        return <span className="rule-conditions">{cond.days_before as number} {t('pricing.days')}</span>
      }
    } catch {
      return null
    }
    return null
  }

  return (
    <div className="pricing-rules-editor">
      <div className="pricing-rules-editor__header">
        <h3>{t('pricing.title')}</h3>
        <button
          type="button"
          className="btn btn--sm btn--primary"
          onClick={() => setShowForm(!showForm)}
        >
          <Plus size={14} /> {t('pricing.add_rule')}
        </button>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.div
            className="pricing-rules-editor__form"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
          >
            <div className="pricing-form__row">
              <label>
                {t('pricing.type_label')}
                <div className="select-wrapper">
                  <select
                    value={formType}
                    onChange={(e) => handleTypeChange(e.target.value as PricingRuleType)}
                    className="input"
                  >
                    {(Object.keys(RULE_LABELS) as PricingRuleType[]).map((type) => (
                      <option key={type} value={type}>{RULE_LABELS[type]}</option>
                    ))}
                  </select>
                  <ChevronDown size={14} className="select-icon" />
                </div>
              </label>

              <label>
                {t('pricing.modifier_label')}
                <input
                  type="number"
                  min={-90}
                  max={500}
                  step={1}
                  value={formModifier}
                  onChange={(e) => setFormModifier(Number(e.target.value))}
                  className="input"
                  placeholder="20 / -15"
                />
              </label>
            </div>

            {formType === 'season' && (
              <div className="pricing-form__row">
                <label>
                  {t('pricing.season_start')}
                  <input
                    type="date"
                    value={(formConditions.start_date as string) || ''}
                    onChange={(e) => setFormConditions({ ...formConditions, start_date: e.target.value })}
                    className="input"
                  />
                </label>
                <label>
                  {t('pricing.season_end')}
                  <input
                    type="date"
                    value={(formConditions.end_date as string) || ''}
                    onChange={(e) => setFormConditions({ ...formConditions, end_date: e.target.value })}
                    className="input"
                  />
                </label>
              </div>
            )}

            {(formType === 'lastminute' || formType === 'earlybird') && (
              <label>
                {t('pricing.days_before')}
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={(formConditions.days_before as number) || (formType === 'lastminute' ? 7 : 30)}
                  onChange={(e) => setFormConditions({ ...formConditions, days_before: Number(e.target.value) })}
                  className="input"
                />
              </label>
            )}

            <div className="pricing-form__preview">
              {t('pricing.preview')}{' '}
              <strong>{100 * (1 + formModifier / 100)} USD</strong>
            </div>

            <div className="pricing-form__btns">
              <button
                type="button"
                className="btn btn--primary"
                onClick={handleSubmit}
                disabled={createMutation.isPending}
              >
                {createMutation.isPending ? t('pricing.creating') : t('pricing.create')}
              </button>
              <button
                type="button"
                className="btn btn--outline"
                onClick={() => { setShowForm(false); resetForm() }}
              >
                {t('actions.cancel')}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {isLoading ? (
        <p>{t('pricing.loading')}</p>
      ) : rules.length === 0 ? (
        <p className="pricing-rules-editor__empty">{t('pricing.empty')}</p>
      ) : (
        <div className="pricing-rules-editor__list">
          {rules.map((rule) => (
            <motion.div
              key={rule.id}
              className="pricing-rule-item"
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 8 }}
            >
              <div className="pricing-rule-item__info">
                <span className="pricing-rule-item__type">{RULE_LABELS[rule.type]}</span>
                {renderConditions(rule)}
              </div>
              <div className="pricing-rule-item__modifier">
                <span className={rule.modifier_pct >= 0 ? 'modifier--positive' : 'modifier--negative'}>
                  {formatModifier(rule.modifier_pct)}
                </span>
              </div>
              <button
                type="button"
                className="btn btn--sm btn--ghost"
                onClick={() => deleteMutation.mutate(rule.id)}
                disabled={deleteMutation.isPending}
                aria-label={t('pricing.delete_rule')}
              >
                <Trash2 size={14} />
              </button>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}
