# Respostas — teste técnico (bugs)

## bug 1:

**descrição do Bug:**  
Após finalizar a compra com sucesso (redirecionamento para a página de pedido confirmado), os itens continuam no carrinho ao voltar ao carrinho ou ao menu; o utilizador vê o mesmo pedido ainda “aberto” no cliente.

**motivo técnico (falha do código):**  
Em [`app/checkout/page.tsx`](app/checkout/page.tsx), o `handleSubmit` enviava o pedido para `POST /api/orders` e, em caso de sucesso, apenas chamava `router.push` sem limpar o estado do `CartContext`. `useCart()` era usado só com `items` e `total`, sem `clearCart`. A função `clearCart` já existia em [`contexts/CartContext.tsx`](contexts/CartContext.tsx) (linha 39) e era exposta no provider (linha 47), mas nenhum fluxo a invocava após o pedido criado.

**solução:**  
Em [`app/checkout/page.tsx`](app/checkout/page.tsx): desestruturar `clearCart` de `useCart()` (linha 18) e, no `handleSubmit`, após `const order = await response.json()`, chamar `clearCart()` e em seguida `router.push(\`/order-success?id=${order.id}\`)` (linhas 63–64).
