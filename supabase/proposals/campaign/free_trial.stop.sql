-- =====================================================================
-- ENCERRAMENTO ANTECIPADO do teste gratuito (emergência). NÃO executar sem autorização.
-- Efeito imediato: todos os testes em andamento terminam agora e ninguém mais se inscreve.
-- Irreversível (gatilho): não existe "religar" a mesma campanha. Assinaturas não mudam.
-- =====================================================================
begin;
set local lock_timeout = '5s';

update private.free_trial_campaign set stopped_at = now() where activated_at is not null and stopped_at is null;

select activated_at, stopped_at,
       (select count(*) from public.stores s where s.deleted_at is null and private.store_has_paid_access(s.id)) as lojas_com_acesso_restante
from private.free_trial_campaign;

-- Revise e só então troque por COMMIT.
rollback;
