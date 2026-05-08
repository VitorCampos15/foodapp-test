export const COUPON_BEMVINDO10 = 'BEMVINDO10'
export const COUPON_FRETE20 = 'FRETE20'

const FRETE20_DISCOUNT_CENTS = 2000

export function parseCouponCode(input: string): string {
  return input.trim().toUpperCase()
}

export function getCouponDiscount(
  subtotalCents: number,
  normalizedCode: string
): { ok: true; discountCents: number } | { ok: false; message: string } {
  if (!normalizedCode) {
    return { ok: false, message: 'Informe um cupom.' }
  }

  switch (normalizedCode) {
    case COUPON_BEMVINDO10:
      return { ok: true, discountCents: Math.floor(subtotalCents * 0.1) }
    case COUPON_FRETE20:
      return { ok: true, discountCents: FRETE20_DISCOUNT_CENTS }
    default:
      return { ok: false, message: 'Cupom inválido.' }
  }
}

export function orderTotalAfterDiscount(
  subtotalCents: number,
  discountCents: number
): number {
  return Math.max(0, subtotalCents - discountCents)
}
