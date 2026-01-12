import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import api from '../../api/axios'
import type { PriceCalculation } from '../../api/types'

interface PriceHeatmapProps {
  propertyId: string
  basePrice: number
}

interface DayPrice {
  date: string
  price: number
  modifier: number
}

function interpolateColor(ratio: number): string {
  // 0 = зелёный (#22c55e), 0.5 = жёлтый (#eab308), 1 = красный (#ef4444)
  const r = ratio < 0.5
    ? Math.round(34 + (234 - 34) * ratio * 2)
    : Math.round(234 + (239 - 234) * (ratio - 0.5) * 2)
  const g = ratio < 0.5
    ? Math.round(197 + (179 - 197) * ratio * 2)
    : Math.round(179 + (68 - 179) * (ratio - 0.5) * 2)
  const b = ratio < 0.5
    ? Math.round(94 + (8 - 94) * ratio * 2)
    : Math.round(8 + (68 - 8) * (ratio - 0.5) * 2)
  return `rgb(${r},${g},${b})`
}

export function PriceHeatmap({ propertyId, basePrice }: PriceHeatmapProps) {
  // Генерируем следующие 90 дней
  const days = useMemo(() => {
    const result: string[] = []
    const start = new Date()
    for (let i = 0; i < 90; i++) {
      const d = new Date(start)
      d.setDate(d.getDate() + i)
      result.push(d.toISOString().slice(0, 10))
    }
    return result
  }, [])

  // Запрашиваем цену для каждого месяца (один запрос на месяц)
  const { data: prices } = useQuery({
    queryKey: ['price-heatmap', propertyId],
    queryFn: async (): Promise<DayPrice[]> => {
      // Делаем 3 запроса (по месяцу)
      const results: DayPrice[] = []
      const months = [0, 1, 2]

      await Promise.all(
        months.map(async (mOffset) => {
          const start = new Date()
          start.setDate(1)
          start.setMonth(start.getMonth() + mOffset)
          const end = new Date(start)
          end.setMonth(end.getMonth() + 1)

          try {
            const { data } = await api.get<PriceCalculation>(`/properties/${propertyId}/price`, {
              params: {
                check_in: start.toISOString().slice(0, 10),
                check_out: end.toISOString().slice(0, 10),
              },
            })
            data.breakdown.forEach((b) => {
              results.push({
                date: b.date,
                price: b.final_price,
                modifier: b.modifier_pct,
              })
            })
          } catch {
            // Если ошибка — используем базовую цену (ничего не добавляем)
          }
        })
      )

      return results
    },
    staleTime: 5 * 60 * 1000,
  })

  const priceMap = useMemo(() => {
    const map: Record<string, number> = {}
    prices?.forEach((p) => { map[p.date] = p.price })
    return map
  }, [prices])

  const maxPrice = useMemo(() => {
    if (!prices || prices.length === 0) return basePrice * 1.5
    return Math.max(...prices.map((p) => p.price))
  }, [prices, basePrice])

  const minPrice = useMemo(() => {
    if (!prices || prices.length === 0) return basePrice * 0.5
    return Math.min(...prices.map((p) => p.price))
  }, [prices, basePrice])

  // Группируем по неделям для отображения
  const weeks = useMemo(() => {
    const result: string[][] = []
    let week: string[] = []

    days.forEach((day, i) => {
      const dow = new Date(day).getDay()
      if (i === 0 && dow !== 1) {
        // Заполняем пустыми ячейками до понедельника
        for (let j = 1; j < dow; j++) week.push('')
      }
      week.push(day)
      if (week.length === 7) {
        result.push(week)
        week = []
      }
    })
    if (week.length > 0) {
      while (week.length < 7) week.push('')
      result.push(week)
    }
    return result
  }, [days])

  return (
    <div className="price-heatmap">
      <h4 className="price-heatmap__title">Цены на 3 месяца вперёд</h4>
      <div className="price-heatmap__legend">
        <span style={{ color: '#22c55e' }}>Низкая</span>
        <div className="price-heatmap__legend-bar" />
        <span style={{ color: '#ef4444' }}>Высокая</span>
      </div>
      <div className="price-heatmap__days-header">
        {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((d) => (
          <span key={d} className="price-heatmap__day-label">{d}</span>
        ))}
      </div>
      <div className="price-heatmap__grid">
        {weeks.map((week, wi) => (
          <div key={wi} className="price-heatmap__week">
            {week.map((day, di) => {
              if (!day) return <div key={di} className="price-heatmap__cell price-heatmap__cell--empty" />
              const price = priceMap[day] ?? basePrice
              const range = maxPrice - minPrice
              const ratio = range > 0 ? (price - minPrice) / range : 0
              const color = interpolateColor(ratio)
              return (
                <div
                  key={di}
                  className="price-heatmap__cell"
                  style={{ backgroundColor: color }}
                  title={`${day}: ${Math.round(price)} USD`}
                >
                  <span className="price-heatmap__cell-price">{Math.round(price)}</span>
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
