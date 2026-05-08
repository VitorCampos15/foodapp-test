import { NextRequest, NextResponse } from 'next/server'
import {
  getCouponDiscount,
  orderTotalAfterDiscount,
  parseCouponCode,
} from '@/lib/coupons'
import { CreateOrderPayload, Order } from '@/types'

// In-memory store (resets on server restart — intentional for this exercise)
const orders: Order[] = []

export async function POST(request: NextRequest) {
  const body: CreateOrderPayload = await request.json()

  if (!body.items || body.items.length === 0) {
    return NextResponse.json({ error: 'Carrinho vazio' }, { status: 400 })
  }

  if (!body.customerName?.trim()) {
    return NextResponse.json({ error: 'Nome do cliente é obrigatório' }, { status: 400 })
  }

  if (!body.address?.trim()) {
    return NextResponse.json({ error: 'Endereço é obrigatório' }, { status: 400 })
  }

  const subtotalFromItems = body.items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  )

  if (subtotalFromItems !== body.subtotal) {
    return NextResponse.json(
      { error: 'Subtotal inconsistente com os itens' },
      { status: 400 }
    )
  }

  const discountCents =
    typeof body.discountCents === 'number' ? body.discountCents : NaN

  if (!Number.isInteger(discountCents) || discountCents < 0) {
    return NextResponse.json({ error: 'Desconto inválido' }, { status: 400 })
  }

  const normalizedCoupon =
    body.couponCode != null && String(body.couponCode).trim() !== ''
      ? parseCouponCode(String(body.couponCode))
      : ''

  if (!normalizedCoupon) {
    if (discountCents !== 0 || body.total !== body.subtotal) {
      return NextResponse.json({ error: 'Total inconsistente' }, { status: 400 })
    }
  } else {
    const couponResult = getCouponDiscount(body.subtotal, normalizedCoupon)
    if (!couponResult.ok) {
      return NextResponse.json({ error: 'Cupom inválido' }, { status: 400 })
    }
    if (couponResult.discountCents !== discountCents) {
      return NextResponse.json(
        { error: 'Desconto inconsistente com o cupom' },
        { status: 400 }
      )
    }
    const expectedTotal = orderTotalAfterDiscount(
      body.subtotal,
      couponResult.discountCents
    )
    if (body.total !== expectedTotal) {
      return NextResponse.json({ error: 'Total inconsistente' }, { status: 400 })
    }
  }

  // Simulate processing time
  await new Promise(resolve => setTimeout(resolve, 600))

  const order: Order = {
    id: `ORD-${Date.now()}`,
    items: body.items,
    subtotal: body.subtotal,
    discountCents,
    total: body.total,
    couponCode: normalizedCoupon || undefined,
    customerName: body.customerName,
    address: body.address,
    paymentMethod: body.paymentMethod,
    status: 'confirmed',
    createdAt: new Date().toISOString(),
  }

  orders.push(order)

  return NextResponse.json(order, { status: 201 })
}

export async function GET() {
  return NextResponse.json(orders)
}
