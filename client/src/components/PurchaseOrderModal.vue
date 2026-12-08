<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="isOpen && backlogItem" class="modal-overlay" @click="close">
        <div class="modal-container" @click.stop>
          <div class="modal-header">
            <h3 class="modal-title">
              {{ mode === 'create' ? t('purchaseOrder.createTitle') : t('purchaseOrder.viewTitle') }}
            </h3>
            <button class="close-button" @click="close">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                <path d="M15 5L5 15M5 5L15 15" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
              </svg>
            </button>
          </div>

          <div class="modal-body">
            <div class="item-summary">
              <div class="item-name">{{ translateProductName(backlogItem.item_name) }}</div>
              <div class="item-sku">{{ t('purchaseOrder.sku') }}: {{ backlogItem.item_sku }}</div>
            </div>

            <!-- Create mode -->
            <form v-if="mode === 'create'" class="po-form" novalidate @submit.prevent="submit">
              <div class="form-group">
                <label for="po-supplier">{{ t('purchaseOrder.supplierName') }}</label>
                <input
                  id="po-supplier"
                  v-model="form.supplier"
                  type="text"
                  :placeholder="t('purchaseOrder.supplierPlaceholder')"
                  :class="{ invalid: submitted && errors.supplier }"
                />
                <div v-if="submitted && errors.supplier" class="field-error">{{ errors.supplier }}</div>
              </div>

              <div class="form-row">
                <div class="form-group">
                  <label for="po-quantity">{{ t('purchaseOrder.quantity') }}</label>
                  <input
                    id="po-quantity"
                    v-model="form.quantity"
                    type="number"
                    min="1"
                    step="1"
                    :class="{ invalid: submitted && errors.quantity }"
                  />
                  <div v-if="submitted && errors.quantity" class="field-error">{{ errors.quantity }}</div>
                </div>

                <div class="form-group">
                  <label for="po-unit-cost">{{ t('purchaseOrder.unitCostUsd') }}</label>
                  <input
                    id="po-unit-cost"
                    v-model="form.unitCost"
                    type="number"
                    min="0"
                    step="0.01"
                    :class="{ invalid: submitted && errors.unitCost }"
                  />
                  <div v-if="submitted && errors.unitCost" class="field-error">{{ errors.unitCost }}</div>
                </div>
              </div>

              <div class="form-group">
                <label for="po-date">{{ t('purchaseOrder.expectedDelivery') }}</label>
                <input
                  id="po-date"
                  v-model="form.expectedDate"
                  type="date"
                  :min="today"
                  :class="{ invalid: submitted && errors.expectedDate }"
                />
                <div v-if="submitted && errors.expectedDate" class="field-error">{{ errors.expectedDate }}</div>
              </div>

              <div class="form-group">
                <label for="po-notes">{{ t('purchaseOrder.notes') }}</label>
                <textarea
                  id="po-notes"
                  v-model="form.notes"
                  rows="3"
                  :placeholder="t('purchaseOrder.notesPlaceholder')"
                ></textarea>
              </div>

              <div class="total-row">
                <span class="total-label">{{ t('purchaseOrder.totalCostUsd') }}</span>
                <span class="total-value">{{ formatUsd(formTotal) }}</span>
              </div>

              <div v-if="submitError" class="error">{{ submitError }}</div>
            </form>

            <!-- View mode -->
            <div v-else>
              <div v-if="poLoading" class="loading">{{ t('purchaseOrder.loading') }}</div>
              <div v-else-if="poError" class="error">{{ poError }}</div>
              <div v-else-if="purchaseOrder" class="info-grid">
                <div class="info-item">
                  <div class="info-label">{{ t('purchaseOrder.poId') }}</div>
                  <div class="info-value mono">{{ purchaseOrder.id }}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">{{ t('purchaseOrder.status') }}</div>
                  <div class="info-value">
                    <span class="badge info">{{ translateStatus(purchaseOrder.status) }}</span>
                  </div>
                </div>
                <div class="info-item">
                  <div class="info-label">{{ t('purchaseOrder.supplierName') }}</div>
                  <div class="info-value">{{ purchaseOrder.supplier_name }}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">{{ t('purchaseOrder.quantity') }}</div>
                  <div class="info-value">{{ purchaseOrder.quantity }}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">{{ t('purchaseOrder.unitCost') }}</div>
                  <div class="info-value">{{ formatCurrencyWithDecimals(purchaseOrder.unit_cost, currentCurrency, 2) }}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">{{ t('purchaseOrder.totalCost') }}</div>
                  <div class="info-value">
                    <strong>{{ formatCurrencyWithDecimals(purchaseOrder.quantity * purchaseOrder.unit_cost, currentCurrency, 2) }}</strong>
                  </div>
                </div>
                <div class="info-item">
                  <div class="info-label">{{ t('purchaseOrder.expectedDelivery') }}</div>
                  <div class="info-value">{{ formatDate(purchaseOrder.expected_delivery_date) }}</div>
                </div>
                <div class="info-item">
                  <div class="info-label">{{ t('purchaseOrder.createdDate') }}</div>
                  <div class="info-value">{{ formatDate(purchaseOrder.created_date) }}</div>
                </div>
                <div v-if="purchaseOrder.notes" class="info-item full">
                  <div class="info-label">{{ t('purchaseOrder.notes') }}</div>
                  <div class="info-value">{{ purchaseOrder.notes }}</div>
                </div>
              </div>
            </div>
          </div>

          <div class="modal-footer">
            <button class="btn-secondary" type="button" @click="close">
              {{ mode === 'create' ? t('purchaseOrder.cancel') : t('purchaseOrder.close') }}
            </button>
            <button
              v-if="mode === 'create'"
              class="btn-primary"
              type="button"
              :disabled="submitting"
              @click="submit"
            >
              {{ submitting ? t('purchaseOrder.submitting') : t('purchaseOrder.submit') }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script>
import { ref, reactive, computed, watch } from 'vue'
import { api } from '../api'
import { useI18n } from '../composables/useI18n'
import { formatCurrencyWithDecimals } from '../utils/currency'

const toIsoDate = (d) => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export default {
  name: 'PurchaseOrderModal',
  props: {
    isOpen: { type: Boolean, default: false },
    backlogItem: { type: Object, default: null },
    mode: { type: String, default: 'create' }
  },
  emits: ['close', 'po-created'],
  setup(props, { emit }) {
    const { t, currentLocale, currentCurrency, translateProductName } = useI18n()

    const form = reactive({ supplier: '', quantity: '', unitCost: '', expectedDate: '', notes: '' })
    const submitted = ref(false)
    const submitting = ref(false)
    const submitError = ref(null)

    const purchaseOrder = ref(null)
    const poLoading = ref(false)
    const poError = ref(null)

    const today = computed(() => (props.isOpen ? toIsoDate(new Date()) : ''))

    const formatUsd = (amount) => formatCurrencyWithDecimals(amount, 'USD', 2)

    const formTotal = computed(() => {
      const q = Number(form.quantity)
      const c = Number(form.unitCost)
      if (!Number.isFinite(q) || !Number.isFinite(c) || q <= 0 || c <= 0) return 0
      return q * c
    })

    const errors = computed(() => {
      const e = {}
      if (!form.supplier.trim()) e.supplier = t('purchaseOrder.validation.supplierRequired')
      const q = Number(form.quantity)
      if (form.quantity === '' || !Number.isInteger(q) || q <= 0) {
        e.quantity = t('purchaseOrder.validation.quantityInvalid')
      }
      const c = Number(form.unitCost)
      if (form.unitCost === '' || !Number.isFinite(c) || c <= 0) {
        e.unitCost = t('purchaseOrder.validation.unitCostInvalid')
      }
      if (!form.expectedDate) {
        e.expectedDate = t('purchaseOrder.validation.dateRequired')
      } else if (form.expectedDate < toIsoDate(new Date())) {
        e.expectedDate = t('purchaseOrder.validation.datePast')
      }
      return e
    })

    const resetForm = () => {
      const item = props.backlogItem
      const shortage = item ? Math.max(item.quantity_needed - item.quantity_available, 1) : ''
      form.supplier = ''
      form.quantity = shortage === '' ? '' : String(shortage)
      form.unitCost = ''
      form.expectedDate = ''
      form.notes = ''
      submitted.value = false
      submitting.value = false
      submitError.value = null
    }

    const loadPO = async () => {
      purchaseOrder.value = null
      poError.value = null
      if (!props.backlogItem) return
      poLoading.value = true
      try {
        purchaseOrder.value = await api.getPurchaseOrderByBacklogItem(props.backlogItem.id)
      } catch (err) {
        if (err.response && err.response.status === 404) {
          poError.value = t('purchaseOrder.notFound')
        } else {
          poError.value = t('purchaseOrder.loadFailed')
          console.error('Failed to load purchase order:', err)
        }
      } finally {
        poLoading.value = false
      }
    }

    watch(
      () => [props.isOpen, props.mode, props.backlogItem && props.backlogItem.id],
      () => {
        if (!props.isOpen || !props.backlogItem) return
        if (props.mode === 'view') {
          loadPO()
        } else {
          resetForm()
        }
      },
      { immediate: true }
    )

    const submit = async () => {
      if (submitting.value) return
      submitted.value = true
      submitError.value = null
      if (Object.keys(errors.value).length > 0) return

      submitting.value = true
      try {
        const created = await api.createPurchaseOrder({
          backlog_item_id: props.backlogItem.id,
          supplier_name: form.supplier.trim(),
          quantity: Number(form.quantity),
          unit_cost: Number(form.unitCost),
          expected_delivery_date: form.expectedDate,
          notes: form.notes.trim()
        })
        emit('po-created', created)
      } catch (err) {
        const status = err.response && err.response.status
        const detail = err.response && err.response.data && err.response.data.detail
        if (status === 409) {
          submitError.value = t('purchaseOrder.alreadyExists')
        } else if (typeof detail === 'string') {
          submitError.value = detail
        } else if (Array.isArray(detail) && detail.length > 0) {
          submitError.value = detail.map((d) => d.msg).join('; ')
        } else {
          submitError.value = t('purchaseOrder.createFailed')
        }
        console.error('Failed to create purchase order:', err)
      } finally {
        submitting.value = false
      }
    }

    const close = () => emit('close')

    const formatDate = (value) => {
      if (!value) return '-'
      const date = new Date(value)
      if (isNaN(date.getTime())) return value
      return date.toLocaleDateString(currentLocale.value === 'ja' ? 'ja-JP' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      })
    }

    const translateStatus = (status) =>
      status === 'Pending' ? t('purchaseOrder.statusPending') : status

    return {
      t,
      currentCurrency,
      translateProductName,
      formatCurrencyWithDecimals,
      form,
      today,
      errors,
      submitted,
      submitting,
      submitError,
      formTotal,
      formatUsd,
      purchaseOrder,
      poLoading,
      poError,
      submit,
      close,
      formatDate,
      translateStatus
    }
  }
}
</script>

