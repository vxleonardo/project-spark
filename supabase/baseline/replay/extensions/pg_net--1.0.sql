-- pg_net dummy: cria o schema net com as funções http_* retornando 0 (id da
-- "requisição"), sem fazer nenhuma chamada de rede. Assinaturas idênticas às
-- da extensão real para as migrations não perceberem diferença.
CREATE SCHEMA IF NOT EXISTS net;

CREATE OR REPLACE FUNCTION net.http_get(
  url text,
  params jsonb DEFAULT '{}'::jsonb,
  headers jsonb DEFAULT '{}'::jsonb,
  timeout_milliseconds integer DEFAULT 5000
) RETURNS bigint
LANGUAGE sql
AS $$ SELECT 0::bigint $$;

CREATE OR REPLACE FUNCTION net.http_post(
  url text,
  body jsonb DEFAULT '{}'::jsonb,
  params jsonb DEFAULT '{}'::jsonb,
  headers jsonb DEFAULT '{}'::jsonb,
  timeout_milliseconds integer DEFAULT 5000
) RETURNS bigint
LANGUAGE sql
AS $$ SELECT 0::bigint $$;

-- Assinatura idêntica à real (url, params, headers, timeout, body): as
-- migrations de hardening fazem REVOKE sobre esta assinatura exata.
CREATE OR REPLACE FUNCTION net.http_delete(
  url text,
  params jsonb DEFAULT '{}'::jsonb,
  headers jsonb DEFAULT '{}'::jsonb,
  timeout_milliseconds integer DEFAULT 5000,
  body jsonb DEFAULT '{}'::jsonb
) RETURNS bigint
LANGUAGE sql
AS $$ SELECT 0::bigint $$;

CREATE OR REPLACE FUNCTION net.http_collect_response(
  request_id bigint,
  async boolean DEFAULT true
) RETURNS boolean
LANGUAGE sql
AS $$ SELECT true $$;
