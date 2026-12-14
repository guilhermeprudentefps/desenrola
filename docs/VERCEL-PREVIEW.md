# Homologação externa — DESENROLA Preview

Estado: preparação local. Nenhuma implantação, conta ou alteração remota foi feita.

## Destino proposto

- Hospedagem: Vercel, ambiente **Preview**.
- Nome de projeto sugerido: `desenrola-preview` (disponibilidade ainda não verificada).
- URL: domínio `*.vercel.app` gerado pela Vercel; ainda não existe.
- Banco e autenticação: exclusivamente o Supabase **DESENROLA-TESTE**.
- Sem produção, domínio próprio, migration ou mudança de permissão.

O deploy será feito pela Vercel CLI a partir desta pasta porque não há remote Git nem projeto Vercel ligado. O diretório tem alterações locais staged/unstaged e arquivos não rastreados. Antes do deploy, revisar o manifest de upload e conferir novamente o estado do diretório.

## Configuração necessária na Vercel

Criar o projeto com:

| Campo | Valor |
|---|---|
| Project name | `desenrola-preview` ou outro nome disponível |
| Framework preset | Next.js (detecção automática) |
| Root directory | `.` |
| Package manager | pnpm, fixado em `package.json` como `pnpm@10.34.6` |
| Install command | `pnpm install --frozen-lockfile` |
| Build command | `pnpm build` |
| Node.js | `26.x` |
| Environment | configurar variáveis **somente em Preview** |

O Node 26 está disponível na Vercel e corresponde ao ambiente local anotado no projeto. Não criar nem promover deployment de Production.

Variáveis no ambiente Preview:

| Nome | Configuração |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto DESENROLA-TESTE, conferir a referência `julwgbkyqgnwybygjpsd` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | chave publicável do mesmo projeto; não usar chave `secret`/service role |
| `NEXT_PUBLIC_SITE_URL` | opcional na Vercel Preview: se omitida, o app usa `VERCEL_BRANCH_URL` ou `VERCEL_URL`; se definida, deve ser o endereço HTTPS do Preview |
| `DESENROLA_INDEXAVEL` | deixar vazio ou `0` |

Não configurar `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_SECRET_KEY`, `DESENROLA_DB_URL`, `GOOGLE_PLACES_API_KEY`, credenciais de cobrança nem variáveis de teste. `VERCEL_URL`/`VERCEL_BRANCH_URL` são variáveis de sistema da Vercel; habilitar o acesso às variáveis de sistema do deployment.

**Proteção do Preview:** para o revisor abrir o link sem conta Vercel, o Preview terá de aceitar acessos anônimos. Isso deixa a landing page e o cadastro público acessíveis a qualquer pessoa que receba o link; as áreas internas continuam protegidas pelo Auth/RLS do Supabase de teste. A Vercel documenta que `VERCEL_URL` não pode ser usado com Standard Deployment Protection, então não ativar essa proteção para este Preview.

O `.vercelignore` exclui variáveis/arquivos `.env*`, `docs/`, `supabase/`, arquivos do agente e arquivos locais. O diretório não contém `.vercel` vinculado. A Vercel CLI também ignora por padrão dependências, `.next` e diretório `.git`. Um manifest local e datado do contexto de upload foi preservado fora do Git; ele não representa o conteúdo atual do projeto.

## Configuração necessária no Supabase DESENROLA-TESTE

Depois de reservar o nome e obter o URL final do Preview:

1. Authentication → URL Configuration → definir **Site URL** para o endereço HTTPS do Preview.
2. Adicionar em **Redirect URLs** o callback do Preview: `https://<host-preview>/auth/callback**`.
3. Para URLs geradas diferentes por deployment, usar o padrão recomendado pelo Supabase para Preview Vercel, limitado ao slug da conta/time Vercel: `https://*-<slug-da-conta-vercel>.vercel.app/auth/callback**`.
4. Confirmar entrega de e-mail e o template de confirmação com `{{ .RedirectTo }}`. O plano anterior registra limitações do SMTP padrão do Supabase; verificar antes de convidar o revisor.

