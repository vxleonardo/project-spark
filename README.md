# Pediu Aqui

SaaS multi-loja para cardápio digital, pedidos online e operação de entregas próprias de cada estabelecimento.

![React](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38B2AC?style=flat-square&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=1A1A1A)
![TanStack Start](https://img.shields.io/badge/TanStack_Start-SSR-000000?style=flat-square)

`Project Spark` é o nome técnico/histórico deste repositório; o produto é **Pediu Aqui**.

## O que faz

- **Cardápio digital público** — cada loja tem sua página em `/loja/{slug}`, acessível ao cliente sem conta.
- **Pedidos online** — o cliente monta o pedido na página da loja e a equipe acompanha pela área da loja.
- **Entregas próprias** — os entregadores são da própria loja e têm área dedicada em `/app/entregador`.
- **Multi-loja com isolamento** — cada loja acessa somente os próprios dados; o isolamento é garantido no banco (RLS e RPCs), não só na interface.
- **Administração da plataforma** — área `/admin` para o administrador do SaaS.

## Superfícies

| Superfície | Rota | Quem usa |
| --- | --- | --- |
| Cliente público | `/loja/{slug}` | Cliente final, sem conta |
| Loja | `/app/loja` | Equipe autenticada e isolada por loja |
| Entregador | `/app/entregador` | Entregador próprio da loja |
| Administração SaaS | `/admin` | Administrador da plataforma |

## Stack

- **Interface:** React 19, TypeScript, TanStack Start/Router/Query, Tailwind CSS 4 e Vite.
- **Backend:** Supabase — Auth, PostgreSQL, RLS e RPCs.
- **Ambiente de edição/preview:** Lovable (projeto `ac064684-e750-45e3-8b8f-80f4dd7f5eb7`).

## Como rodar

```sh
npm install
cp .env.example .env
npm run dev
```

O script `dev` instala os assets de marca (`brand:install`) antes de subir o Vite. Nunca versione `.env` ou credenciais reais.

## Estrutura

| Caminho | Responsabilidade |
| --- | --- |
| `src/` | Aplicação web (rotas, componentes e lógica). |
| `supabase/` | Migrations, testes de contrato SQL e configuração do banco. |
| `docs/` | Plano do produto, matriz de autorização, arquitetura de dados e identidade visual. |
| `tools/` | Scripts de verificação (higiene, UX, segurança de migrations) e geração/instalação de assets de marca. |
| `public/` | Arquivos públicos servidos pela aplicação. |

## Gates de qualidade

```sh
npm run test:hygiene
npm run lint:ci
npm run typecheck
npm run build
```

O workflow `.github/workflows/quality-gate.yml` executa esses gates em PRs e pushes. O comando `npm run check` roda a bateria completa de verificações locais (higiene, migrations, UX, lint, build, tipos e smoke). Contratos SQL ficam em `supabase/tests/` e podem ser executados no CI quando `SPARK_DATABASE_URL` estiver configurada como secret do repositório.

## Banco

Mudanças de schema, segurança e RPCs devem ser reproduzíveis por migrations em `supabase/migrations/`. O isolamento de loja é regra de segurança, não convenção de UI.

## Android

O APK planejado é exclusivo do entregador. O web app atual usa TanStack Start com SSR/Nitro, portanto o shell Capacitor não deve ser criado apontando diretamente para o build SSR. A decisão e os gates estão documentados em `docs/NATIVE_ANDROID_READINESS.md`.

## Documentação de referência

- `docs/PROJECT_MASTER_PLAN.md` — escopo e regras de negócio.
- `docs/AUTHORIZATION_MATRIX.md` — autorização.
- `docs/DATABASE_ARCHITECTURE.md` — arquitetura de dados.
- `docs/BRAND_GUIDELINES.md` — identidade visual.
- `docs/NATIVE_ANDROID_READINESS.md` — estratégia Android/FCM/localização.