<style scoped>
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2000;
  padding: 1rem;
}

.modal-container {
  background: var(--surface);
  border-radius: 12px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.15);
  max-width: 600px;
  width: 100%;
  max-height: 90vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1.5rem;
  border-bottom: 1px solid var(--border);
}

.modal-title {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--text);
  letter-spacing: -0.025em;
}

.close-button {
  background: none;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  padding: 0.5rem;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  transition: all 0.15s ease;
}

.close-button:hover {
  background: var(--surface-3);
  color: var(--text);
}

.modal-body {
  flex: 1;
  overflow-y: auto;
  padding: 1.5rem 2rem;
}

.item-summary {
  padding-bottom: 1rem;
  margin-bottom: 1.25rem;
  border-bottom: 1px solid var(--border);
}

.item-name {
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--text);
  margin-bottom: 0.25rem;
}

.item-sku {
  font-size: 0.875rem;
  color: var(--text-muted);
  font-family: 'Monaco', 'Courier New', monospace;
}

.po-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.form-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.form-group label {
  font-size: 0.813rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-muted);
}

.form-group input,
.form-group textarea {
  padding: 0.625rem 0.75rem;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 0.938rem;
  font-family: inherit;
  color: var(--text);
  background: var(--surface);
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.form-group textarea {
  resize: vertical;
}

.form-group input:focus,
.form-group textarea:focus {
  outline: none;
  border-color: #3b82f6;
  box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.15);
}