O app passa a derivar links de autenticação da URL de Preview confiável fornecida pela Vercel quando `NEXT_PUBLIC_SITE_URL` está vazio. Nunca usa o cabeçalho `Host` da requisição para montar redirects. Wildcards de redirect devem permanecer restritos ao host/slug de Preview; não adicionar URLs de produção.

## Contas de teste (ainda não criadas)

Preparar duas contas separadas no DESENROLA-TESTE:

| Papel | Uso | Dados de perfil |
|---|---|---|
| Motoboy | cadastro/login real, completar perfil, alternar disponibilidade e confirmar persistência após novo login | nome e região sintéticos; sem dados pessoais reais |
| Lojista | cadastro/login real e perfil/loja própria | nome comercial e região fictícios; sem telefone ou CNPJ real |

Usar dois e-mails controlados pelo responsável para confirmar cadastro. Não registrar senha em documentação, Git, variáveis do app ou mensagem pública; entregar credenciais temporárias ao revisor por canal separado. Confirmar que ambos os usuários aparecem só no projeto DESENROLA-TESTE. Contas e dados ficarão no projeto de testes até um procedimento de limpeza aprovado; não apagar diretamente linhas no banco.

## Roteiro de revisão

1. Abrir a URL Preview no computador e no celular; conferir a landing e os links de demonstração no rodapé.
2. Criar/entrar na conta de motoboy; completar perfil, ligar/desligar disponibilidade, sair e entrar novamente para conferir persistência.
3. Abrir `/demo/motoboy/buscar`, filtrar cidade/bairro e identificar o selo de lojas procurando motoboys.
4. Abrir `/demo/motoboy/oportunidades`, ver detalhes e entrar na fila; conferir a fila em `/demo/motoboy/interesses`; sair e observar a alteração nesta sessão.
5. Abrir `/demo/lojista`, navegar pelas lojas e oportunidades fictícias e conferir `/demo/lojista/assinatura`.
6. Confirmar que telas `/demo/*` mostram o aviso de dados demonstrativos e que alterações demonstrativas não persistem após recarregar.
7. Conferir que pagamentos aparecem como indisponíveis e que nenhuma cobrança é solicitada.

## Limitações e riscos conhecidos

- `/demo/*` usa estado local fictício; buscas, oportunidades, lojas e interesses nessa área não escrevem no Supabase.
- A aplicação real de busca de lojas/oportunidades/interesses continua sujeita ao acesso pago e pode não trazer resultados no DESENROLA-TESTE. Não será criado plano artificial.
- Pagamentos não estão integrados; o webhook continua sem processar cobranças. A tela informa indisponibilidade.
- A confirmação por e-mail depende da configuração real do Auth/SMTP do DESENROLA-TESTE e dos Redirect URLs do Preview.
- Os documentos legais publicados são rascunhos e têm campos `[A DEFINIR]`; não apresentar como versão final.
- O Preview público permite que terceiros com o link tentem cadastro e gerem dados de teste. Não inserir dados pessoais reais.
- Testes externos de cadastro, login, persistência e navegação ainda não foram executados; serão feitos depois da aprovação do destino/configuração e da criação das contas.

## Arquivos alterados nesta preparação

- `.vercelignore`: reduz e protege o contexto de upload.
- `src/config/site.ts` e `src/lib/auth/site-url.ts`: usam a URL de deployment fornecida pela Vercel como fallback de Preview.
- `src/config/navigation.ts`: disponibiliza no demo os itens de interesses e pagamentos.
- `src/features/motoboy/demo-store-browser.tsx`, `src/app/demo/motoboy/buscar/page.tsx`: busca demonstrativa de lojas.
- `src/features/motoboy/demo-interests.tsx`, `src/app/demo/motoboy/interesses/page.tsx`: visualização e saída da fila fictícia.
- `src/app/demo/lojista/assinatura/page.tsx`: estado explícito de pagamentos indisponíveis.
- `src/features/landing/site-footer.tsx`: links diretos para demos dos dois papéis.
- `.env.example`: documenta o fallback de URL na Preview.

O manifest de upload registra a árvore completa do app enviada pela CLI, não apenas esses arquivos novos. As alterações pré-existentes na workspace também entram no snapshot; revisar o manifest e os diffs antes de autorizar o deploy.
