# DATABASE

Schema definido por migrations em `supabase/migrations/` (Fase 03). Este arquivo resume entidades e regras; o SQL é a fonte da verdade.

Entidades previstas (spec v2.0 §21): profiles (papel, vinculado a `auth.users`), courier_profiles, stores, opportunities (+ histórico de alterações), interests, subscriptions, payments, notifications, contact_events, reports, audit_logs, terms_acceptances.

Restrições já conhecidas:
- `interests`: único interesse ativo por (store_id, courier_id) — índice único parcial `WHERE active`.
- `opportunities`: cidade, bairro, modalidade (fixo|freelancer), turno e remuneração obrigatórios; status aberta|expirada|encerrada.
- `payments`: referência do provedor única (idempotência de webhook).
