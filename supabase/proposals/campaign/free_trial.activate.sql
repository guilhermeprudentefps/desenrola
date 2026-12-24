-- =====================================================================
-- ATIVAÇÃO do teste gratuito global (proposta 20261224000100). NÃO executar sem autorização.
-- Efeito imediato: todos os lojistas ativos ganham acesso às funções pagas por 168 h a partir
-- de agora (nos DOIS sites: homologação e produção usam o mesmo banco). Novos cadastros nas
-- próximas 168 h ganham 168 h a partir do próprio cadastro.
-- Uma vez só: a data de ativação não muda e não volta atrás (gatilho da tabela).
-- =====================================================================
begin;
set local lock_timeout = '5s';

-- A migration precisa estar aplicada e a campanha ainda desligada.
do $$
begin
  if to_regclass('private.free_trial_campaign') is null then
    raise exception 'Migration 20261224000100_free_trial não aplicada';
  end if;
  if (select activated_at from private.free_trial_campaign) is not null then
    raise exception 'Campanha já ativada em %', (select activated_at from private.free_trial_campaign);
  end if;
end $$;

-- O gatilho grava now() do banco, qualquer que seja o valor informado aqui.
update private.free_trial_campaign set activated_at = now() where activated_at is null;

-- Conferência antes do COMMIT: datas e alcance (só contagens).
select c.activated_at,
       c.activated_at + private.free_trial_length() as inscricao_ate,
       c.activated_at + private.free_trial_length() as fim_para_lojistas_existentes,
       (select count(*) from public.profiles p where p.role = 'lojista' and p.status = 'ativo') as lojistas_ativos,
       (select count(*) from public.stores s where s.deleted_at is null and private.store_has_paid_access(s.id)) as lojas_com_acesso,
       (select count(*) from public.stores s where s.deleted_at is null and private.store_active_plan(s.id) = 'anual') as lojas_anuais_por_assinatura
from private.free_trial_campaign c;

-- Revise o resultado acima e só então troque por COMMIT.
rollback;
