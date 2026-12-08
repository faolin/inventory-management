<template>
  <div class="restocking">
    <div class="page-header">
      <h2>{{ t('restocking.title') }}</h2>
      <p>{{ t('restocking.description') }}</p>
    </div>

    <div v-if="loading" class="loading">{{ t('common.loading') }}</div>
    <div v-else-if="error" class="error">{{ error }}</div>
    <div v-else>
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">{{ t('restocking.budget') }}</h3>
          <span class="budget-value">{{ money(budget) }}</span>
        </div>
        <div class="budget-body">
          <input
            v-model.number="budget"
            type="range"
            class="budget-slider"
            min="0"
            :max="sliderMax"
            step="500"
            :aria-label="t('restocking.budget')"
          />
          <div class="budget-scale">
            <span>{{ money(0) }}</span>
            <span>{{ t('restocking.budgetMax', { amount: money(sliderMax) }) }}</span>
          </div>
          <p class="budget-help">{{ t('restocking.budgetHelp') }}</p>
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card info">
          <div class="stat-label">{{ t('restocking.itemsSelected') }}</div>
          <div class="stat-value">{{ result.lines.length }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">{{ t('restocking.totalCost') }}</div>
          <div class="stat-value">{{ money(result.totalCost) }}</div>
        </div>
        <div class="stat-card success">
          <div class="stat-label">{{ t('restocking.budgetRemaining') }}</div>
          <div class="stat-value">{{ money(result.remaining) }}</div>
        </div>
        <div class="stat-card warning">
          <div class="stat-label">{{ t('restocking.longestLeadTime') }}</div>
          <div class="stat-value">{{ t('restocking.days', { count: result.maxLeadTime }) }}</div>
        </div>
      </div>

      <div v-if="successOrder" class="success-banner" role="status">
        <strong>{{ t('restocking.orderSuccess', { orderNumber: successOrder.order_number }) }}</strong>
        <span>
          {{ t('restocking.orderSuccessDetail', {
            leadTime: t('restocking.days', { count: successOrder.lead_time_days }),
            date: formatDate(successOrder.expected_delivery)
          }) }}
        </span>
      </div>
      <div v-if="submitError" class="error submit-error" role="alert">{{ submitError }}</div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">{{ t('restocking.recommendations') }}</h3>
          <button
            type="button"
            class="place-order-btn"
            :disabled="result.lines.length === 0 || submitting || successOrder !== null"
            @click="placeOrder"
          >
            {{ submitting ? t('restocking.placingOrder') : t('restocking.placeOrder') }}
          </button>
        </div>
        <div v-if="rows.length === 0" class="empty">{{ t('restocking.noRecommendations') }}</div>
        <div v-else class="table-container">
          <table>
            <thead>
              <tr>
                <th class="col-check">{{ t('restocking.table.include') }}</th>
                <th>{{ t('restocking.table.sku') }}</th>
                <th>{{ t('restocking.table.item') }}</th>
                <th>{{ t('restocking.table.trend') }}</th>
                <th class="num">{{ t('restocking.table.quantity') }}</th>
                <th class="num">{{ t('restocking.table.unitCost') }}</th>
                <th class="num">{{ t('restocking.table.lineTotal') }}</th>
                <th class="num">{{ t('restocking.table.leadTime') }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in rows" :key="row.sku" :class="{ muted: row.reason }">
                <td class="col-check">
                  <input
                    v-if="row.toggleable"
                    type="checkbox"
                    :checked="row.included"
                    :aria-label="row.sku"
                    @change="toggleSku(row.sku)"
                  />
                </td>
                <td><strong>{{ row.sku }}</strong></td>
                <td>
                  {{ translateProductName(row.name) }}
                  <div v-if="row.reason" class="reason">{{ row.reason }}</div>
                </td>
                <td>
                  <span :class="['badge', row.trend]">{{ t(`trends.${row.trend}`) }}</span>
                </td>
                <td class="num">
                  <template v-if="row.quantity !== null">
                    {{ row.quantity }}
                    <span v-if="row.partial" class="partial">
                      ({{ t('restocking.partial') }}, {{ t('restocking.recommendedQty', { count: row.recommendedQuantity }) }})
                    </span>
                  </template>
                  <template v-else>{{ row.recommendedQuantity }}</template>
                </td>
                <td class="num">{{ unitMoney(row.unitCost) }}</td>
                <td class="num">
                  <template v-if="row.lineTotal !== null">{{ money(row.lineTotal) }}</template>
                  <template v-else>-</template>
                </td>
                <td class="num">{{ t('restocking.days', { count: row.leadTimeDays }) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, computed, onMounted, watch } from 'vue'
import { api } from '../api'
import { useI18n } from '../composables/useI18n'
import { formatCurrency, formatCurrencyWithDecimals } from '../utils/currency'
import { buildRecommendations, maxBudget } from '../utils/restocking'

const roundToStep = (value, step, fn = Math.round) => fn(value / step) * step

export default {
  name: 'Restocking',
  setup() {
    const { t, currentLocale, currentCurrency, translateProductName } = useI18n()

    const loading = ref(true)
    const error = ref(null)
    const forecasts = ref([])
    const budget = ref(0) // always USD
    const excludedSkus = ref([])
    const submitting = ref(false)
    const submitError = ref(null)
    const successOrder = ref(null)

    const money = (amount) => formatCurrency(amount, currentCurrency.value)
    const unitMoney = (amount) => formatCurrencyWithDecimals(amount, currentCurrency.value, 2)

    const sliderMax = computed(() => roundToStep(maxBudget(forecasts.value), 500, Math.ceil))

    const result = computed(() =>
      buildRecommendations(forecasts.value, budget.value, excludedSkus.value)
    )

    const rowFromForecast = (f, extra) => ({
      sku: f.item_sku,
      name: f.item_name,
      trend: f.trend,
      quantity: null,
      recommendedQuantity: f.forecasted_demand,
      unitCost: f.unit_cost,
      lineTotal: null,
      leadTimeDays: f.lead_time_days,
      partial: false,
      toggleable: false,
      included: false,
      reason: '',
      ...extra
    })

    const rows = computed(() => {
      const r = result.value
      const funded = r.lines.map(l => ({
        ...l,
        toggleable: true,
        included: true,
        reason: ''
      }))
      const excluded = forecasts.value
        .filter(f => excludedSkus.value.includes(f.item_sku))
        .map(f => rowFromForecast(f, { toggleable: true, reason: t('restocking.reasonExcluded') }))
      const notFunded = r.notFunded.map(f =>
        rowFromForecast(f, { reason: t('restocking.reasonNotFunded') })
      )
      const notRecommended = r.notRecommended.map(f =>
        rowFromForecast(f, { reason: t('restocking.reasonDecreasing') })
      )
      return [...funded, ...excluded, ...notFunded, ...notRecommended]
    })

    // A new budget means a new, unsubmitted selection
    watch(budget, () => { successOrder.value = null })

    const toggleSku = (sku) => {
      successOrder.value = null
      if (excludedSkus.value.includes(sku)) {
        excludedSkus.value = excludedSkus.value.filter(s => s !== sku)
      } else {
        excludedSkus.value = [...excludedSkus.value, sku]
      }
    }

    const formatDate = (value) => {
      const date = new Date(value)
      if (isNaN(date.getTime())) return '-'
      const locale = currentLocale.value === 'ja' ? 'ja-JP' : 'en-US'
      return date.toLocaleDateString(locale, { year: 'numeric', month: 'short', day: 'numeric' })
    }

    const loadData = async () => {
      try {
        loading.value = true
        error.value = null
        forecasts.value = await api.getDemandForecasts()
        budget.value = roundToStep(sliderMax.value / 2, 500)
      } catch (err) {
        error.value = t('restocking.loadFailed') + ': ' + err.message
        console.error('Load error:', err)
      } finally {
        loading.value = false
      }
    }

    const placeOrder = async () => {
      if (submitting.value || result.value.lines.length === 0) return
      submitting.value = true
      submitError.value = null
      successOrder.value = null
      try {
        successOrder.value = await api.createRestockingOrder({
          budget: budget.value,
          items: result.value.lines.map(l => ({ sku: l.sku, quantity: l.quantity }))
        })
        excludedSkus.value = []
      } catch (err) {
        const detail = err.response?.data?.detail
        const message = typeof detail === 'string'
          ? detail
          : Array.isArray(detail)
            ? detail.map(d => d.msg).join('; ')
            : err.message
        submitError.value = `${t('restocking.orderFailed')}: ${message}`
      } finally {
        submitting.value = false
      }
    }

    onMounted(loadData)

    return {
      t,
      loading,
      error,
      budget,
      sliderMax,
      result,
      rows,
      submitting,
      submitError,
      successOrder,
      money,
      unitMoney,
      toggleSku,
      formatDate,
      placeOrder,
      translateProductName
    }
  }
}
</script>

<style scoped>
.budget-value {
  font-size: 1.25rem;
  font-weight: 600;
  color: var(--text);
}

.budget-body {
  padding: 0.5rem 0;
}

.budget-slider {
  width: 100%;
  accent-color: #0f172a;
}

.budget-scale {
  display: flex;
  justify-content: space-between;
  font-size: 0.813rem;
  color: var(--text-muted);
}

.budget-help {
  margin-top: 0.5rem;
  font-size: 0.875rem;
  color: var(--text-muted);
}

.success-banner {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  margin-bottom: 1.5rem;
  padding: 1rem 1.25rem;
  background: var(--success-bg);
  border: 1px solid var(--success-border);
  border-radius: 8px;
  color: var(--success-text);
}

.submit-error {
  margin-bottom: 1.5rem;
}

.place-order-btn {
  padding: 0.5rem 1.25rem;
  background: var(--btn-bg);
  color: white;
  border: none;
  border-radius: 6px;
  font-size: 0.875rem;
  font-weight: 500;
  cursor: pointer;
}

.place-order-btn:hover:not(:disabled) {
  background: var(--btn-bg-hover);
}

.place-order-btn:disabled {
  background: var(--border-strong);
  cursor: not-allowed;
}

.empty {
  padding: 1.5rem;
  color: var(--text-muted);
  text-align: center;
}

.col-check {
  width: 70px;
  text-align: center;
}

.num {
  text-align: right;
  white-space: nowrap;
}

tr.muted {
  color: var(--text-faint);
  background: var(--surface-2);
}

tr.muted .badge {
  opacity: 0.6;
}

.reason {
  font-size: 0.75rem;
  color: var(--text-faint);
}

.partial {
  font-size: 0.75rem;
  color: var(--warning-text);
}
</style>
