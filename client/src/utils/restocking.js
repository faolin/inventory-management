// Pure helpers for building restocking recommendations.

const toCents = (amount) => Math.round(amount * 100)
const fromCents = (cents) => cents / 100

const growth = (f) => {
  if (!f.current_demand) return f.forecasted_demand > 0 ? Infinity : 0
  return (f.forecasted_demand - f.current_demand) / f.current_demand
}

const trendRank = (trend) => (trend === 'increasing' ? 0 : 1)

const isCandidate = (f) => f.trend === 'increasing' || f.trend === 'stable'

export function maxBudget(forecasts = []) {
  const cents = forecasts
    .filter(isCandidate)
    .reduce((sum, f) => sum + f.forecasted_demand * toCents(f.unit_cost), 0)
  return fromCents(cents)
}

export function buildRecommendations(forecasts = [], budget = 0, excludedSkus = []) {
  const excluded = new Set(excludedSkus)
  const notRecommended = forecasts.filter(f => f.trend === 'decreasing')

  const candidates = forecasts
    .filter(f => isCandidate(f) && !excluded.has(f.item_sku))
    .sort((a, b) => {
      const byTrend = trendRank(a.trend) - trendRank(b.trend)
      if (byTrend !== 0) return byTrend
      const ga = growth(a)
      const gb = growth(b)
      if (ga === gb) return 0
      return gb > ga ? 1 : -1
    })

  const lines = []
  const notFunded = []
  let remainingCents = toCents(budget)
  let stopped = false

  for (const f of candidates) {
    if (stopped) {
      notFunded.push(f)
      continue
    }
    const unitCents = toCents(f.unit_cost)
    const fullCents = f.forecasted_demand * unitCents
    const make = (quantity, partial) => ({
      sku: f.item_sku,
      name: f.item_name,
      trend: f.trend,
      quantity,
      recommendedQuantity: f.forecasted_demand,
      unitCost: f.unit_cost,
      lineTotal: fromCents(quantity * unitCents),
      leadTimeDays: f.lead_time_days,
      partial
    })

    if (fullCents <= remainingCents) {
      lines.push(make(f.forecasted_demand, false))
      remainingCents -= fullCents
    } else {
      const qty = unitCents > 0 ? Math.floor(remainingCents / unitCents) : 0
      if (qty > 0) {
        lines.push(make(qty, true))
        remainingCents -= qty * unitCents
      } else {
        notFunded.push(f)
      }
      stopped = true
    }
  }

  const totalCents = lines.reduce((s, l) => s + toCents(l.lineTotal), 0)
  return {
    lines,
    notFunded,
    notRecommended,
    totalCost: fromCents(totalCents),
    remaining: fromCents(remainingCents),
    maxLeadTime: lines.reduce((m, l) => Math.max(m, l.leadTimeDays), 0)
  }
}
