import { NextResponse } from "next/server";
import { getBillingProvider } from "@/lib/billing/provider";

/**
 * Webhook de pagamentos — esqueleto. Enquanto não houver provedor aprovado e configurado,
 * responde 501 e NÃO grava nada. Fluxo previsto (docs/PAYMENTS.md):
 *  1. ler o corpo bruto; 2. provider.verifyWebhook (assinatura); 3. record_provider_event;
 *  4. apply_subscription_state / apply_payment_state; 5. responder 200 rápido.
 */
export async function POST(request: Request) {
  const provider = getBillingProvider();
  if (!provider) {
    return NextResponse.json({ error: "Cobrança on-line ainda não configurada." }, { status: 501 });
  }
  // Inalcançável hoje: getBillingProvider() sempre retorna null até a aprovação do provedor.
  await provider.verifyWebhook(await request.text(), request.headers);
  return NextResponse.json({ error: "Processamento de eventos ainda não implementado." }, { status: 501 });
}

export function GET() {
  return NextResponse.json({ error: "Método não permitido." }, { status: 405, headers: { Allow: "POST" } });
}
