# Respostas 

## bug 1:

**descrição do Bug:**  
Após finalizar a compra com sucesso , os itens continuam no carrinho ao voltar ao carrinho ou ao menu; o utilizador vê o mesmo pedido ainda “aberto” no cliente.

**motivo técnico (falha do código):**  
Em [`app/checkout/page.tsx`](app/checkout/page.tsx), o `handleSubmit` enviava o pedido para `POST /api/orders` e, em caso de sucesso, apenas chamava `router.push` sem limpar o estado do `CartContext`. `useCart()` era usado só com `items` e `total`, sem `clearCart`. 
A função já existia em [`contexts/CartContext.tsx`](contexts/CartContext.tsx) e era exposta, mas nenhum fluxo a chamava após o pedido.

**solução:**  
Em [`app/checkout/page.tsx`](app/checkout/page.tsx): desestruturar `clearCart` de `useCart()` (linha 18) e, no `handleSubmit`, após `const order = await response.json()`, chamar `clearCart()` e em seguida `router.push(\`/order-success?id=${order.id}\`)` (linhas 63–64).
