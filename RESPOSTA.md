# Respostas 

## bug 1:

**descrição do Bug:**  
Após finalizar a compra com sucesso , os itens continuam no carrinho ao voltar ao carrinho ou ao menu; o utilizador vê o mesmo pedido ainda “aberto” no cliente.

**motivo técnico (falha do código):**  
Em [`app/checkout/page.tsx`](app/checkout/page.tsx), o `handleSubmit` enviava o pedido para `POST /api/orders` e, em caso de sucesso, apenas chamava `router.push` sem limpar o estado do `CartContext`. `useCart()` era usado só com `items` e `total`, sem `clearCart`. 
A função já existia em [`contexts/CartContext.tsx`](contexts/CartContext.tsx) e era exposta, mas nenhum fluxo a chamava após o pedido.

**solução:**  
Em [`app/checkout/page.tsx`](app/checkout/page.tsx): desestruturar `clearCart` de `useCart()`  e, no `handleSubmit`, após `const order = await response.json()`, chamar `clearCart()` e em seguida `router.push(\`/order-success?id=${order.id}\`)`.

## bug 2:

**descrição do Bug:**  
No carrinho, ao aumentar ou diminuir a quantidade de um item com os botões **+** / **−**, o subtotal e o total do resumo (rodapé) não acompanhavam o valor mostrado na linha do produto.

**motivo técnico (falha do código):**  
Em [`contexts/CartContext.tsx`](contexts/CartContext.tsx), o `total` era calculado com `items.reduce((sum, item) => sum + item.price, 0)`, somando só o preço unitário por linha e **ignorando** `item.quantity`. Em [`app/cart/page.tsx`](app/cart/page.tsx), o valor por linha já usava `item.price * item.quantity`, gerando inconsistência entre a linha e o total.

**solução:**  
Em [`contexts/CartContext.tsx`](contexts/CartContext.tsx), alterar o `reduce` do `total` para somar `item.price * item.quantity` por entrada.

## bug 3:

**descrição do Bug:**  
Ao adicionar o mesmo produto várias vezes a partir do cardápio, o carrinho mostrava **várias linhas** com o mesmo nome e o mesmo identificador; os botões **+** / **−** ou remover afetavam **todas** as linhas daquele produto ao mesmo tempo, em vez de uma única linha com quantidade acumulada.

**motivo técnico (falha do código):**  
Em [`contexts/CartContext.tsx`](contexts/CartContext.tsx), `addItem` fazia sempre `setItems(prev => [...prev, { ...product, quantity: 1 }])`, criando entradas duplicadas com o mesmo `id`. Já `updateQuantity` e `removeItem` atualizam ou removem por `productId` em **todas** as ocorrências com esse `id` no array, o que é coerente com “um produto = uma linha”, mas incoerente com o array cheio de duplicados.

**solução:**  
Em [`contexts/CartContext.tsx`](contexts/CartContext.tsx), em `addItem` se já existir um item com `item.id === product.id`, incrementar `quantity` nessa entrada com `map`; caso contrário, acrescentar `{ ...product, quantity: 1 }` como até agora.

---

## Parte 2 — Cupom de desconto (feature)

**O que foi feito:**  
Cupom no checkout com campo, botões Aplicar / Remover, linha “Desconto” no resumo quando há desconto, mensagens de erro para cupom vazio/inválido, e `POST /api/orders` validando subtotal (soma dos itens), `discountCents`, `total` e `couponCode` com as mesmas regras do cliente. Cupons: `BEMVINDO10` (10% sobre o subtotal) e `FRETE20` (R$ 20,00 fixo em centavos). Total final: `max(0, subtotal − desconto)`.

**Ficheiros:** [`lib/coupons.ts`](lib/coupons.ts), [`types/index.ts`](types/index.ts), [`app/checkout/page.tsx`](app/checkout/page.tsx), [`app/api/orders/route.ts`](app/api/orders/route.ts).

**Bônus (desconto maior que o pedido):**  
Em produção, faria sentido cadastrar cupons com **valor mínimo de pedido** (e outras regras) num painel administrativo, para evitar total zero ou abusos. Neste teste técnico manti apenas o piso no total (`0`), sem tela de gestão de cupons — a solução ideal seria CRUD de cupons em vez de lista fixa no código.
