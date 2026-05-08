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

---

## Parte 3 — Olhar crítico

Além dos três bugs corrigidos e da feature de cupom (Parte 2), segue o que mais parece incompleto, frágil ou melhorável no projeto

### Produto, UX e negócio

1. **Área administrativa**  
   Não existe painel para cadastrar cupons, itens ou alterar preços; catálogo e cupons válidos estão em ficheiros/código. Para produção seria esperado um backoffice ou CMS.

2. **Endereço de entrega**  
   Hoje é um **campo único** de texto livre. Em produção costuma-se repartir (CEP primeiro, logradouro, número, complemento, bairro, cidade/UF), com possibilidade de **preenchimento automatico** via API de CEP (ex. ViaCEP), o que melhora validação e integração com logística.

3. **Frete**  
   Com endereço estruturado e região confiável, faria sentido **calcular frete automaticamente** (tabela por região, integração com transportadora, etc.). Hoje a entrega aparece como “Grátis” de forma fixa.

4. **Cardápio**  
   As categorias já organizam a home em secções; com **muitos** itens, um **filtro** (ou busca, ou âncoras) melhoraria a navegação.

5. **Pós-compra: rastreio e contacto**  
   Como utilizador, faltou sensação de **acompanhar o pedido** ou **rever o código** depois de sair da página de sucesso. Melhorias possíveis: tela de consulta por número do pedido (e talvez e-mail/telefone), histórico na conta, ou canal como **WhatsApp** para atualizações (pedindo contacto no checkout), como alguns deliveries fazem.

6. **Lista de pedidos na interface**  
   Existe `GET /api/orders` que devolve JSON com todos os pedidos, mas **não há página** na aplicação que mostre essa lista ao utilizador ou ao operador — só dá para ver via API .

### Segurança e consistência

7. **Autenticação e exposição de dados**  
   Não há **autenticação** nem perfis (cliente vs admin). O endpoint `GET /api/orders` devolve **todos** os pedidos sem controlo de acesso — em produção seria grave do ponto de vista de **privacidade** e **LGPD**. Seria necessário autenticação, autorização e endpoints adequados (ex.: cliente só vê os seus pedidos; admin vê operação).

8. **Página de sucesso e validação do pedido**  
   Em [`app/order-success/page.tsx`](app/order-success/page.tsx) o número do pedido vem só da **query string**; não há chamada à API para **confirmar** que o pedido existe. Isso liga ao ponto de rastreio: hoje não há fluxo de “consultar pedido” com dados vindos do servidor.


## Parte 4 — Melhoria livre (ViaCEP)

**Escolha:** integração com a **API ViaCEP** no checkout.

**Porquê:** em pouco código demonstra-se **chamada HTTP externa**, **validação de entrada** (CEP com 8 dígitos), **tratamento de erro** (CEP inexistente, rede, resposta inválida) e **UX de formulário** — típico de e-commerce no Brasil. Foi preferível a uma feature maior (ex.: consulta de pedidos por telefone) para caber bem num teste técnico.

**O que foi feito:** campo de CEP com máscara simples, botão **Buscar CEP** (`fetch` a `viacep.com.br`), exibição do logradouro/bairro/cidade retornados, campo **Número e complemento** obrigatório para montar o endereço completo enviado ao pedido, e alternativa **Preencher endereço manualmente** para quem não usar CEP.

**Ficheiros:** [`lib/viacep.ts`](lib/viacep.ts), [`app/checkout/page.tsx`](app/checkout/page.tsx).
