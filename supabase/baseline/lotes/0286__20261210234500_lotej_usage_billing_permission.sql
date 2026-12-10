-- LOTE J (melhoria Comandiva) — billing por uso, passo 1: a permissao de
-- gestao do modelo. As escritas sensiveis do billing por uso (configurar
-- franquia/preco e fechar o ciclo mensal) ganham permissao propria no
-- catalogo fechado, separada da leitura (platform.billing.view):
-- platform.billing.manage, somente admin_plataforma (matriz no lote 0287).
-- Arquivo isolado de proposito: ALTER TYPE ... ADD VALUE nao pode ser
-- usado na mesma transacao em que o valor nasce.

alter type public.app_permission add value if not exists 'platform.billing.manage';
