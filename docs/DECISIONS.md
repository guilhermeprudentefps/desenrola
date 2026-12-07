# DECISIONS

Formato: data — decisão — motivo. Pendências de produto ficam na seção final até aprovação.

## Decisões técnicas

- 2026-12-07 — Gerenciador de pacotes: **pnpm** (já usado pelo scaffold, lockfile presente).
- 2026-12-07 — Manter `cacheComponents` e `partialPrefetching` ativos (padrão do scaffold Next 16.5). Consequência: dados por usuário (cookies/sessão) exigem `<Suspense>` ao redor dos componentes dinâmicos.
- 2026-12-07 — Autenticação de rotas via `src/proxy.ts` (convenção do Next 16; `middleware` está depreciado). Implementar na Fase 04.
- 2026-12-07 — Chave pública Supabase usa o nome `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (modelo de chaves publishable/secret do Supabase).
- 2026-12-07 — `SUPABASE_SERVICE_ROLE_KEY` só em módulos com `import "server-only"`; uso restrito a webhooks e tarefas administrativas.
- 2026-12-07 — Sem ORM; banco versionado por migrations SQL em `supabase/migrations/`.
- 2026-12-07 — Variáveis de ambiente validadas sob demanda (não no import), para o build não depender de `.env`.

## Regras comerciais aprovadas (spec v2.0)

- Planos: Mensal R$ 59,99; Anual R$ 480,00 (exibir "Equivale a R$ 40,00/mês" + "cobrança anual de R$ 480,00"). Mesmos recursos. Motoboys gratuitos.
- Fila de interesse em ambos os planos; sem prioridade por ordem de entrada.
- Sem chat interno obrigatório; clique de contato ≠ contratação.

## Pendentes — NÃO presumir (spec v2.0, §25 + técnicas)

1. Prazo padrão de expiração das oportunidades e possibilidade de republicação.
2. CNPJ / verificação de identidade: obrigatório ou opcional?
3. Quais dados de endereço comercial são públicos.
4. Nível de localização usado para distância dos motoboys (bairro/centroide? CEP?).
5. Regras de renovação, inadimplência, cancelamento e reembolso.
6. Meios de pagamento e provedor.
7. Limites operacionais de publicação / uso justo.
8. Política de moderação, denúncias, bloqueio e recuperação de contas.
9. Provedor de mapas/geocodificação.
10. Provedor de push (Web Push nativo/VAPID vs. serviço terceiro).
11. Idade mínima do motoboy e regras para menores (LGPD).
12. Textos e versão inicial de Termos de Uso e Política de Privacidade.