.form-group input.invalid {
  border-color: #dc2626;
}

.field-error {
  font-size: 0.813rem;
  color: var(--danger-text);
}

.total-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.875rem 1rem;
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 8px;
}

.total-label {
  font-size: 0.813rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-muted);
}

.total-value {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--text);
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1.25rem;
}

.info-item {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.info-item.full {
  grid-column: 1 / -1;
}

.info-label {
  font-size: 0.813rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-muted);
}

.info-value {
  font-size: 0.938rem;
  color: var(--text);
  font-weight: 500;
}

.info-value.mono {
  font-family: 'Monaco', 'Courier New', monospace;
  color: var(--accent);
}

.badge {
  display: inline-block;
  padding: 0.313rem 0.75rem;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.025em;
}

.badge.info {
  background: var(--info-bg);
  color: var(--info-text);
}

.loading {
  text-align: center;
  padding: 2rem;
  color: var(--text-muted);
}

.error {
  background: var(--danger-bg);
  border: 1px solid var(--danger-border);
  color: var(--danger-text);
  padding: 0.875rem 1rem;
  border-radius: 8px;
  font-size: 0.938rem;
}

.modal-footer {
  padding: 1.5rem;
  border-top: 1px solid var(--border);
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
}

.btn-secondary {
  padding: 0.625rem 1.25rem;
  background: var(--surface-3);
  border: 1px solid var(--border);
  border-radius: 8px;
  font-weight: 500;
  font-size: 0.875rem;
  color: var(--text-2);
  cursor: pointer;
  transition: all 0.15s ease;
  font-family: inherit;
}

.btn-secondary:hover {
  background: var(--track);
  border-color: var(--border-strong);
}

.btn-primary {
  padding: 0.625rem 1.25rem;
  background: #2563eb;
  border: 1px solid #2563eb;
  border-radius: 8px;
  font-weight: 600;
  font-size: 0.875rem;
  color: white;
  cursor: pointer;
  transition: all 0.15s ease;
  font-family: inherit;
}

.btn-primary:hover:not(:disabled) {
  background: #1d4ed8;
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

/* Modal transition animations */
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.2s ease;
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

.modal-enter-active .modal-container,
.modal-leave-active .modal-container {
  transition: transform 0.2s ease;
}

.modal-enter-from .modal-container,
.modal-leave-to .modal-container {
  transform: scale(0.95);
}
</style>
