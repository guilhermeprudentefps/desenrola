# DESENROLA: arquitetura de pagamentos (preparada, sem provedor)

**Situação:** nenhum provedor escolhido (DECISIONS, pendência 6). Nada é cobrado, simulado ou
ativado. O checkout não existe na interface e o webhook responde 501.

## O que já existe

| Camada | Onde | Estado |
|---|---|---|
| Banco | `supabase/migrations/20261207000500_billing.sql` | Pronto: assinaturas, pagamentos, eventos do provedor, idempotência, conflitos, auditoria |
| Contrato do adaptador | `src/lib/billing/provider.ts` | Interface `BillingProvider` e preços oficiais em centavos |
| Webhook | `src/app/api/billing/webhook/route.ts` | Esqueleto, sempre 501 |
| Tela do lojista | `/lojista/assinatura` | Somente leitura: mostra o estado real, sem botão de pagar |

## Fluxo previsto

1. **Checkout** (Server Action, lojista autenticado):
   `private.begin_checkout(subscriber, store|null, plano, provider, idempotency_key)` →
   `provider.createCheckout()` → redireciona para a página de pagamento do provedor.
2. **Webhook**: corpo bruto → `provider.verifyWebhook()` (assinatura) →
   `private.record_provider_event()` → `apply_subscription_state()` / `apply_payment_state()` →
   resposta 200 rápida. Reentregas são ignoradas pela idempotência do banco.
3. **Cancelamento**: `provider.cancelAtPeriodEnd()`; o estado volta pelo webhook.

## Requisitos para o provedor (para a decisão)

- Assinatura recorrente mensal (R$ 59,99) e anual (R$ 480,00), em BRL.
- Pix e cartão de crédito; boleto opcional.
- Webhook com assinatura verificável e id de evento único.
- Página de checkout hospedada pelo provedor (o DESENROLA não recebe dados de cartão).
- Cancelamento ao fim do período e consulta de status por API.
- Ambiente de testes (sandbox) separado.

## Bloqueios (exigem aprovação)

1. **Escolha do provedor** (pendência 6).
2. **Acesso do servidor às funções `private.*`**: elas não são expostas pela API REST. Opções:
   (a) funções-ponte em `public` com `EXECUTE` só para `service_role`; ou (b) conexão Postgres
   dedicada do servidor. Ambas mexem em permissões: **não implementado**.
3. Regras de tolerância por atraso, reembolso e cancelamento (Termos de Uso).
