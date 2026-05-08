'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useCart } from '@/contexts/CartContext'
import { formatCurrency } from '@/utils/format'
import {
  getCouponDiscount,
  orderTotalAfterDiscount,
  parseCouponCode,
} from '@/lib/coupons'
import {
  buildAddressFromViaCep,
  fetchViaCep,
  formatCepDisplay,
  onlyCepDigits,
  type ViaCepSuccess,
} from '@/lib/viacep'
import { PaymentMethod } from '@/types'

interface CheckoutForm {
  customerName: string
  address: string
  paymentMethod: PaymentMethod
}

export default function CheckoutPage() {
  const router = useRouter()
  const { items, total, clearCart } = useCart()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [couponInput, setCouponInput] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null)
  const [couponError, setCouponError] = useState<string | null>(null)

  const [cepDigits, setCepDigits] = useState('')
  const [viaData, setViaData] = useState<ViaCepSuccess | null>(null)
  const [addressNumber, setAddressNumber] = useState('')
  const [cepError, setCepError] = useState<string | null>(null)
  const [cepLoading, setCepLoading] = useState(false)
  const [manualAddress, setManualAddress] = useState(false)

  const [form, setForm] = useState<CheckoutForm>({
    customerName: '',
    address: '',
    paymentMethod: 'pix',
  })

  const subtotalCents = total

  const discountCents = useMemo(() => {
    if (!appliedCoupon) return 0
    const r = getCouponDiscount(subtotalCents, appliedCoupon)
    return r.ok ? r.discountCents : 0
  }, [subtotalCents, appliedCoupon])

  const finalTotalCents = orderTotalAfterDiscount(subtotalCents, discountCents)

  if (items.length === 0) {
    return (
      <div className="cart-empty">
        <p>Seu carrinho está vazio.</p>
        <Link href="/">
          <button className="btn-secondary">Ver cardápio</button>
        </Link>
      </div>
    )
  }

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleCepInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCepDigits(onlyCepDigits(e.target.value))
    setCepError(null)
  }

  const handleSearchCep = async () => {
    setCepError(null)
    const d = onlyCepDigits(cepDigits)
    if (d.length !== 8) {
      setCepError('Informe um CEP com 8 dígitos.')
      setViaData(null)
      return
    }
    setCepLoading(true)
    const result = await fetchViaCep(d)
    setCepLoading(false)
    if (!result.ok) {
      setCepError(result.message)
      setViaData(null)
      return
    }
    setViaData(result.data)
    setAddressNumber('')
  }

  const enableManualAddress = () => {
    setManualAddress(true)
    setViaData(null)
    setCepError(null)
    setCepDigits('')
    setAddressNumber('')
  }

  const enableCepAddress = () => {
    setManualAddress(false)
    setForm(prev => ({ ...prev, address: '' }))
  }

  const handleApplyCoupon = () => {
    setCouponError(null)
    const code = parseCouponCode(couponInput)
    const r = getCouponDiscount(subtotalCents, code)
    if (!r.ok) {
      setCouponError(r.message)
      setAppliedCoupon(null)
      return
    }
    setAppliedCoupon(code)
  }

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null)
    setCouponError(null)
    setCouponInput('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    let deliveryAddress = ''
    if (manualAddress) {
      deliveryAddress = form.address.trim()
      if (!deliveryAddress) {
        setError('Informe o endereço de entrega.')
        return
      }
    } else if (viaData) {
      if (!addressNumber.trim()) {
        setError('Informe número e complemento do endereço.')
        return
      }
      deliveryAddress = buildAddressFromViaCep(viaData, addressNumber)
    } else {
      setError('Busque um CEP válido ou use o endereço manual.')
      return
    }

    setLoading(true)

    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items,
          subtotal: subtotalCents,
          discountCents,
          total: finalTotalCents,
          ...(appliedCoupon ? { couponCode: appliedCoupon } : {}),
          ...form,
          address: deliveryAddress,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error ?? 'Erro ao processar pedido')
      }

      const order = await response.json()
      clearCart()
      router.push(`/order-success?id=${order.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <h1 className="page-title">Checkout</h1>

      <form onSubmit={handleSubmit}>
        <div className="checkout-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {/* Customer data */}
            <div className="form-card">
              <h2>Dados do cliente</h2>

              <div className="form-group">
                <label htmlFor="customerName">Nome completo</label>
                <input
                  id="customerName"
                  name="customerName"
                  type="text"
                  placeholder="Seu nome"
                  value={form.customerName}
                  onChange={handleChange}
                  required
                />
              </div>

              {!manualAddress && (
                <div className="form-group">
                  <label htmlFor="cep">CEP</label>
                  <div
                    style={{
                      display: 'flex',
                      gap: '0.5rem',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                    }}
                  >
                    <input
                      id="cep"
                      type="text"
                      inputMode="numeric"
                      autoComplete="postal-code"
                      placeholder="00000-000"
                      value={formatCepDisplay(cepDigits)}
                      onChange={handleCepInput}
                      maxLength={9}
                      style={{ flex: '1 1 120px', minWidth: 0 }}
                    />
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={handleSearchCep}
                      disabled={cepLoading}
                    >
                      {cepLoading ? 'Buscando...' : 'Buscar CEP'}
                    </button>
                  </div>
                  {cepError && <p className="form-error">{cepError}</p>}
                </div>
              )}

              {!manualAddress && viaData && (
                <>
                  <div
                    className="form-group"
                    style={{
                      padding: '0.75rem',
                      background: 'var(--bg)',
                      borderRadius: '8px',
                      fontSize: '0.9rem',
                    }}
                  >
                    <strong>Endereço encontrado</strong>
                    <div>{viaData.logradouro || '(sem logradouro)'}</div>
                    <div>
                      {viaData.bairro} — {viaData.localidade}/{viaData.uf}
                    </div>
                  </div>
                  <div className="form-group">
                    <label htmlFor="addressNumber">Número e complemento</label>
                    <input
                      id="addressNumber"
                      type="text"
                      placeholder="Ex.: 123, apto 402"
                      value={addressNumber}
                      onChange={e => setAddressNumber(e.target.value)}
                      required
                    />
                  </div>
                </>
              )}

              {manualAddress && (
                <div className="form-group">
                  <label htmlFor="address">Endereço de entrega (completo)</label>
                  <input
                    id="address"
                    name="address"
                    type="text"
                    placeholder="Rua, número, bairro, cidade"
                    value={form.address}
                    onChange={handleChange}
                    required
                  />
                </div>
              )}

              <div className="form-group">
                {manualAddress ? (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={enableCepAddress}
                  >
                    Usar busca por CEP
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={enableManualAddress}
                  >
                    Preencher endereço manualmente
                  </button>
                )}
              </div>
            </div>

            {/* Payment */}
            <div className="form-card">
              <h2>Pagamento</h2>

              <div className="form-group">
                <label htmlFor="paymentMethod">Forma de pagamento</label>
                <select
                  id="paymentMethod"
                  name="paymentMethod"
                  value={form.paymentMethod}
                  onChange={handleChange}
                >
                  <option value="pix">PIX (aprovação imediata)</option>
                  <option value="credit_card">Cartão de crédito</option>
                </select>
              </div>
            </div>

            {error && (
              <div
                style={{
                  background: 'var(--error-bg)',
                  color: 'var(--error)',
                  padding: '0.75rem 1rem',
                  borderRadius: '8px',
                  fontSize: '0.9rem',
                }}
              >
                {error}
              </div>
            )}
          </div>

          {/* Order summary */}
          <div className="order-summary-card">
            <h2>Resumo do pedido</h2>

            {items.map((item, index) => (
              <div key={`${item.id}-${index}`} className="summary-item">
                <span className="summary-item-name">{item.name}</span>
                <span className="summary-item-qty">x{item.quantity}</span>
                <span>{formatCurrency(item.price * item.quantity)}</span>
              </div>
            ))}

            <hr className="summary-divider" />

            <div className="form-group">
              <label htmlFor="coupon">Cupom de desconto</label>
              <div
                style={{
                  display: 'flex',
                  gap: '0.5rem',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                }}
              >
                <input
                  id="coupon"
                  name="coupon"
                  type="text"
                  placeholder="Ex.: BEMVINDO10"
                  value={couponInput}
                  onChange={e => setCouponInput(e.target.value)}
                  autoComplete="off"
                  style={{ flex: '1 1 140px', minWidth: 0 }}
                />
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleApplyCoupon}
                >
                  Aplicar
                </button>
                {appliedCoupon && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={handleRemoveCoupon}
                  >
                    Remover
                  </button>
                )}
              </div>
              {couponError && <p className="form-error">{couponError}</p>}
            </div>

            <hr className="summary-divider" />

            <div className="cart-summary-row">
              <span>Subtotal</span>
              <span>{formatCurrency(subtotalCents)}</span>
            </div>
            <div className="cart-summary-row">
              <span>Entrega</span>
              <span>Grátis</span>
            </div>
            {discountCents > 0 && (
              <div className="cart-summary-row">
                <span>Desconto</span>
                <span>− {formatCurrency(discountCents)}</span>
              </div>
            )}

            <hr className="summary-divider" />

            <div className="summary-total-row">
              <span>Total</span>
              <span>{formatCurrency(finalTotalCents)}</span>
            </div>

            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Processando...' : 'Finalizar pedido'}
            </button>
          </div>
        </div>
      </form>
    </>
  )
}
