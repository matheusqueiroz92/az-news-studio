# Plano — Fase 1A: Redação

- Spec: [spec.md](spec.md), [casos-de-aceitacao.md](casos-de-aceitacao.md), [ADR 0003](../../docs/adr/0003-ia-saida-estruturada-e-aprovacao.md), [ADR 0004](../../docs/adr/0004-orquestracao-agentica-e-autonomia.md), [ADR 0007](../../docs/adr/0007-identidade-visual-e-interface.md), seção 3 de [specs/blog-tema/spec.md](../blog-tema/spec.md)
- Status: pronto para execução, tarefa a tarefa
- Branch sugerida: `fase-1a-redacao`
- Este plano não implementa a Fase 1B, o servidor MCP, o tema do blog, redes sociais, vídeo nem métricas. Não edita a spec nem as ADRs.

Commit deste arquivo, sozinho e antes de qualquer Reviewer: `docs(fase-1): adiciona o plano da redação`.

Como executar: um chat novo por tarefa, na ordem numérica. Não começar a tarefa seguinte no mesmo chat. Cada tarefa termina com `pnpm lint`, `pnpm typecheck` e `pnpm test`, mostra o resultado e para.

Ciclo completo (Domain Architect → Test Engineer → Implementer → Reviewer) só em T04, T05, T06, T16, T21, T22, T44, T45 e T47. As demais tarefas de domínio, e todas as de infra, adaptador, app, plugin e ensaio, usam um prompt único de Implementer com testes primeiro, seguido do Reviewer.

As recomendações da seção "Decisões em aberto" valem como decisão de trabalho. Se alguma resposta for diferente, a tarefa afetada para e o plano é ajustado antes do código.

Teto: cerca de 300 linhas de código de produção por tarefa. Testes não entram na conta. Se passar do teto, dividir no corte nomeado na tarefa, antes do commit, sem puxar escopo da tarefa seguinte.

A ordem sugerida na seção 15 da spec (domínio primeiro) fica substituída por este plano: a base visual da ADR 0007 vem antes de qualquer tela editorial.

## Duas entregas

**1A.1, o mínimo usável (T01–T43).** Colar um texto ou informar uma URL, extrair com o Readability, reescrever com o Claude (saída estruturada e guia de estilo semeado), checar fidelidade, similaridade e SEO, revisar lado a lado, editar, pedir nova versão, resolver alerta, descartar, aprovar e publicar agora ou agendado no WordPress de homologação. A publicação leva a posição na home e, se a pessoa anexou, uma imagem própria (alt e crédito) direto para a biblioteca de mídia do WordPress. O webhook marca a matéria como publicada. INV-01 a INV-07 no domínio. A fila existe porque, sem ela, a matéria importada não tem para onde ir. Quando o Readability falha, a matéria vai a `extraction_failed` com o pedido para colar o texto. Playwright não entra nesta entrega.

**1A.2, o restante (T44–T70).** Política de autonomia (INV-08 e INV-09, modo sombra, limite diário, pausa), caixa de aprovação PWA com web push e aprovação em lote, MinIO, imagem oficial, card gerado e a tela completa de imagem, gestão do guia de estilo, orçamento mensal de LLM, várias URLs, rascunho excepcional no WordPress, diff de versões, Playwright com Chromium, suíte `test:acceptance` com os 12 casos (o B5 entra aqui) e o piloto de uma semana.

## Fora de todas as tarefas

- `apps/mcp`, OAuth e ferramentas MCP (ADR 0005: versão 1 no fim da Fase 1, spec própria).
- Coleta, pauta, filas `sources`, `pauta`, `social`, `video`, `metrics` e coluna `vector`. `articles.story_cluster_id` nasce nulo e ninguém escreve nele.
- Tema `wordpress/aznews-theme`, `theme.json`, prazo de 12 h dos destaques e rodízio da home. O Studio só grava a posição.
- Publicar no Instagram. A legenda sai no `RewriteOutput` e aparece na revisão, sem envio.
- Newsreader no Studio. Archivo e Inter na interface; Newsreader fica no token para o blog usar depois.
- Logo horizontal e símbolo "AZ". A casca usa a logo principal já existente, em `apps/web/public/brand/` (colorida e branca, 512 px de largura, exportadas do sistema de design); a horizontal e o símbolo entram quando forem desenhados.
- WordPress de produção (`aznews.com.br`). Publicação de ensaio só na homologação.
- E-mail de digest da caixa (problema 7). A 1A.2 notifica por web push.
- MinIO, imagem oficial, card gerado e a tela completa de imagem antes da T57.
- Playwright e Chromium antes da T67.

## Portas que esta fase deixa abertas

- `checkConnection`, `createDraft` e `trashPost` não mudam de assinatura. `uploadMedia`, `publishPost`, `updatePost`, `listCategories` e `ensureTags` entram na T11; o HTTP de `uploadMedia` é a T27.
- `RecordWordpressWebhook` continua. A T42 chama `HandleCmsPublished` depois, no mesmo `handleWordpressWebhook`.
- `approvedBy` já aceita usuário ou `policy:<id>` na 1A.1. O caminho automático só é ligado na T51.
- Similaridade fica função pura. `SimilarityPort` não é criada.
- `MediaStoragePort` nasce na T57. A imagem própria da 1A.1 não passa por ela: os bytes ficam no Postgres e o `PublishToCms` manda o arquivo para o WordPress.
- O pacote de tokens não importa React, para o tema do blog ler o mesmo `tokens.json` depois.

## Vocabulário estável

Filas e jobs, como em [docs/arquitetura.md](../../docs/arquitetura.md):

| Fila | Job | Concorrência |
| --- | --- | --- |
| `extraction` | `ExtractSourceArticle` | 3 |
| `ai` | `RewriteArticle`, `CheckFidelity` | 2 |
| `cms` | `PublishToCms` (ao lado de `TestCmsConnection`) | 1 |

`TestCmsConnection` segue com `attempts: 1`. Os jobs novos nascem com 3 tentativas e backoff exponencial a partir de 1 s. O processador só deixa o BullMQ repetir erro passageiro. Erro definitivo é `UnrecoverableError` com a mensagem igual ao código, no padrão de `apps/worker/src/jobs/test-cms-connection-job.ts`.

- Passageiro (lança `Error`): DNS, conexão recusada, 429, 502, 503, 504.
- Definitivo (`UnrecoverableError`): payload inválido, job desconhecido, invariante, 4xx que não seja 429, `extraction_failed`, `rewrite_failed` depois das 2 tentativas de validação, `category_unmapped`, `upload_failed`, orçamento estourado (T63).
- Escrita no WordPress, igual à decisão D23 da Fase 0: o POST (post ou mídia) repete só quando a conexão não chega a ser estabelecida. Timeout e `ECONNRESET` viram `UnrecoverableError`. Se `wpPostId` já existe, o retry atualiza o mesmo post. Os bytes da imagem não vão no payload do job; o caso de uso lê do banco.

`jobId`: `extract:<articleId>`, `rewrite:<articleId>:<número da próxima versão>`, `publish:<articleId>`, `fidelity:<versionId>`.

Posição na home:

| Rótulo | Código | Meta `_az_home_position` |
| --- | --- | --- |
| Manchete | `lead` | `lead` |
| Destaque 2 | `highlight_2` | `highlight_2` |
| Destaque 3 | `highlight_3` | `highlight_3` |
| Nenhuma | `none` | string vazia |

O plugin só aceita esses quatro valores.

Ações novas no `audit_log` (não inventar sinônimo):

| Ação | Quando |
| --- | --- |
| `article.import` | `ImportSource` criou a matéria |
| `article.extract.completed` / `article.extract.failed` | fim da extração |
| `article.rewrite.completed` / `article.rewrite.failed` | fim da reescrita |
| `article.fidelity.checked` | `CheckFidelity` |
| `article.version.edited` / `article.version.requested` | edição humana ou pedido de nova versão |
| `article.fidelity.resolved` | issue resolvida |
| `article.approved` | aprovação humana |
| `article.publish.completed` / `article.publish.failed` | `PublishToCms` |
| `article.discarded` | descarte |
| `article.cms_published` | `HandleCmsPublished` (o `webhook.post.published` da Fase 0 continua) |
| `style_guide.publish` | T62 |
| `autonomy.pause` / `autonomy.resume` / `autonomy.policy.save` | T46 |
| `autonomy.would_publish` / `autonomy.auto_approved` | T47 |
| `llm.budget.blocked` | T63 |

`wpPostId` no domínio é `CmsPostId` (string opaca), como na Fase 0. O adaptador converte o número do WordPress.

Imagem própria na 1A.1: `origin = own`, com `alt` obrigatório quando há arquivo e `credit` opcional. Bytes em `bytea` no Postgres (`article_own_images`), até 8 MB, JPEG, PNG ou WebP. Sem MinIO e sem `media_assets`.

## Retry e segredos

Nenhum segredo entra em arquivo versionado. Chave, senha, VAPID e preço ficam no `.env`, com a variável vazia no `.env.example` na tarefa que a introduz. `tokens.json` é token de design e entra no git.

---

## 1A.1

### T01 — Pacote de tokens

- Objetivo: copiar o `tokens.json` do sistema de design para o repositório e gerar as variáveis CSS dos temas claro e escuro a partir dele.
- Tipo: [infra]
- Depende de: Fase 0 concluída. Para se o arquivo ainda não foi entregue.
- Arquivos a criar:
  - `packages/design-tokens/package.json`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.ts`
  - `packages/design-tokens/tokens.json` (cópia do arquivo entregue, sem reescrever cor)
  - `packages/design-tokens/src/css-variables.ts` e `css-variables.test.ts`
  - `packages/design-tokens/src/index.ts`
  - `packages/config/eslint.config.mjs` e o teste de fronteiras: o pacote não importa `core`, `adapters`, `db` nem `apps`
- Testes esperados:
  - deve falhar o build do teste se faltar tema claro, tema escuro, ou os papéis `primaria`, `destaque`, `perigo`, `sucesso` e `alerta`
  - deve emitir `--primary` a partir de `primaria` e não a partir de `vermelho-az`
  - deve emitir a cor de perigo a partir de `perigo`; `vermelho-az` não aparece nesse papel
  - deve emitir variáveis de destaque, sucesso e alerta nos dois temas
  - deve manter `azul-az` `#1E2BD9`, `vermelho-az` `#D7000F` e `marinho` `#0B0C3A` como estão no arquivo
- Critério de pronto: `pnpm test` passa; o pacote não depende de React, Tailwind nem Next; nenhum valor de cor é inventado no TypeScript.
- Requisitos: ADR 0007, itens 2 e 3.
- Commit sugerido: `feat(design-tokens): gera variáveis CSS a partir do tokens.json`

Corte se passar do teto: o teste de fronteiras fica num segundo commit só se o pacote em si já estiver no teto. Não antecipar a T02.

### T02 — Tailwind, shadcn/ui e temas claro e escuro

- Objetivo: o painel passar a usar Tailwind e shadcn com o tema mapeado aos tokens, e a pessoa alternar claro e escuro.
- Tipo: [app]
- Depende de: T01
- Arquivos a criar/alterar:
  - `apps/web/postcss.config.mjs`, `apps/web/components.json`, `apps/web/src/app/globals.css`
  - `apps/web/src/lib/utils.ts`
  - `apps/web/src/components/ui/button.tsx`, `input.tsx`, `label.tsx`, `dropdown-menu.tsx`, `separator.tsx`
  - `apps/web/src/components/theme-toggle.tsx` e `theme-provider.tsx`
  - `apps/web/src/app/layout.tsx` (Archivo para título, Inter para interface, via `next/font/google`)
  - `apps/web/package.json` (dependências pinadas, sem `^`)
- Testes esperados:
  - deve gerar o bloco de variáveis de `globals.css` igual à saída da T01 (teste de deriva)
  - deve marcar o documento com a classe `dark` quando a escolha é escuro
  - deve seguir o tema do sistema quando não há escolha salva
- Critério de pronto: instalação Next com `@tailwindcss/postcss` (o app usa webpack, `next build --webpack`; não usar o plugin Vite do Tailwind); `@theme inline` aponta as cores do shadcn para as variáveis da T01; `@custom-variant dark (&:is(.dark *))`; ícones Lucide; versões pinadas no dia, conferidas no registry e na documentação atual do shadcn e do Tailwind; contraste 4,5:1 do texto sobre fundo nos dois temas — se um par do `tokens.json` falhar, parar e reportar, sem escurecer cor no código; `pnpm --filter @az-news/web test` passa.
- Requisitos: ADR 0007, itens 4, 5 e 6.
- Commit sugerido: `feat(web): aplica o tema do shadcn sobre os tokens`

No dia da T02, ler a instalação manual do shadcn para Next.js antes de escrever o CSS. O catálogo inteiro não entra aqui; cada tela seguinte adiciona o componente que usar.

### T03 — Casca do app e telas da Fase 0

- Objetivo: menu lateral, cabeçalho e alternância de tema, e refazer login, Usuários e Conexões nessa casca, com o mesmo comportamento de hoje.
- Tipo: [app]
- Depende de: T02
- Arquivos a alterar:
  - `apps/web/src/app/layout.tsx`, `page.tsx`
  - `apps/web/src/components/app-shell.tsx`, `brand-tag.tsx` (etiqueta em paralelogramo, CSS)
  - `apps/web/src/app/login/page.tsx`, `login-form.tsx`
  - `apps/web/src/app/usuarios/page.tsx`, `user-form.tsx`
  - `apps/web/src/app/conexoes/page.tsx`, `connection-form.tsx`
- Testes esperados: os testes atuais de ações de Usuários, Conexões, login e health continuam passando. Nenhum teste novo de domínio.
- Critério de pronto: login fica sem menu; admin vê Usuários e Conexões; editor e sales entram e veem a home; sair e o tema ficam no cabeçalho; textos em português; status não depende só de cor; verificação no navegador (login, listar usuário, ver conexão, alternar tema, claro e escuro). As actions de servidor não mudam de contrato.
- Requisitos: ADR 0007, consequência 1; RF-01 a RF-04 da Fase 0 permanecem.
- Commit sugerido: `feat(web): refaz a casca e as telas da fase 0`

Corte se passar do teto: primeiro a casca e o login; em seguida Usuários e Conexões. Não começar a Nova matéria.

### T04 — Matéria e máquina de estados

- Objetivo: fixar `Article`, os status da spec e as transições legais, ainda sem as regras de conteúdo.
- Tipo: [domínio]
- Papel: ciclo completo.
- Depende de: a Fase 0 (`Result`, `ClockPort`). Pode andar em paralelo à T02 depois que a T01 existir. A T36 em diante espera a T03.
- Arquivos a criar:
  - `packages/core/src/domain/article-status.ts`
  - `packages/core/src/domain/article.ts`
  - `packages/core/src/domain/article.test.ts`
- Testes esperados:
  - deve nascer `queued`
  - deve seguir `queued → extracting → rewriting → in_review → approved → publishing → published`
  - deve seguir `publishing → scheduled` quando a publicação é futura
  - deve seguir `scheduled → published`
  - deve seguir `extracting → extraction_failed → extracting` e `extraction_failed → rewriting`
  - deve seguir `rewriting → rewrite_failed → rewriting` e `in_review → rewriting`
  - deve seguir `in_review → discarded` e `publishing → publish_failed → publishing`
  - deve seguir `queued → rewriting` com o evento `paste_text` (texto colado na importação, sem extração), o mesmo evento que leva `extraction_failed → rewriting`
  - deve descartar a partir de `in_review`, `extraction_failed`, `rewrite_failed` e `publish_failed`, e recusar o descarte nos demais status
  - deve recusar transição fora do diagrama, devolvendo `illegal_transition` com o status de origem e o evento
- Critério de pronto: cobertura de linhas do `core` continua no limiar de 90; sem I/O.
- Requisitos: seção 4 da spec, exceto o ramo AutoApprove.
- Commit sugerido: `feat(core): modela o estado da matéria`

Status: `queued`, `extracting`, `extraction_failed`, `rewriting`, `rewrite_failed`, `in_review`, `approved`, `publishing`, `scheduled`, `published`, `publish_failed`, `discarded`.

### T05 — Versão atual e edição humana (INV-03)

- Objetivo: só uma `ArticleVersion` é a atual, apontada por `Article.currentVersionId`; editar cria outra com `author: human` e não altera a anterior.
- Tipo: [domínio]
- Papel: ciclo completo.
- Depende de: T04
- Arquivos a criar:
  - `packages/core/src/domain/article-version.ts`
  - `packages/core/src/domain/article-version.test.ts`
- Arquivos a alterar:
  - `packages/core/src/domain/article.ts` (exporta `ArticleVersionId`; `Article` ganha `currentVersionId`, `null` na criação e copiado por `transitionArticle`)
  - `packages/core/src/domain/article.test.ts` (objetos comparados incluem `currentVersionId: null`)
  - `packages/core/src/index.ts` (reexporta o novo módulo)
- Desenho: a marca de atual é só o ponteiro na matéria; a versão não tem flag. A atual é a única versão de maior `number`. Restaurar uma versão antiga, quando existir, cria uma versão nova com o número seguinte e o conteúdo copiado, sem mover o ponteiro para trás. O conteúdo é `output: TOutput` genérico; a T07 traz `RewriteOutput` e a T16 instancia `ArticleVersion<RewriteOutput>`. Similaridade, SEO, fidelidade e `llm` entram nas T09, T10, T15 e T16. A edição recebe o `output` completo; aplicar os campos editados é da T17. `not_current` recusa salvar sobre uma versão que deixou de ser a atual (outra versão chegou enquanto o editor editava).
- Testes esperados:
  - deve nascer a primeira versão com `author: ai`, `createdBy: null` e `number` 1, com o ponteiro nela e o status intacto
  - deve apontar `currentVersionId` para a versão nova e deixar a anterior o mesmo objeto
  - deve criar a versão humana com o `output` informado, `createdBy` igual ao usuário e o número seguinte ao maior, com a matéria ainda em `in_review`
  - deve manter o texto da versão anterior byte a byte depois da edição
  - deve recusar duas versões empatadas no maior número (`tied_current`, com `number` e `versionIds`) e um ponteiro que não nomeia a única versão de maior número (`current_mismatch`, com `currentVersionId` e `latestVersionId`)
  - deve recusar edição com a matéria fora de `in_review` (`not_in_review`, com o status)
  - deve recusar edição sem versão (`no_current`)
  - deve recusar edição sobre uma versão que não é a do ponteiro (`not_current`, com `currentVersionId` e `versionId`)
  - deve preservar `currentVersionId` em `transitionArticle`
- Critério de pronto: funções puras com objetos em memória; sucesso lê o relógio uma vez, recusa não lê; entradas intactas; cobertura do `core` no limiar.
- Requisitos: INV-03.
- Commit sugerido: `feat(core): guarda uma única versão atual da matéria`

### T06 — Invariantes de aprovação e publicação (INV-01, INV-02, INV-04 a INV-07)

- Objetivo: `approveArticle` e o portão de publicação `guardPublication` aplicarem as invariantes da 1A.1.
- Tipo: [domínio]
- Papel: ciclo completo.
- Depende de: T05, T07
- Arquivos a criar:
  - `packages/core/src/domain/publish-guards.ts` e `publish-guards.test.ts`
  - `packages/core/src/domain/approve-article.ts` e `approve-article.test.ts`
- Arquivos a alterar: `article.ts` (campos `approvedBy`, `approvedAt`, `publishAt`, `featuredImage`, nulos na criação; `FeaturedImage` e `featuredImageOrigins`), `article-version.ts` (cópia dos campos), `article.test.ts`, `article-version.test.ts`, `index.ts`.
- Desenho:
  - `approveArticle` aplica INV-01, INV-02 e os checks de INV-05 a INV-07 e só então transita com `approve`. `guardPublication` exige `approved`, repete INV-05 a INV-07 na mesma ordem, transita com `start_publishing` e devolve o status do CMS. Recusa não lê o relógio nem muda a matéria; sucesso lê uma vez, dentro de `transitionArticle`. O `Result` traz o primeiro erro.
  - Ordem em `approveArticle`: `not_in_review`, `no_current`, `invalid_approved_by`, `invalid_publish_at`, `fidelity_not_checked`, `fidelity_high_unresolved`, `invalid_similarity`, `similarity_not_reviewed`, imagem, crédito exclusivo, linha Fonte:. Ordem em `guardPublication`: `not_approved`, `no_current`, `invalid_publish_at`, imagem, crédito exclusivo, linha Fonte:.
  - INV-01: `approvedBy` é `/^\S+$/` (usuário, sem prefixo `policy:`) ou `/^policy:\S+$/`; `policy:` sem id recusa. Issues entram com `resolution: fixed | confirmed_true | removed | null`; `null` é aberta. Relatório `null` recusa (`fidelity_not_checked`); lista vazia aprova; `low` e `medium` abertas aprovam.
  - INV-02: razão e limite vêm no argumento (0,15 não aparece no código); `ratio > threshold` é estrito; NaN e infinito recusam. `manuallyReviewed` é argumento da tentativa, não campo da matéria nem da versão.
  - INV-04: `resolveCmsPublishStatus(publishAt, now)` decide: ausente, passado ou igual ao relógio vira `publish`; posterior vira `future` com `date`. `approveArticle` guarda `publishAt` sem decidir. Data inválida recusa nos dois.
  - INV-05: `third_party` recusa com ou sem crédito; `official` exige crédito não vazio depois de `trim`; `own`, `stock`, `generated` e imagem ausente passam.
  - INV-06: para `exclusive_report` e `exclusive_interview`, basta o `inTextCredit` aparado estar no corpo (inclusão exata, sem normalizar caixa nem acento) ou `omittedExclusiveInfo` ter um item não vazio depois de `trim`. Os outros tipos não passam pela regra.
  - INV-07: cada linha, depois de tirar espaços à esquerda, `>`, marcador de lista, `#` e abertura de ênfase, recusa se começa por `fonte:` sem diferenciar caixa. Também vale dentro de bloco de código. `Fontes:`, `Fonte :` e `Fonte:` no meio da linha não recusam.
- Testes esperados: os do desenho do Domain Architect (publish-guards.test.ts e approve-article.test.ts), incluindo:
  - `not_approved` e `not_in_review` para cada status gerado de `articleStatuses`; `no_current` e `invalid_publish_at` nos dois
  - `publish` com `publishAt` nulo, passado e igual; `future` com data posterior
  - imagem: `third_party` com crédito; ausente; `own` com e sem crédito; `official` com crédito; `official` com `null`, `''` e `' '`; `stock` e `generated` sem crédito
  - crédito exclusivo: trecho exato no corpo; omissão não vazia; recusa com crédito ausente e lista vazia, `['']` e `[' ']`; recusa por diferença de caixa ou acento; trecho na última linha; tipos não exclusivos sem crédito
  - linha Fonte: em cada forma que recusa e que não recusa
  - `approvedBy` de usuário e de política; recusas `empty`, `policy_id_missing`, `policy_id_invalid`; `Policy:abc` gravado como veio
  - fidelidade: high aberta com medium aberta recusa (`unresolvedCount`); high com `fixed`, `confirmed_true` e `removed` aprova; só low aberta aprova; relatório `null` recusa
  - similaridade: acima do limite recusa; revisado manualmente aprova; igual ao limite aprova; 0,2 com limite 0,5 aprova; NaN e infinito recusam
  - ordem: dois erros juntos devolvem o primeiro da ordem
  - sucesso de `guardPublication` mantém `approvedBy`, `publishAt` e `featuredImage`; os quatro campos novos são copiados por `transitionArticle`, `appendAiVersion` e `editArticleVersion`
- Critério de pronto: funções puras; recusa com relógio em zero e entradas intactas; sucesso com uma leitura; cobertura do `core` no limiar.
- Requisitos: INV-01, INV-02, INV-04, INV-05, INV-06, INV-07.
- Commits, nesta ordem:
  1. `feat(core): barra a publicação fora das invariantes` — publish-guards, os quatro campos em `Article`, as cópias e os testes da T04 e da T05 atualizados.
  2. `feat(core): barra a aprovação fora das invariantes` — approve-article e o teste.

### T07 — Contratos Zod e JSON Schema

- Objetivo: ter `RewriteOutput`, `FidelityReport`, `Section` e `HomePosition` num único contrato, com JSON Schema para o Claude.
- Tipo: [domínio]
- Depende de: a Fase 0 (pacote `contracts`)
- Arquivos a criar:
  - `packages/contracts/src/rewrite-output.ts`
  - `packages/contracts/src/fidelity-report.ts`
  - `packages/contracts/src/home-position.ts`
  - `packages/contracts/src/rewrite-output.test.ts`
  - `packages/contracts/src/llm-json-schema.ts` e teste
- Testes esperados:
  - deve aceitar um `RewriteOutput` no limite mínimo (título 20, corpo 300, 4 tags)
  - deve recusar título fora de 20–90, meta fora de 80–155, slug inválido, mais de 8 tags, mais de 3 citações, citação acima de 160 caracteres
  - deve aceitar as 10 editorias da spec e recusar outra
  - deve aceitar `lead`, `highlight_2`, `highlight_3` e `none`
  - deve gerar JSON Schema a partir do Zod 4.6.7 já pinado, sem biblioteca extra
- Critério de pronto: `core` pode importar `contracts`; o schema do LLM não inclui `HomePosition` (isso é escolha do editor, não do modelo).
- Requisitos: seção 7; ADR 0003, item 1.
- Commit sugerido: `feat(contracts): valida a saída da reescrita e a posição na home`

`bodyMarkdown.min(300)` permanece. Não subir o mínimo por causa do caso B4.

### T08 — Cadeia de cópias

- Objetivo: detectar o veículo de origem no fim do texto, em função pura.
- Tipo: [domínio]
- Depende de: T04
- Arquivos: `packages/core/src/domain/copy-chain.ts` e `copy-chain.test.ts`, mais uma fixture curta em `packages/core/test/fixtures/` (texto nosso, não HTML de terceiros).
- Testes esperados: cada padrão da seção 9 (`Fonte:`, `As informações são do/da`, `Com informações do/da`, Folhapress, Estadão Conteúdo, Agência Brasil) e um texto sem cadeia, que devolve lista vazia.
- Critério de pronto: a ordem da lista é a ordem em que os veículos aparecem; o primeiro é o `realOutlet` que o prompt vai citar.
- Requisitos: seção 9, item 5; regra 6 do guia.
- Commit sugerido: `feat(core): detecta a cadeia de cópias da fonte`

### T09 — Similaridade

- Objetivo: medir a fração de palavras da versão cobertas por n-gramas de 8 palavras da fonte.
- Tipo: [domínio]
- Depende de: T07
- Arquivos: `packages/core/src/domain/similarity.ts` e `similarity.test.ts`
- Testes esperados:
  - deve normalizar caixa, acento e pontuação
  - deve excluir as citações declaradas em `directQuotes`
  - deve devolver razão 0 quando não há n-grama em comum
  - deve devolver os trechos coincidentes
  - deve comparar com o limite recebido (padrão 0,15 fica na borda, não dentro da função)
- Critério de pronto: função pura, sem rede.
- Requisitos: seção 10; ADR 0003, item 4.
- Commit sugerido: `feat(core): mede a similaridade por n-gramas`

### T10 — Relatório de SEO

- Objetivo: avisar tamanho, slug e palavra-chave, sem bloquear.
- Tipo: [domínio]
- Depende de: T07
- Arquivos: `packages/core/src/domain/seo-report.ts` e `seo-report.test.ts`
- Testes esperados:
  - deve avisar título fora de 20–90, meta fora de 80–155 e slug acima de 80
  - deve avisar slug com stopword inicial (a, o, de, da, do, e)
  - deve avisar quando a primeira tag não está no título nem nos dois primeiros parágrafos
  - deve devolver lista vazia quando tudo cabe
  - deve não produzir erro de `Result` (aviso não é falha)
- Requisitos: seção 10.
- Commit sugerido: `feat(core): monta os avisos de SEO da versão`

Nota da T07: o contrato recusa slug acima de 80; o guia de estilo recomenda até ~60. Decidir na T10 se o relatório avisa acima de 60 (aviso, nunca recusa) e, se sim, acrescentar o teste e ajustar a seção 10 da spec no mesmo commit de plano.

### T11 — Portas da redação

- Objetivo: declarar as portas que os casos de uso da 1A.1 chamam, inclusive `uploadMedia`, e estender `CmsPort` sem mudar os três métodos atuais.
- Tipo: [domínio]
- Depende de: T06, T07
- Arquivos a criar ou alterar:
  - `packages/core/src/ports/content-fetcher-port.ts`
  - `packages/core/src/ports/llm-port.ts`
  - `packages/core/src/ports/article-repository.ts`
  - `packages/core/src/ports/style-guide-repository.ts`
  - `packages/core/src/ports/html-renderer-port.ts`
  - `packages/core/src/ports/cms-port.ts` e `cms-error.ts`
  - `packages/core/test/fakes/fake-cms-port.ts`
- Testes esperados: compilação e um teste do código `upload_failed` ao lado dos códigos já existentes. Sem I/O. O fake devolve um id fixo de mídia.
- Critério de pronto: `LlmPort.rewrite` e `checkFidelity` devolvem `output: unknown` mais `usage`; quem valida com Zod é o caso de uso. `CmsPort` ganha `publishPost`, `updatePost`, `listCategories`, `ensureTags` e `uploadMedia`. `createDraft`, `trashPost` e `checkConnection` iguais. `uploadMedia` recebe bytes, nome do arquivo, `mimeType`, `alt` e `credit`, e devolve o id da mídia. Sem `MediaStoragePort` e sem `SimilarityPort`. A T27 implementa o HTTP; esta tarefa só fixa o contrato para a T22 compilar.
- Requisitos: seções 6, 8 e 11; imagem própria da 1A.1.
- Commit sugerido: `feat(core): adiciona as portas da redação`

`publishPost` recebe HTML, slug, resumo, categorias, tags, status `publish` ou `future` com data, meta description, focus keyphrase, id da matéria, URL da primeira fonte, `homePosition` e o id de mídia destacada quando houver.

### T12 — ImportSource

- Objetivo: criar a matéria a partir de uma URL ou de um texto colado, e enfileirar o job certo.
- Tipo: [domínio]
- Depende de: T04, T11
- Arquivos: `packages/core/src/application/import-source.ts`, teste, fakes.
- Testes esperados:
  - deve criar `queued` e enfileirar `ExtractSourceArticle` quando vem uma URL
  - deve normalizar a URL tirando `utm_*` e `fbclid` antes do hash
  - deve pular a extração e enfileirar `RewriteArticle` quando vem texto colado, com a fonte já salva e URL nula
  - deve recusar URL e texto juntos, e os dois vazios
  - deve recusar uma segunda URL na mesma chamada (várias URLs são a T64)
  - deve devolver `already_imported` com o id da matéria anterior e não criar outra quando o `contentHash` já existe
  - deve gravar `article.import` só quando cria
  - deve recusar sales
- Critério de pronto: admin e editor passam; fakes; sem rede.
- Requisitos: UC-01, no recorte de uma URL ou um texto.
- Commit sugerido: `feat(core): importa uma URL ou um texto colado`

### T13 — ExtractSource

- Objetivo: ler a fonte com o Readability, detectar a cadeia, guardar as imagens como metadado e seguir para a reescrita, ou falhar com a mensagem para colar o texto.
- Tipo: [domínio]
- Depende de: T08, T12
- Arquivos: `packages/core/src/application/extract-source.ts` e teste.
- Testes esperados:
  - deve salvar `SourceArticle` e transitar `extracting → rewriting` quando o leitor devolve texto
  - deve ir a `extraction_failed` com a mensagem "Não foi possível ler esta página. Cole o texto da matéria." quando o leitor falha ou devolve `insufficient_text`
  - deve receber um único leitor; não há segundo plano nesta entrega
  - deve gravar URL, alt, legenda e crédito das imagens e não pedir upload
  - deve preencher `copyChain`
  - deve gravar `article.extract.completed` ou `article.extract.failed`
- Critério de pronto: o caso de uso não escolhe biblioteca. O plano B (Playwright) é a T68.
- Requisitos: UC-02; seção 9, itens 4 e 6, no recorte de um leitor.
- Commit sugerido: `feat(core): extrai a fonte com um leitor e segue para a reescrita`

### T14 — Guia ativo e prompt de reescrita

- Objetivo: montar o prompt a partir do guia ativo, do contrato e da data em `America/Sao_Paulo`, sem chamar o modelo.
- Tipo: [domínio]
- Depende de: T07
- Arquivos: `packages/core/src/domain/style-guide.ts`, `packages/core/src/application/rewrite-prompt.ts` e testes.
- Testes esperados:
  - deve usar só a versão ativa
  - deve incluir a data de hoje no fuso de São Paulo para uma data UTC que ainda é o dia anterior lá
  - deve delimitar cada fonte em bloco com veículo, URL e data
  - deve incluir a cadeia, a instrução do editor e, na nova versão, a saída anterior
  - deve incluir o texto do guia como está, com a meta de cerca de 15 palavras na citação
  - deve deixar o prompt de fidelidade só com as fontes e a versão, sem pedido de reescrita
- Requisitos: seção 8; ADR 0003, item 2; decisão D19.
- Commit sugerido: `feat(core): monta o prompt a partir do guia de estilo ativo`

O texto do guia não é copiado para o TypeScript. A T25 grava [docs/guia-de-estilo.md](../../docs/guia-de-estilo.md) no banco. A meta de cerca de 15 palavras não vira asserção da T69.

### T15 — CheckFidelity

- Objetivo: validar o relatório de fidelidade e gravar as issues da versão.
- Tipo: [domínio]
- Depende de: T07, T11, T14
- Arquivos: `packages/core/src/application/check-fidelity.ts` e teste.
- Testes esperados:
  - deve gravar claim, severity e reason
  - deve repetir a chamada no máximo 2 vezes quando o Zod recusa, anexando o erro
  - deve falhar com `invalid_output` depois disso
  - deve gravar tokens e custo na linha de uso
  - deve gravar `article.fidelity.checked`
- Requisitos: UC-04; ADR 0003, item 3.
- Commit sugerido: `feat(core): registra o relatório de fidelidade da versão`

### T16 — RewriteArticle

- Objetivo: chamar o modelo, validar a saída, medir similaridade, checar fidelidade e gravar a versão current.
- Tipo: [domínio]
- Papel: ciclo completo.
- Depende de: T09, T10, T13, T15
- Arquivos: `packages/core/src/application/rewrite-article.ts` e teste. O prompt fica na T14.
- Testes esperados:
  - deve validar `RewriteOutput` no caso de uso, com até 2 novas tentativas e `validationError` no prompt
  - deve ir a `rewrite_failed` depois das tentativas
  - deve pedir uma reescrita automática quando a similaridade passa do limite, com o pedido de reescrever os trechos, uma vez só
  - deve gravar a versão mesmo assim se a segunda também passar do limite, com o alerta para a revisão
  - deve chamar `CheckFidelity` e transitar `rewriting → in_review` quando a versão é válida
  - deve gravar modelo, versão do guia, tokens e custo na versão
  - deve gravar `article.rewrite.completed` ou `article.rewrite.failed`
- Critério de pronto: o limite chega por argumento (`SIMILARITY_THRESHOLD`, padrão 0,15); sem SDK.
- Requisitos: UC-03; seções 8 e 10.
- Commit sugerido: `feat(core): reescreve a matéria e abre a revisão`

Corte se passar do teto: a política de "uma nova tentativa por similaridade" sai para `rewrite-similarity.ts` no mesmo comportamento, antes do commit.

### T17 — EditVersion

- Objetivo: salvar a edição humana, recalcular similaridade e SEO, e deixar a fidelidade para um pedido explícito.
- Tipo: [domínio]
- Depende de: T05, T09, T10
- Arquivos: `packages/core/src/application/edit-version.ts` e teste.
- Testes esperados:
  - deve criar versão `author: human` com o `userId`
  - deve recalcular similaridade e SEO
  - deve copiar a fidelidade anterior como pendente de nova checagem, sem chamar o LLM
  - deve manter a lista de issues copiada (nunca `null`), porque relatório `null` bloqueia a aprovação com `fidelity_not_checked` (T06)
  - deve recusar sales e matéria fora de `in_review`
  - deve gravar `article.version.edited`
- Requisitos: UC-05.
- Commit sugerido: `feat(core): grava a edição humana como versão nova`

### T18 — RequestNewVersion

- Objetivo: voltar a matéria para `rewriting` com a instrução no prompt.
- Tipo: [domínio]
- Depende de: T04, T16
- Arquivos: `packages/core/src/application/request-new-version.ts` e teste.
- Testes esperados:
  - deve exigir instrução não vazia
  - deve enfileirar `RewriteArticle` com `jobId` da próxima versão
  - deve gravar `article.version.requested`
  - deve recusar fora de `in_review`
- Requisitos: UC-06.
- Commit sugerido: `feat(core): pede uma nova versão com instrução`

### T19 — ResolveFidelityIssue

- Objetivo: marcar a issue como `fixed`, `confirmed_true` ou `removed`.
- Tipo: [domínio]
- Depende de: T06, T15
- Arquivos: `packages/core/src/application/resolve-fidelity-issue.ts` e teste.
- Testes esperados:
  - deve gravar resolução, `resolvedBy` e a data do relógio
  - deve deixar `approve()` passar quando a última issue `high` foi resolvida
  - deve recusar resolução duplicada e autor sales
  - deve gravar `article.fidelity.resolved` e não gravar quando recusa
- Requisitos: UC-07; INV-01.
- Commit sugerido: `feat(core): resolve um alerta de fidelidade`

### T20 — DiscardArticle

- Objetivo: encerrar a matéria em `discarded`.
- Tipo: [domínio]
- Depende de: T04
- Arquivos: `packages/core/src/application/discard-article.ts` e teste.
- Testes esperados:
  - deve descartar a partir de `in_review`, `extraction_failed`, `rewrite_failed` e `publish_failed`
  - deve recusar descartar `published`, `publishing` e `scheduled`
  - deve guardar o motivo opcional e gravar `article.discarded`
- Requisitos: UC-14.
- Commit sugerido: `feat(core): descarta a matéria`

### T21 — ApproveAndPublish

- Objetivo: aplicar INV-01 a INV-07, gravar aprovador, horário, posição na home e a imagem própria opcional, e enfileirar a publicação.
- Tipo: [domínio]
- Papel: ciclo completo.
- Depende de: T06, T11
- Arquivos: `packages/core/src/application/approve-and-publish.ts` e teste.
- Testes esperados:
  - deve aprovar com `approvedBy` igual ao usuário e enfileirar `PublishToCms`
  - deve aceitar `publishAt` futuro e seguir para o ramo `future`
  - deve tratar `publishAt` ausente ou no passado como publicar agora
  - deve gravar `lead`, `highlight_2`, `highlight_3` ou `none`
  - deve guardar imagem `own` com alt e crédito quando o arquivo vem na entrada, e os bytes no repositório, fora do payload do job
  - deve aprovar sem imagem
  - deve recusar arquivo sem alt, tipo fora de JPEG/PNG/WebP, ou acima de 8 MB
  - deve recusar `third_party`
  - deve recusar cada invariante da T06 com o código correspondente
  - deve recusar sales
  - deve gravar `article.approved` só no sucesso
  - deve usar `jobId` `publish:<articleId>`
- Critério de pronto: este caso de uso não consulta política de autonomia e não chama o WordPress.
- Requisitos: UC-08; posição na home da spec do blog, seção 3; imagem própria da 1A.1.
- Commit sugerido: `feat(core): aprova a matéria e enfileira a publicação`

### T22 — PublishToCms

- Objetivo: transformar a versão aprovada em post `publish` ou `future`, com categoria, tags, Yoast, a meta da posição e a imagem própria quando houver.
- Tipo: [domínio]
- Papel: ciclo completo.
- Depende de: T11, T21
- Arquivos: `packages/core/src/application/publish-to-cms.ts` e teste.
- Testes esperados:
  - deve pedir HTML ao `HtmlRendererPort` e não concatenar markdown no post
  - deve enviar `publish` ou `future` com `date` em UTC
  - deve mapear a editoria pela tabela de categorias e falhar com `category_unmapped` se faltar
  - deve pedir `ensureTags` com os nomes da versão
  - deve enviar meta description, focus keyphrase (primeira tag), id da matéria, URL da primeira fonte e a posição
  - deve chamar `uploadMedia` com os bytes, o alt e o crédito, e mandar o id retornado como mídia destacada, quando a origem é `own`
  - deve não chamar `uploadMedia` quando não há imagem
  - deve não enviar mídia `third_party`, `official`, `stock` nem `generated` (esses caminhos são a T61)
  - deve atualizar quando `wpPostId` já existe, em vez de criar outro
  - deve transitar para `published` quando a resposta é `publish`, e para `scheduled` quando é `future`
  - deve gravar `article.publish.completed` ou `article.publish.failed`
  - deve devolver `upload_failed` sem criar um segundo post quando a mídia é recusada
  - deve apagar os bytes de `article_own_images` depois que o WordPress confirma a mídia, guardando o id da mídia, o alt e o crédito (o banco não acumula imagens já publicadas)
- Requisitos: UC-09; INV-04; INV-05; imagem própria da 1A.1.
- Commit sugerido: `feat(core): publica a matéria aprovada no WordPress`


Nota da T06: o retry (`publish_failed → publishing`) não passa por `guardPublication`; use `resolveCmsPublishStatus` para decidir `publish` ou `future` também nesse caminho.

### T23 — HandleCmsPublished

- Objetivo: o webhook levar `scheduled` a `published` e preencher a URL, sem substituir o registro da Fase 0.
- Tipo: [domínio]
- Depende de: T04, T22
- Arquivos: `packages/core/src/application/handle-cms-published.ts` e teste.
- Testes esperados:
  - deve passar `scheduled → published` e gravar `publishedUrl` quando o `postId` é o da matéria
  - deve ser idempotente se a matéria já está `published`
  - deve gravar `article.cms_published` com target nulo quando nenhuma matéria tem esse post e não criar matéria
  - deve não mexer em matéria `discarded`
- Requisitos: UC-10.
- Commit sugerido: `feat(core): marca a matéria publicada quando o webhook chega`

### T24 — Schema das tabelas da 1A.1

- Objetivo: versionar a migração de fontes, matérias, versões, fidelidade, guia, uso de LLM, mapa de editorias e a imagem própria.
- Tipo: [infra]
- Depende de: T11
- Arquivos: `packages/db/src/schema/editorial.ts`, teste ao lado, SQL em `packages/db/drizzle/`.
- Testes esperados:
  - deve declarar `source_articles`, `articles`, `article_sources`, `article_versions`, `fidelity_issues`, `style_guides`, `llm_usage`, `section_category_map`, `article_own_images`
  - deve guardar `output`, `similarity`, `seo`, `fidelity` e `llm` em JSONB
  - deve ter `articles.home_position` restrito aos quatro valores, default `none`
  - deve ter `articles.story_cluster_id` nulo, sem tabela de pauta
  - deve ter `article_versions.checklist_checked` atualizável, separado do JSON de saída
  - deve guardar os bytes da imagem própria, o alt, o crédito e o mime em `article_own_images`, uma linha por matéria
  - deve não criar `autonomy_policies`, `automation_state`, `approval_events`, `push_subscriptions`, `media_assets` nem coluna de S3
- Critério de pronto: migração SQL commitada; teste em PGlite, sem Postgres no ar; datas `timestamptz`.
- Requisitos: seção 13, no recorte da 1A.1; imagem própria.
- Commit sugerido: `feat(db): cria as tabelas da redação`

### T25 — Semente do guia e variáveis de ambiente

- Objetivo: gravar a v1 do guia a partir do markdown do repositório e documentar as variáveis novas, vazias.
- Tipo: [infra]
- Depende de: T14, T24
- Arquivos: `packages/db/src/seed-style-guide.ts` e teste; `.env.example`
- Testes esperados:
  - deve inserir uma versão ativa com o texto de `docs/guia-de-estilo.md`
  - deve não criar outra na segunda execução
  - deve recusar semear se o arquivo estiver vazio
- Critério de pronto: `.env.example` ganha `ANTHROPIC_API_KEY=`, `LLM_MODEL=`, `LLM_PRICE_INPUT_PER_MTOK=`, `LLM_PRICE_OUTPUT_PER_MTOK=`, `SIMILARITY_THRESHOLD=0.15`. Sem valor de chave. `LLM_MONTHLY_BUDGET_USD` espera a T63.
- Requisitos: ADR 0003, item 2; NFR de segredos.
- Commit sugerido: `feat(db): semeia a primeira versão do guia de estilo`

### T26 — ReadabilityFetcher

- Objetivo: extrair título, texto, data, autor e imagens com User-Agent identificado.
- Tipo: [adaptador]
- Depende de: T11
- Arquivos: `packages/adapters/src/extraction/readability-fetcher.ts` e teste com msw.
- Testes esperados:
  - deve ler o artigo, `og:*`, `article:published_time` e JSON-LD `NewsArticle`
  - deve devolver `insufficient_text` abaixo de 400 caracteres ou com aviso de JavaScript
  - deve enviar `AZNewsStudio/1.0 (+https://aznews.com.br)` e estourar em 15 s
  - deve falhar com `unreachable` sem resposta e não repetir HTTP 4xx
  - deve repetir no máximo 3 vezes em DNS ou conexão recusada
- Critério de pronto: a suíte padrão não abre socket; credencial nenhuma dentro da classe. `insufficient_text` na 1A.1 encerra em `extraction_failed` (T13); o Playwright que aproveita esse código é a T68.
- Requisitos: seção 9, itens 1 a 3.
- Commit sugerido: `feat(adapters): extrai a matéria com Readability`

### T27 — uploadMedia no WordPress

- Objetivo: enviar a imagem própria para a biblioteca de mídia do WordPress, sem MinIO e sem S3.
- Tipo: [adaptador]
- Depende de: T11
- Arquivos a alterar:
  - `packages/adapters/src/cms/wordpress-rest-cms.ts`
  - `packages/adapters/src/cms/wordpress-rest-cms.test.ts`
- Testes esperados (msw, sem rede):
  - deve fazer `POST /wp/v2/media` com o corpo binário, o nome do arquivo e `Authorization` Basic
  - deve enviar `alt_text` e `caption` com o crédito
  - deve devolver o id numérico do WordPress como `CmsPostId` string
  - deve devolver `upload_failed` em 4xx ou 5xx, sem repetir o POST
  - deve repetir o POST só em DNS ou conexão recusada, no máximo 3 vezes
  - deve devolver erro definitivo em timeout, sem segundo POST
  - deve não abrir cliente S3, MinIO nem caminho de disco fora do buffer recebido
  - os testes de `createDraft`, `trashPost` e `checkConnection` continuam iguais
- Critério de pronto: nenhum tipo do HTTP vaza no `index`; a classe não lê `process.env`.
- Requisitos: imagem própria da 1A.1; INV-05 para a origem `own`.
- Commit sugerido: `feat(adapters): envia a imagem própria para a biblioteca do WordPress`

### T28 — ClaudeLlm

- Objetivo: chamar a API do Claude com o JSON Schema da T07 e devolver saída bruta mais uso.
- Tipo: [adaptador]
- Depende de: T11, T07
- Arquivos: `packages/adapters/src/llm/claude-llm.ts` e teste com cliente injetado.
- Testes esperados:
  - deve pedir tool use com o schema recebido, sem validar o JSON no adaptador
  - deve devolver tokens de entrada e saída
  - deve repetir até 3 vezes em rede, 429 e 5xx
  - deve devolver `unavailable` depois disso
  - deve usar o modelo e o timeout de 90 s vindos do construtor
  - deve não ler `process.env`
- Critério de pronto: nenhum tipo do SDK sai no `index`; teste sem chave real. Versão de `@anthropic-ai/sdk` pinada no dia, depois da documentação atual.
- Requisitos: seção 8; ADR 0003.
- Commit sugerido: `feat(adapters): chama o Claude com saída em JSON Schema`

### T29 — HTML seguro

- Objetivo: converter o markdown da versão em HTML com lista branca de tags.
- Tipo: [adaptador]
- Depende de: T11
- Arquivos: `packages/adapters/src/html/marked-html-renderer.ts` e teste.
- Testes esperados:
  - deve converter parágrafo, lista, negrito e `###`
  - deve remover `script`, `iframe` e `on*`
  - deve manter link com `http` e `https` e tirar `javascript:`
- Critério de pronto: `marked` e `sanitize-html` ficam neste pacote; o `core` só vê a porta. Versões pinadas no dia.
- Requisitos: seção 11.
- Commit sugerido: `feat(adapters): converte o markdown da matéria em HTML seguro`

### T30 — Repositórios Postgres da redação

- Objetivo: persistir matéria, fonte, versão, fidelidade, guia, uso, mapa de editorias e a imagem própria.
- Tipo: [adaptador]
- Depende de: T12, T24
- Arquivos: `packages/adapters/src/persistence/postgres-article-repository.ts`, `postgres-style-guide-repository.ts` e testes em PGlite.
- Testes esperados:
  - deve gravar e reler a versão current
  - deve achar matéria pelo hash da fonte
  - deve atualizar `checklist_checked` sem mudar o JSON de saída
  - deve guardar `occurred_at` de uso em UTC
  - deve ler só o guia ativo
  - deve gravar e reler os bytes, o alt e o crédito da imagem própria
- Critério de pronto: Drizzle injetado como `PgDatabase`, no padrão da Fase 0; `core` não importa este pacote.
- Requisitos: seção 13; imagem própria.
- Commit sugerido: `feat(adapters): persiste matérias e versões no Postgres`

### T31 — WordPressRestCms publica e atualiza

- Objetivo: criar ou atualizar o post com status, tags, categorias, metas e o id da mídia destacada.
- Tipo: [adaptador]
- Depende de: T11, T27
- Arquivos: `packages/adapters/src/cms/wordpress-rest-cms.ts` e o teste msw existente.
- Testes esperados:
  - deve criar com `status: publish` e com `status: future` mais `date`
  - deve fazer `POST /wp/v2/posts/:id` quando recebe id existente
  - deve enviar `_yoast_wpseo_metadesc`, `_yoast_wpseo_focuskw`, `_az_studio_article_id`, `_az_studio_source_url` e `_az_home_position`
  - deve enviar `featured_media` quando recebe o id da T27, e omitir o campo quando não recebe
  - deve buscar tag por nome e criar se faltar
  - deve listar categorias
  - deve repetir o POST do post só em DNS ou conexão recusada, no máximo 3 vezes
  - deve devolver erro definitivo em 4xx e em timeout, sem segundo POST
  - os testes de `createDraft`, `trashPost`, `checkConnection` e `uploadMedia` continuam iguais
- Requisitos: seção 11; imagem própria; RF-04 da Fase 0 intacto.
- Commit sugerido: `feat(adapters): publica e atualiza o post no WordPress`

### T32 — Meta da posição no AZ Bridge, versão 1.1.0

- Objetivo: o WordPress aceitar `_az_home_position` na REST e o health passar a anunciar `1.1.0`.
- Tipo: [plugin-php]
- Depende de: o plugin da Fase 0
- Arquivos a alterar:
  - `wordpress/az-bridge/az-bridge.php` (cabeçalho `Version` e `AZ_BRIDGE_VERSION`)
  - `wordpress/az-bridge/readme.txt` (`Stable tag`)
  - `packages/adapters/src/cms/wordpress-rest-cms.test.ts` (a constante `BRIDGE_VERSION`, hoje `1.0.0`)
  - `apps/web/src/app/conexoes/actions.test.ts` (os fixtures que usam `bridgeVersion: '1.0.0'` como versão conectada; os casos de versão nula, "indisponível" e "—" permanecem)
- Verificação: `php -l`; `GET /wp-json/az-bridge/v1/health` devolve `{ "version": "1.1.0" }`.
- Critério de pronto: meta `string`, `show_in_rest`, `auth_callback` de `edit_posts`; sanitização só permite `lead`, `highlight_2`, `highlight_3` e vazio; o webhook e os metas atuais continuam. A spec da Fase 0 ainda cita `1.0.0` e este plano não a edita; o código e os testes do Studio passam a esperar `1.1.0`.
- Requisitos: spec do blog, seção 3, o lado WordPress do campo.
- Commit sugerido: `feat(az-bridge): registra a posição na home e sobe a versão para 1.1.0`

### T33 — Worker de extração

- Objetivo: consumir `ExtractSourceArticle` no processo que já existe, com um leitor só, o Readability.
- Tipo: [app]
- Depende de: T13, T26, T30
- Arquivos: `apps/worker/src/jobs/extract-source-job.ts` e teste; `packages/adapters/src/queue/job-options.ts`; `apps/worker/src/container.ts`. O `Dockerfile.worker` não ganha Chromium aqui.
- Testes esperados:
  - deve chamar `ExtractSource` uma vez, com o leitor Readability
  - deve concluir quando o caso de uso devolve ok
  - deve lançar `Error` quando o código é `unavailable`
  - deve lançar `UnrecoverableError` em `extraction_failed` e em payload inválido
  - deve fixar a fila `extraction` com concorrência 3 e 3 tentativas
  - o log não contém chave nem senha
  - o teste não menciona Playwright
- Critério de pronto: um processo só, o heartbeat da Fase 0 permanece; `pnpm test` não sobe browser.
- Requisitos: seção 9; arquitetura, fila `extraction`.
- Commit sugerido: `feat(worker): extrai a fonte na fila extraction`

### T34 — Worker de reescrita e fidelidade

- Objetivo: consumir `RewriteArticle` e `CheckFidelity` na fila `ai`.
- Tipo: [app]
- Depende de: T15, T16, T28, T30
- Arquivos: `apps/worker/src/jobs/rewrite-article-job.ts`, `check-fidelity-job.ts` e testes; `job-options.ts`; `container.ts`.
- Testes esperados:
  - deve concluir quando o caso de uso devolve ok
  - deve lançar `Error` em `unavailable`
  - deve lançar `UnrecoverableError` em `invalid_output` e `rewrite_failed`
  - deve fixar concorrência 2
  - o custo sai no log como número; a chave não sai
- Requisitos: seção 8; fila `ai`.
- Commit sugerido: `feat(worker): reescreve e checa fidelidade na fila ai`

### T35 — Worker de publicação

- Objetivo: consumir `PublishToCms` na fila `cms`, ao lado do teste de conexão.
- Tipo: [app]
- Depende de: T22, T27, T29, T31
- Arquivos: `apps/worker/src/jobs/publish-to-cms-job.ts` e teste; generalizar o processador para não tratar todo job desconhecido como o teste.
- Testes esperados:
  - deve publicar quando o caso de uso devolve ok
  - deve lançar `UnrecoverableError` em `category_unmapped`, `upload_failed`, invariante e erro HTTP definitivo
  - deve lançar `Error` só no código passageiro (`unreachable` na mídia ou no post)
  - deve manter `TestCmsConnection` com uma tentativa e `UnrecoverableError` em qualquer erro daquele job
  - deve fixar `PublishToCms` com 3 tentativas na fila de concorrência 1
- Requisitos: UC-09; regra de retry da Fase 0 para o job antigo.
- Commit sugerido: `feat(worker): publica a matéria na fila cms`

### T36 — Nova matéria

- Objetivo: o editor cola um texto ou informa uma URL, com editoria e orientação opcionais.
- Tipo: [app]
- Depende de: T03, T12, T30, T33
- Arquivos: `apps/web/src/app/materias/nova/page.tsx`, `actions.ts`, `actions.test.ts`
- Testes esperados:
  - deve recusar sales
  - deve chamar `ImportSource` com uma URL ou com o texto, nunca os dois
  - deve mostrar em português o aviso `already_imported` com link para a matéria anterior
  - deve mostrar o erro de domínio sem criar matéria
- Critério de pronto: admin e editor veem o item no menu; a action usa o autor da sessão (papel lido do banco); verificação no navegador.
- Requisitos: UC-01; tela "Nova matéria".
- Commit sugerido: `feat(web): importa uma matéria por URL ou texto`

### T37 — Fila

- Objetivo: listar as matérias por status, com filtros, para admin, editor e sales.
- Tipo: [app]
- Depende de: T30, T36
- Arquivos: `apps/web/src/app/fila/page.tsx`, consulta no repositório se ainda não houver `list`.
- Testes esperados:
  - deve listar status, título, editoria e atualização
  - deve filtrar minhas, hoje (calendário em `America/Sao_Paulo`) e aguardando revisão (`in_review`)
  - deve incluir sales
  - a home autenticada passa a abrir a fila
- Critério de pronto: a página pede de novo a cada 5 s; textos em português; verificação no navegador com a lista vazia e com uma matéria.
- Requisitos: tela "Fila"; permissão "ver fila" para sales.
- Commit sugerido: `feat(web): lista a fila de matérias`

Se `list` no repositório passar do teto, ele é um commit de adaptador imediatamente antes desta tela.

### T38 — Revisão lado a lado

- Objetivo: mostrar a fonte e os campos editáveis da versão, e oferecer salvar, pedir nova versão e descartar.
- Tipo: [app]
- Depende de: T17, T18, T20, T37
- Arquivos: `apps/web/src/app/materias/[id]/page.tsx`, `actions.ts`, `actions.test.ts`, componentes da coluna.
- Testes esperados:
  - deve recusar sales nas actions de escrita e permitir a leitura
  - deve chamar `EditVersion` com os campos editados
  - deve chamar `RequestNewVersion` com a instrução
  - deve chamar `DiscardArticle`
  - deve mostrar veículo, data, cadeia, imagens (metadado), nota do editor, checklist e legenda do Instagram
- Critério de pronto: colunas empilhadas em viewport estreito; verificação no navegador nas duas larguras. Diff de versões fica na T66. A imagem própria não mora nesta tela; ela entra no dialog da T40.
- Requisitos: tela "Revisão", menos o painel de alertas (T39) e o botão de publicar (T40).
- Commit sugerido: `feat(web): revisa a matéria ao lado da fonte`

Corte se passar do teto: a página de leitura primeiro; as três actions no commit seguinte.

### T39 — Alertas, checklist e nova checagem de fidelidade

- Objetivo: resolver fidelidade, ver similaridade e SEO, e pedir outra checagem depois de editar.
- Tipo: [app]
- Depende de: T15, T19, T34, T38
- Arquivos: componentes do painel em `apps/web/src/app/materias/[id]/` e actions.
- Testes esperados:
  - deve chamar `ResolveFidelityIssue` com `fixed`, `confirmed_true` e `removed`
  - deve enfileirar `CheckFidelity` sob demanda
  - deve mostrar trechos de similaridade e avisos de SEO
  - deve gravar `checklist_checked` sem criar versão
  - deve explicar em português por que a aprovação está bloqueada
- Critério de pronto: alerta `high` não usa só a cor vermelha; verificação no navegador.
- Requisitos: UC-05 (fidelidade sob demanda), UC-07; tela "Revisão", painel de alertas.
- Commit sugerido: `feat(web): mostra os alertas da revisão e permite resolvê-los`

### T40 — Aprovar e publicar, com posição na home e imagem própria

- Objetivo: o editor publica agora ou agenda, escolhe a posição na home e pode anexar uma imagem própria com texto alternativo e crédito.
- Tipo: [app]
- Depende de: T21, T27, T35, T39
- Arquivos: dialog em `apps/web/src/app/materias/[id]/publish-dialog.tsx` e action.
- Testes esperados:
  - deve enviar `publishAt` em UTC a partir do horário escolhido em `America/Sao_Paulo`
  - deve enviar `none` quando a pessoa escolhe Nenhuma
  - deve enviar o arquivo, o alt e o crédito para `ApproveAndPublish` quando a imagem vem preenchida
  - deve publicar sem imagem quando o campo fica vazio
  - deve recusar arquivo sem alt e mostrar o erro em português
  - deve recusar sales
  - deve mostrar o erro da invariante e não dizer que publicou
  - deve mostrar a URL quando o status chega a `published`
- Critério de pronto: o campo de imagem é opcional; não há escolha de imagem oficial nem botão de card (T60). O limite de corpo das Server Actions do Next (1 MB por padrão) sobe para caber o arquivo de até 8 MB (`serverActions.bodySizeLimit` no `next.config.ts`), e o arquivo acima do limite volta com mensagem em português, não com erro genérico. Verificação no navegador do dialog, com arquivo e sem arquivo. A publicação real na homologação é a T43.
- Requisitos: UC-08; spec do blog, seção 3; imagem própria da 1A.1.
- Commit sugerido: `feat(web): aprova e publica com posição na home e imagem própria`

### T41 — Mapa de editorias em Conexões

- Objetivo: o admin associa cada editoria a uma categoria do WordPress.
- Tipo: [app]
- Depende de: T03, T30, T31
- Arquivos: `apps/web/src/app/conexoes/page.tsx`, actions e teste.
- Testes esperados:
  - deve recusar quem não é admin
  - deve listar categorias vindas de `listCategories`
  - deve gravar o par editoria → id
  - deve manter o botão "Testar conexão" como está
- Critério de pronto: editoria sem par continua salva como falta, e a T22 falha com mensagem clara; verificação no navegador.
- Requisitos: seção 11, mapa de categorias; tela "Conexões".
- Commit sugerido: `feat(web): mapeia editorias para categorias do WordPress`

### T42 — Webhook chama HandleCmsPublished

- Objetivo: depois de gravar o audit log da Fase 0, atualizar a matéria.
- Tipo: [app]
- Depende de: T23, T30
- Arquivos: `apps/web/src/app/api/webhooks/wordpress/handle-wordpress-webhook.ts` e o teste.
- Testes esperados:
  - os casos atuais de 401, 400, 413, 204 e 500 continuam
  - deve chamar `HandleCmsPublished` só depois do audit log com sucesso
  - deve responder 500 se o handle falha, para o WordPress poder repetir
  - deve responder 204 na repetição quando a matéria já está `published`
  - a assinatura continua sobre o corpo cru
- Requisitos: UC-10; RF-05 da Fase 0.
- Commit sugerido: `feat(web): atualiza a matéria quando o WordPress avisa a publicação`

### T43 — Ensaio da 1A.1 na homologação

- Objetivo: percorrer o mínimo usável no WordPress de homologação.
- Tipo: manual, sem código
- Depende de: T32, T36, T40, T41, T42, e das contas da seção própria
- Verificação (a pessoa executa):
  1. Plugin `1.1.0` na homologação. O health devolve `1.1.0` e `_az_home_position` aparece na REST.
  2. Guia semeado, mapa de editorias preenchido, `SIMILARITY_THRESHOLD` definido.
  3. Colar um texto curto, revisar, editar, pedir nova versão, aprovar com Nenhuma e sem imagem, e ver o post publicado, com Yoast, categoria, tags e slug, sem abrir o painel para publicar.
  4. Agendar uma matéria e ver `scheduled`; no horário, o webhook leva a `published` e a URL aparece no Studio.
  5. Aprovar com Manchete e ler `_az_home_position=lead` no post.
  6. Aprovar outra matéria com imagem própria, alt e crédito. O post tem mídia destacada na biblioteca do WordPress, com esse alt e o crédito na legenda. Nenhuma imagem foi parar em MinIO.
  7. Uma URL que o Readability não lê vai a `extraction_failed` com a mensagem para colar o texto. Não há tentativa com Playwright.
  8. Reimportar a mesma URL mostra a matéria anterior e não cria outra.
  9. Sales vê a fila e não vê os botões de aprovar, importar e conexões.
- Critério de pronto: os nove passos anotados. Sem commit obrigatório.
- Commit sugerido: nenhum.

---

## 1A.2

### T44 — Nível de autonomia (INV-09)

- Objetivo: calcular o nível mais restritivo, com Política sempre fora de `auto`, e alerta `high` forçando `full_review`.
- Tipo: [domínio]
- Papel: ciclo completo.
- Depende de: T06
- Arquivos: `packages/core/src/domain/autonomy-policy.ts` e teste.
- Testes esperados:
  - deve escolher o nível mais restritivo entre as regras que casam (`full_review` vence `one_tap`, que vence `auto`)
  - deve casar tipo de fonte, parceira, editoria e `originType`
  - deve forçar `full_review` com issue `high` aberta
  - deve nunca devolver `auto` para a editoria Política
  - deve devolver `one_tap` quando nenhuma regra casa
- Requisitos: INV-09; ADR 0004, seção 2.
- Commit sugerido: `feat(core): calcula o nível de autonomia mais restritivo`

O padrão "nenhuma regra" não está na spec. A recomendação acima é a decisão de trabalho (problema 4).

### T45 — Portão da publicação automática (INV-08)

- Objetivo: `auto` só publica se todas as salvaguardas passarem; senão explica qual falhou.
- Tipo: [domínio]
- Papel: ciclo completo.
- Depende de: T44
- Arquivos: `packages/core/src/domain/auto-approve-guard.ts` e teste.
- Testes esperados: uma falha para cada cláusula da INV-08 (nível diferente de `auto`, issue de qualquer severidade aberta, similaridade acima do limite, imagem destacada ausente ou `third_party`, automação pausada, limite diário atingido, regra em sombra). E um caso em que todas passam, inclusive com imagem `own` gravada na 1A.1.
- Requisitos: INV-08.
- Commit sugerido: `feat(core): aplica as salvaguardas da publicação automática`

Imagem válida na INV-08: `own`, `official` com crédito, `stock` ou `generated`. A aprovação humana continua podendo seguir sem imagem.

### T46 — Pausa e regras

- Objetivo: pausar e retomar a automação, e gravar o CRUD das regras.
- Tipo: [domínio]
- Depende de: T44
- Arquivos: `packages/core/src/application/pause-automation.ts`, `manage-autonomy-policies.ts` e testes.
- Testes esperados:
  - deve pausar com `until` opcional e retomar
  - deve recusar editor e sales
  - deve exigir admin
  - deve gravar regra com nível e modo sombra
  - deve recusar regra `auto` cuja condição inclui a editoria Política
  - deve gravar `autonomy.pause`, `autonomy.resume` e `autonomy.policy.save`
  - a primeira semana em sombra é um campo da regra (`shadowUntil`), gravado na criação de uma regra `auto`
- Requisitos: UC-15, UC-16; ADR 0004, seção 3.
- Commit sugerido: `feat(core): pausa a automação e grava as regras de autonomia`

### T47 — EvaluateAutonomy

- Objetivo: depois das checagens, publicar sozinho, registrar "publicaria" ou mandar para a caixa.
- Tipo: [domínio]
- Papel: ciclo completo.
- Depende de: T21, T45, T46
- Arquivos: `packages/core/src/application/evaluate-autonomy.ts` e teste.
- Testes esperados:
  - deve chamar o mesmo portão da T21 com `approvedBy = policy:<id>` quando INV-08 passa, e enfileirar `PublishToCms`
  - deve gravar `autonomy.would_publish` e deixar `in_review` com nível `one_tap` quando a regra está em sombra
  - deve deixar `one_tap` ou `full_review` na caixa quando não é `auto`
  - deve contar a publicação do dia no fuso `America/Sao_Paulo`
  - deve gravar `autonomy.auto_approved`
- Requisitos: UC-12; INV-08; INV-09.
- Commit sugerido: `feat(core): decide se a matéria publica sozinha`

### T48 — BatchApprove

- Objetivo: aprovar até 20 matérias e devolver, uma a uma, o motivo de quem falhou.
- Tipo: [domínio]
- Depende de: T21
- Arquivos: `packages/core/src/application/batch-approve.ts` e teste.
- Testes esperados:
  - deve aprovar 4 e recusar 1, com o código da invariante do quinto
  - deve recusar a chamada inteira acima de 20 ids
  - deve continuar depois de uma recusa
  - deve recusar sales
  - deve gravar `article.approved` só nos que passaram
- Requisitos: UC-13; critério do lote de 5.
- Commit sugerido: `feat(core): aprova matérias em lote e explica as recusas`

O lote da T48 não envia arquivo de imagem. Quem precisa de imagem própria passa pelo dialog da T40.

### T49 — Tabelas de autonomia, aprovação, push e mídia

- Objetivo: a migração do que a 1A.1 deixou de fora.
- Tipo: [infra]
- Depende de: T24
- Arquivos: schema e SQL.
- Testes esperados:
  - deve criar `autonomy_policies`, `automation_state`, `approval_events`, `push_subscriptions`, `media_assets`
  - deve guardar a pausa, a contagem diária e o modo sombra
  - `media_assets.origin` restrito a `own`, `official`, `stock`, `generated`, `third_party`
  - deve não apagar `article_own_images`
- Requisitos: seção 13.
- Commit sugerido: `feat(db): cria tabelas de autonomia, push e mídia`

### T50 — Repositórios da 1A.2

- Objetivo: persistir regra, pausa, evento de aprovação, inscrição de push e asset.
- Tipo: [adaptador]
- Depende de: T46, T49
- Arquivos: repositórios Postgres e testes PGlite.
- Testes esperados: CRUD da regra, pausa com `until`, contagem do dia, append de `approval_events`, inscrição de push por usuário, asset com crédito e `storage_key`.
- Commit sugerido: `feat(adapters): persiste autonomia, push e mídia`

### T51 — O worker aplica a política depois da reescrita

- Objetivo: `RewriteArticle` bem-sucedido chama `EvaluateAutonomy` antes de ficar parado em `in_review`.
- Tipo: [app]
- Depende de: T34, T47, T50
- Arquivos: o job da T34 e o caso de uso, se a chamada ainda não estiver nele.
- Testes esperados:
  - deve enfileirar `PublishToCms` quando a política devolve auto
  - deve não enfileirar em sombra, e gravar o evento
  - deve deixar a matéria na caixa quando o nível é `one_tap` ou `full_review`
  - pausa geral no meio do caminho impede o auto e não impede a revisão humana
- Requisitos: UC-12.
- Commit sugerido: `feat(worker): aplica a política de autonomia depois da reescrita`

### T52 — Tela Autonomia

- Objetivo: o admin edita regras, vê o que seria publicado, pausa e define o limite diário.
- Tipo: [app]
- Depende de: T03, T46, T50
- Arquivos: `apps/web/src/app/autonomia/page.tsx`, actions e testes.
- Testes esperados:
  - deve recusar editor e sales
  - deve salvar regra, sombra e pausa
  - deve mostrar o histórico `autonomy.would_publish` e `autonomy.auto_approved`
  - o limite diário editado aqui é o valor que a T45 lê (default 10 quando ninguém mexeu)
- Critério de pronto: verificação no navegador. A pausa é o caso de uso; esta tela não cria o servidor MCP.
- Requisitos: tela "Autonomia"; ADR 0004, seções 3 e 4.
- Commit sugerido: `feat(web): permite ao admin pausar e editar a autonomia`

`AUTO_PUBLISH_DAILY_CAP` entra no `.env.example` como `10`. Valor vazio usa 10.

### T53 — Caixa de aprovação

- Objetivo: uma lista, pensada para o celular, com os itens `one_tap` e `full_review`.
- Tipo: [app]
- Depende de: T40, T47
- Arquivos: `apps/web/src/app/caixa/page.tsx` e teste da ordenação.
- Testes esperados:
  - deve listar só `one_tap` e `full_review` em `in_review`
  - deve ordenar urgência: alerta `high`, depois `full_review`, depois `one_tap`, depois os mais antigos
  - deve mostrar título, linha fina, fontes e alertas
  - deve oferecer Aprovar e publicar, Agendar e Revisar
  - sales não aprova
- Critério de pronto: verificação no viewport de celular e no desktop. O campo de imagem própria continua no dialog da matéria (T40), não neste card.
- Requisitos: tela "Caixa de aprovação".
- Commit sugerido: `feat(web): abre a caixa de aprovação no celular`

"Urgência" não está definida na spec. A ordem acima é a decisão de trabalho (problema 6).

### T54 — Aprovação em lote na caixa

- Objetivo: selecionar vários cards e aprovar, mostrando o motivo de cada recusa.
- Tipo: [app]
- Depende de: T48, T53
- Arquivos: a caixa e a action.
- Testes esperados:
  - deve enviar no máximo 20 ids
  - deve mostrar 4 aprovados e o motivo do 5º quando um está bloqueado
  - deve recusar sales
- Critério de pronto: verificação no navegador com uma lista mista.
- Requisitos: UC-13; critério do lote.
- Commit sugerido: `feat(web): aprova a caixa em lote`

### T55 — PWA

- Objetivo: a caixa poder ser instalada e abrir em tela cheia no celular.
- Tipo: [app]
- Depende de: T53
- Arquivos: `apps/web/src/app/manifest.ts`, ícones gerados a partir do nome (sem o símbolo AZ, que ainda não existe), service worker só para o push da T56.
- Testes esperados: o manifest tem nome "AZ News Studio", `start_url` `/caixa`, `display` standalone.
- Critério de pronto: instalação conferida no navegador do celular ou na emulação; o service worker não cacheia a fila.
- Requisitos: ADR 0004, seção 4, a parte PWA.
- Commit sugerido: `feat(web): instala a caixa como PWA`

### T56 — Web push

- Objetivo: avisar o editor quando entra item na caixa.
- Tipo: [app]
- Depende de: T49, T51, T55
- Arquivos: rota de inscrição, adaptador do envio, chamada depois da T51. Chaves VAPID só no `.env`.
- Testes esperados:
  - deve guardar a inscrição do usuário
  - deve enviar quando a matéria cai em `one_tap` ou `full_review`
  - deve não enviar no caminho `auto` que já publicou
  - deve não incluir o corpo da matéria no payload (título e link bastam)
  - deve devolver falha de envio sem derrubar a reescrita
- Critério de pronto: `.env.example` ganha `VAPID_PUBLIC_KEY=`, `VAPID_PRIVATE_KEY=` e `VAPID_SUBJECT=` vazios; teste com gerador injetado, sem serviço externo; verificação manual com uma inscrição real.
- Requisitos: ADR 0004, seção 4, no recorte web push.
- Commit sugerido: `feat(web): avisa a caixa por web push`

Biblioteca pinada no dia, depois da documentação. Sem conta de push de terceiro no git.

### T57 — MinIO e armazenamento de mídia

- Objetivo: guardar o arquivo do card e da imagem oficial no MinIO. A imagem própria do dialog da T40 continua no Postgres e no WordPress.
- Tipo: [adaptador]
- Depende de: T24
- Arquivos: `packages/core/src/ports/media-storage-port.ts`; `packages/adapters/src/media/s3-media-storage.ts` e teste; `infra/docker-compose.dev.yml` com MinIO; `.env.example` com `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` vazios.
- Testes esperados: put e get com cliente injetado; o compose de dev sobe o MinIO só em localhost; a imagem pinada no dia, sem `latest`.
- Critério de pronto: segredo fora do arquivo versionado; o compose de produção ganha o serviço na rede interna, sem porta publicada, no mesmo commit se couber, senão no seguinte. `uploadMedia` da T27 não passa a ler o bucket.
- Requisitos: seção 12, imagem oficial e card; arquitetura, S3/MinIO.
- Commit sugerido: `feat(infra): sobe o MinIO e a porta de mídia`

### T58 — Imagem oficial

- Objetivo: a pessoa escolhe uma imagem da fonte, informa o crédito e o arquivo vai para o MinIO com origem `official`. Sem crédito, a escolha é recusada. Terceiros continuam bloqueados.
- Tipo: [domínio]
- Depende de: T06, T57
- Arquivos: `packages/core/src/application/set-featured-image.ts` e teste.
- Testes esperados:
  - deve aceitar `official` com crédito e gravar o asset
  - deve recusar `official` sem crédito
  - deve recusar `third_party`
  - deve não baixar imagem nenhuma sozinho: o arquivo só entra depois do clique
  - deve não substituir o caminho `own` da T21; os bytes do dialog continuam em `article_own_images` até a publicação
- Requisitos: INV-05; tela "Imagem destacada", a parte da imagem oficial. O card é a T59 e a tela é a T60.
- Commit sugerido: `feat(core): aceita a imagem oficial da fonte com crédito`

### T59 — Card com o título

- Objetivo: gerar um único modelo de card com o título da versão e a marca, e guardar o PNG no MinIO com origem `generated`.
- Tipo: [adaptador]
- Depende de: T01, T57
- Arquivos: `packages/adapters/src/media/title-card.ts` e teste (render com fonte embutida, sem rede).
- Testes esperados:
  - deve devolver PNG com origem `generated` e gravar pelo `MediaStoragePort`
  - deve usar Archivo e as cores `primaria` e `marinho` dos tokens
  - deve cortar título longo sem estourar o layout (asserção de dimensão fixa)
  - deve falhar se o título vem vazio
- Critério de pronto: Satori (e o raster necessário) pinados no dia, depois da documentação; um modelo só; sem variante de rede social. O card não usa o `POST /wp/v2/media` direto; quem envia ao WordPress é a T61.
- Requisitos: seção 15, item 11; ADR 0007.
- Commit sugerido: `feat(adapters): gera o card da imagem com o título`

### T60 — Tela da imagem destacada

- Objetivo: na matéria, escolher a imagem oficial (crédito obrigatório) ou gerar o card. O upload próprio do dialog da T40 permanece onde está.
- Tipo: [app]
- Depende de: T58, T59, T38
- Arquivos: `apps/web/src/app/materias/[id]/imagem/page.tsx` e actions.
- Testes esperados:
  - deve chamar a escolha oficial e a geração do card
  - deve recusar oficial sem crédito, com mensagem em português
  - deve recusar sales
  - deve não reimplementar o campo de arquivo do dialog de publicar
- Critério de pronto: verificação no navegador dos dois caminhos.
- Requisitos: tela "Imagem destacada", sem puxar o dialog da T40.
- Commit sugerido: `feat(web): escolhe a imagem oficial ou gera o card`

### T61 — A publicação envia imagem oficial, de banco e card

- Objetivo: `PublishToCms` passar a subir também `official`, `stock` e `generated`, lendo o arquivo no `MediaStoragePort` e chamando o `uploadMedia` da T27.
- Tipo: [adaptador] e um acréscimo no caso de uso da T22
- Depende de: T22, T27, T57, T58, T59
- Arquivos: o caso de uso `publish-to-cms.ts` e o teste; o adaptador de armazenamento, se ainda faltar o get.
- Testes esperados:
  - deve ler o arquivo do storage, chamar `uploadMedia` e mandar o id em `featured_media` para `official` com crédito, `stock` e `generated`
  - deve recusar `official` sem crédito e não chamar o WordPress
  - deve manter o caminho `own`: bytes de `article_own_images`, sem passar no MinIO
  - deve não chamar `uploadMedia` quando a imagem é nula
  - deve não chamar quando a origem é `third_party`
  - o POST da mídia segue a regra de retry da T27
- Requisitos: seção 11, imagem destacada além da imagem própria; critério de aceitação da imagem de card e oficial na homologação.
- Commit sugerido: `feat(core): publica a imagem oficial e o card junto com o post`

Ensaio, sem tarefa nova: na homologação, um post com card e outro com imagem oficial mostram alt e crédito, sem ninguém publicar pelo painel do WordPress. A imagem própria já foi ensaiada na T43.

### T62 — Gestão do guia de estilo

- Objetivo: o admin publica uma nova versão do guia; a reescrita seguinte usa essa versão.
- Tipo: [domínio] e [app]
- Depende de: T14, T25, T30
- Arquivos: `packages/core/src/application/publish-style-guide-version.ts` e teste; `apps/web/src/app/guia/page.tsx` e actions.
- Testes esperados:
  - deve criar a versão N+1 ativa e desativar a anterior
  - deve recusar texto vazio e autor que não é admin
  - deve gravar `style_guide.publish`
  - a versão da matéria continua apontando para o número usado na reescrita
- Critério de pronto: se o conjunto passar de 300 linhas de produção, o caso de uso é um commit e a tela o seguinte. Verificação no navegador.
- Requisitos: UC-11; tela "Guia de estilo".
- Commit sugerido: `feat(web): publica uma nova versão do guia de estilo`

### T63 — Orçamento mensal de LLM

- Objetivo: ao atingir o teto, novas reescritas param e o admin vê o aviso.
- Tipo: [domínio]
- Depende de: T16, T30
- Arquivos: `packages/core/src/application/llm-budget.ts` e teste; a checagem no início de `RewriteArticle`; aviso na home do admin.
- Testes esperados:
  - deve somar o custo do mês corrente em UTC
  - deve bloquear quando a soma atinge `LLM_MONTHLY_BUDGET_USD`
  - deve permitir quando está abaixo
  - deve gravar `llm.budget.blocked`
  - deve deixar a checagem de fidelidade de uma versão já paga seguir
  - preço ausente não inventa zero: a reescrita falha com erro de configuração, definitivo
- Critério de pronto: `.env.example` ganha `LLM_MONTHLY_BUDGET_USD=`; o valor real fica no `.env` e no console da Anthropic.
- Requisitos: seção 8, custo; critério do orçamento.
- Commit sugerido: `feat(core): bloqueia a reescrita quando o orçamento mensal acaba`

### T64 — Várias URLs na mesma matéria

- Objetivo: `ImportSource` aceitar mais de uma URL, uma fonte por linha, ainda sem pauta.
- Tipo: [domínio] e [app]
- Depende de: T12, T13, T36
- Arquivos: o caso de uso e a tela Nova matéria.
- Testes esperados:
  - deve criar uma matéria com N fontes e extrair uma por vez
  - deve recusar acima de 5 URLs
  - deve avisar `already_imported` se qualquer URL já existe e não misturar fonte nova com matéria velha
  - o texto colado continua exclusivo (sem URL junto)
- Requisitos: UC-01, `urls[]`.
- Commit sugerido: `feat(core): importa várias URLs na mesma matéria`

### T65 — Rascunho excepcional no WordPress

- Objetivo: a tela poder gravar o post como rascunho, sem marcar a matéria como publicada.
- Tipo: [domínio]
- Depende de: T22, T40
- Arquivos: status `draft` no método de publicação e um botão na revisão.
- Testes esperados:
  - deve enviar `status: draft` e manter a matéria `approved`, com `wpPostId` preenchido
  - deve não ir a `published` nessa resposta
  - o webhook `post.published`, quando alguém publicar esse rascunho no WordPress, usa a T23
  - deve exigir as mesmas invariantes da aprovação
  - imagem `own`, se houver, sobe do mesmo jeito que na publicação
- Requisitos: seção 11, a frase do rascunho excepcional.
- Commit sugerido: `feat(core): grava um rascunho no WordPress sem marcar a matéria como publicada`

### T66 — Diff de versões

- Objetivo: o histórico da revisão mostrar o que mudou entre duas versões.
- Tipo: [app]
- Depende de: T38
- Arquivos: componente de diff e um teste da função pura que compara título, linha fina e corpo.
- Testes esperados:
  - deve listar as versões da mais nova para a mais antiga
  - deve marcar inclusão e remoção de parágrafo
  - deve não chamar o LLM
- Requisitos: tela "Revisão", histórico com diff.
- Commit sugerido: `feat(web): mostra o diff entre versões da matéria`

### T67 — PlaywrightFetcher e Chromium no worker

- Objetivo: o plano B para página que exige JavaScript, com a mesma forma de saída do Readability, e o Chromium na imagem do worker.
- Tipo: [adaptador]
- Depende de: T11, T26
- Arquivos: `packages/adapters/src/extraction/playwright-fetcher.ts` e teste; `infra/Dockerfile.worker`.
- Testes esperados:
  - deve esperar `networkidle` e devolver o mesmo tipo de extração da T26
  - deve devolver `insufficient_text` quando o DOM continua curto
  - deve não lançar Chromium no `pnpm test` (o browser é injetado)
  - a imagem do worker passa a instalar o Chromium do Playwright; o `Dockerfile` não usa tag `latest`
- Critério de pronto: `pnpm test` não baixa browser. O comando de instalação local fica na seção de contas. Esta tarefa ainda não muda o `ExtractSource`: quem passa a chamá-lo é a T68.
- Requisitos: seção 9, item 3.
- Commit sugerido: `feat(adapters): extrai a matéria com Playwright quando a página exige JavaScript`

Pode começar depois da T26, em paralelo à autonomia. A T69 espera esta tarefa e a T68.

### T68 — ExtractSource usa o plano B

- Objetivo: quando o Readability devolve `insufficient_text` ou falha, tentar o Playwright antes de encerrar em `extraction_failed`.
- Tipo: [domínio]
- Depende de: T13, T67
- Arquivos: `packages/core/src/application/extract-source.ts` e o teste da T13; `apps/worker/src/container.ts` e o teste do job da T33.
- Testes esperados:
  - deve chamar o Playwright quando o Readability devolve `insufficient_text`
  - deve seguir para `rewriting` quando o segundo leitor devolve texto
  - deve ir a `extraction_failed` com a mesma mensagem "Não foi possível ler esta página. Cole o texto da matéria." quando os dois falham
  - deve atualizar o teste da T13 que garantia um leitor só
  - o worker passa os dois leitores, Readability primeiro
- Critério de pronto: texto colado continua sem passar por leitor nenhum.
- Requisitos: UC-02; seção 9, item 3.
- Commit sugerido: `feat(core): tenta o Playwright quando o Readability não lê a página`

### T69 — Suíte test:acceptance

- Objetivo: os 12 casos de [casos-de-aceitacao.md](casos-de-aceitacao.md) rodarem contra o Claude de verdade, sob comando manual, inclusive o B5.
- Tipo: [infra]
- Depende de: T16, T63, T67, T68, e da chave
- Arquivos: `packages/core/test/acceptance/` (o teste), script `fixtures:fetch` na raiz, `packages/core/test/fixtures/sources/` no `.gitignore`.
- Testes esperados (quando alguém roda `pnpm test:acceptance`, fora do `pnpm test` e fora do CI):
  - A1 a B6 produzem o `originType`, a decisão de crédito e as notas obrigatórias da tabela
  - saída válida no Zod
  - similaridade abaixo do limite
  - nenhuma issue `high` não resolvida na versão que o teste considera aprovável
  - nenhuma linha `Fonte:`
  - no máximo uma citação direta por fonte, com até 20 palavras (decisão D19)
  - B5 exercita a cadeia de cópias e o plano B: o fixture que ainda exige JavaScript passa pelo Playwright da T68
- Critério de pronto: `pnpm test` não chama a API; o relatório sai em `test/acceptance/report-<data>.md`, gitignored; o script `fixtures:fetch` baixa os HTML e não os commita. A suíte não cobra as cerca de 15 palavras do guia.
- Requisitos: seção 14, primeiro critério; critérios gerais do arquivo de casos; caso B5.
- Commit sugerido: `test(core): adiciona a suíte manual de aceitação da redação`

O que é "nota obrigatória" é presença de um trecho ou de um tema na `editorNotes` (lista fechada no teste, uma asserção por caso), não igualdade do texto inteiro.

### T70 — Piloto de uma semana

- Objetivo: a equipe usar o Studio em paralelo ao processo manual.
- Tipo: manual, sem código
- Depende de: T43, T54, T61, T62, T63, T69
- Verificação: uma nota curta por dia (matérias que passaram pelo Studio, travas, ajustes desejados no guia). Ajuste de guia, se houver, é a T62 de novo, com commit próprio. Sem commit obrigatório desta tarefa.
- Requisitos: seção 15, item 12.
- Commit sugerido: nenhum.

---

## Ordem

Caminho crítico da 1A.1: T01 → T02 → T03 → T04 → T05 → T06 → T11 → T12 → T16 → T21 → T22 → T27 → T31 → T35 → T40 → T43.

Em paralelo, sem esperar esse caminho:

- T07, T08, T09 e T10 depois que `contracts` e o `core` da Fase 0 existem; na prática, depois da T04.
- T26 depois da T11. A T67 pode começar depois da T26, sem esperar a autonomia.
- T32 no dia em que a T01 começa.
- T24 depois da T11.
- A 1A.2 de autonomia começa na T44, assim que a T06 existir. O ensaio da T43 vem antes de tratar a 1A.1 como fechada.
- T68 depois da T67. T69 depois da T68 e da T63.

## Matriz de cobertura

### 1A.1

| Requisito | Tarefas |
| --- | --- |
| UC-01, uma URL ou texto | T12, T36 |
| UC-02 com Readability; falha pede o texto colado | T13, T26, T33 |
| UC-03 | T14, T16, T28, T34 |
| UC-04 | T15, T34, T39 |
| UC-05 | T17, T38, T39 |
| UC-06 | T18, T38 |
| UC-07 | T19, T39 |
| UC-08, com posição na home | T21, T40 |
| UC-09, inclusive imagem `own` | T22, T27, T29, T31, T35 |
| UC-10 | T23, T42 |
| UC-14 | T20, T38 |
| INV-01 a INV-07 | T05, T06, T19, T21 |
| Posição na home | T07, T21, T31, T32, T40 |
| Imagem própria, direto no WordPress | T11, T21, T22, T24, T27, T30, T40, T43 |
| Mapa de editorias | T24, T41 |
| Guia semeado, sem tela | T14, T25 |
| Casca da ADR 0007 | T01, T02, T03 |
| Health do bridge `1.1.0` | T32 |

### 1A.2

| Requisito | Tarefas |
| --- | --- |
| UC-01, várias URLs | T64 |
| UC-02, plano B | T67, T68 |
| UC-11 | T62 |
| UC-12 | T44, T45, T47, T51 |
| UC-13 | T48, T54 |
| UC-15 e UC-16 | T46, T52 |
| INV-08 e INV-09 | T44, T45, T47 |
| PWA e web push | T55, T56 |
| MinIO | T57 |
| Imagem oficial | T58, T60, T61 |
| Card | T59, T60, T61 |
| Tela completa de imagem | T60 |
| Orçamento | T63 |
| 12 casos, com B5 e citação de até 20 palavras | T69 |
| Piloto | T70 |

### Critérios de aceitação da spec

| Critério | Tarefas |
| --- | --- |
| 12 casos e `pnpm test:acceptance` | T69 |
| INV-01 a INV-07 em teste de domínio | T05, T06 |
| Página que exige JavaScript (B5) | T67, T68, T69 |
| Texto colado de ponta a ponta | T12, T16, T43 |
| Reimportar avisa | T12, T36, T43 |
| Publicar na homologação com categoria, tags, slug, resumo e Yoast | T22, T31, T41, T43 |
| Imagem própria na homologação | T27, T40, T43 |
| Imagem de card ou oficial na homologação | T61 |
| Agendamento e webhook | T21, T22, T23, T42, T43 |
| Regra `auto`, sombra, limite e pausa | T45, T46, T47, T52 |
| Política nunca automática | T44 |
| Lote de 5 com 1 bloqueado | T48, T54 |
| Orçamento bloqueia reescrita | T63 |

## Dívida técnica registrada

- Dois cliques em aprovar antes do `jobId` existir podem passar os dois pelo `approve()`. O `jobId` `publish:<articleId>` segura o segundo enqueue; a janela entre os dois `approve()` fica aceita na equipe pequena, no mesmo espírito da corrida do último admin da Fase 0.
- O service worker da T55 existe por causa do push. Cache de página fica de fora de propósito.
- Webpack no Next permanece (dívida da Fase 0). Tailwind entra por PostCSS.
- A imagem própria fica em `bytea` até a publicação. A T57 não migra essas linhas para o MinIO.

## Problemas na spec

Nada disto foi editado na spec. As tarefas seguem a recomendação. Se a resposta for outra, a tarefa citada para.

1. **Posição na home não está na spec da 1A.** A seção 3 da spec do blog manda o campo no "Aprovar e publicar" e no WordPress. UC-08 não tem esse argumento, a seção 11 não lista a meta, e o plugin da Fase 0 não registra a chave. O plano grava `_az_home_position` com `lead`, `highlight_2`, `highlight_3` ou vazio, rótulos Manchete, Destaque 2, Destaque 3 e Nenhuma. O plano não desocupa o post que já estava naquela posição: o tema ainda não existe, e a regra das 12 h é dele.
2. **ADR 0007 não é referência da spec da 1A.** A consequência da ADR manda a primeira tarefa de interface criar tokens, shadcn, casca e refazer login, Usuários e Conexões. O plano faz isso na T01–T03. O `tokens.json` não está no repositório; a T01 espera o arquivo.
3. **`wpPostId: number` na seção 6 contra `CmsPostId` string da Fase 0.** O plano mantém string opaca.
4. **Nível quando nenhuma regra casa.** INV-09 não diz o padrão. O plano usa `one_tap`.
5. **Checklist marcável não tem lugar para a marca.** O `checklist` mora dentro do `RewriteOutput`, e INV-03 impede alterar a versão. O plano grava `checklist_checked` ao lado, sem versão nova e sem mudar o JSON.
6. **Urgência da caixa.** A tela manda ordenar por urgência e não define o critério. O plano ordena: alerta `high`, depois `full_review`, depois `one_tap`, depois a mais antiga.
7. **E-mail e web push.** A ADR 0004 cita os dois, duas vezes ao dia ou quando houver algo urgente. A entrega da 1A.2 é web push. O plano faz o push na hora em que o item entra na caixa e não faz o digest por e-mail.
8. **Teto de URLs.** UC-01 aceita `urls[]` sem máximo. O plano limita a 5 na T64.
9. **Post publicado direto no WordPress.** UC-10 diz para registrar e não diz se nasce uma matéria. O plano grava `article.cms_published` sem criar matéria.
10. **Quando `publishing` vira `published`.** O diagrama tem a transição na publicação e, de novo, no webhook para o agendado. O plano marca `published` na resposta `publish`, e `scheduled` na resposta `future`; o webhook confirma o agendado e é idempotente se já estava `published`.
11. **Rascunho no WordPress não tem estado.** A seção 11 oferece "Salvar como rascunho" e a máquina não tem status para isso. O plano (T65) deixa a matéria `approved`, grava `wpPostId` e só vai a `published` no webhook.
12. **Quem pode descartar a partir de qual status.** UC-14 não lista os status. O plano permite `in_review`, `extraction_failed`, `rewrite_failed` e `publish_failed` (as duas últimas para a matéria não ficar presa quando a reescrita ou a publicação falham de vez), e recusa os status em andamento (`queued`, `extracting`, `rewriting`, `publishing`), `approved`, `scheduled` e `published`. Decidido na T04 (2026-12-08).
13. **`SimilarityPort` na seção 15 e função pura na seção 10.** O plano fica com a função pura.
14. **Markdown no `core`.** A seção 15 pede `markdownToSafeHtml` como função pura no domínio, e o `core` não importa biblioteca de infra. O plano usa `HtmlRendererPort` e `marked` mais `sanitize-html` no adaptador.
15. **Imagem destacada mistura três caminhos.** A spec junta upload, imagem oficial e card gerado, com S3 no compose. O plano separa: imagem própria opcional na 1A.1, direto na biblioteca do WordPress (T27, T40, T43); MinIO, imagem oficial, card e a tela completa na 1A.2 (T57–T61).
16. **Reimportar.** O critério diz avisar e mostrar a anterior, e não diz se a segunda matéria nasce. O plano não cria outra.
17. **Modo sombra "primeira semana".** A ADR não diz se a semana recomeça a cada edição da regra. O plano grava `shadowUntil` na criação da regra `auto`.
18. **Preço do modelo.** O custo depende de `LLM_PRICE_*`. A spec não diz o que fazer se a variável falta. O plano trata como erro de configuração definitivo na T63; antes disso a T16 grava custo nulo se o preço não estiver no ambiente, e a reescrita segue.

## Decisões em aberto

| # | Decisão | Recomendação adotada |
| --- | --- | --- |
| D1 | Pacote dos tokens | `packages/design-tokens`, sem React. Componentes shadcn em `apps/web`. |
| D2 | Tema | Tailwind 4 pelo PostCSS do Next, shadcn com variáveis da T01, classe `dark` no `html`. Versões pinadas no dia da T02. |
| D3 | Papel das cores | `primaria` → primary (e ring), `primaria-suave` → accent (com `texto` em accent-foreground), `perigo` → destructive, `marinho` → sidebar, `sobre-marinho` → sidebar-foreground, `marinho-ativo` → sidebar-accent, `sobre-marinho` → sidebar-accent-foreground (tokens acrescentados em 2026-12-07 para o menu lateral, que é marinho nos dois temas). No shadcn, `accent` é o fundo de hover e de item selecionado em menus e botões discretos, por isso não pode ser o vermelho de marca. `destaque` fica só como `--destaque`, usado de propósito em "Ao vivo" e "Urgente". Vermelho de marca não é erro. |
| D4 | Posição na home | Código `lead`, `highlight_2`, `highlight_3`, `none`. Meta `_az_home_position`. |
| D5 | Id do post | `CmsPostId` continua string. |
| D6 | Reimportação | Não cria segunda matéria. |
| D7 | Imagem ausente | Aprovação humana pode publicar sem imagem. Automático exige imagem válida. |
| D8 | Nenhuma regra de autonomia | `one_tap`. |
| D9 | Checklist marcado | Coluna ao lado do JSON da versão. |
| D10 | Notificação da caixa | Web push nesta fase. Digest por e-mail fica de fora. |
| D11 | URLs por matéria | Até 5 na T64. |
| D12 | Rascunho no WordPress | A matéria fica `approved`. |
| D13 | Job de publicação | `jobId` `publish:<articleId>`. POST de post e de mídia não repete em timeout. |
| D14 | JSON Schema | API do Zod 4.6.7, sem pacote novo. |
| D15 | Browser no CI | Chromium do Playwright não entra no `pnpm test` nem no CI. A imagem do worker ganha o Chromium na T67. |
| D16 | Aceitação | `pnpm test:acceptance` é manual, fora do CI, relatório gitignored. |
| D17 | MinIO | Só na 1A.2, para card e imagem oficial. Sem bucket público `midia.aznews.com.br`. |
| D18 | Versões novas | Satori, SDK da Anthropic, `marked`, `sanitize-html`, biblioteca de web push e imagem do MinIO: pinagem sem `^` na tarefa que adiciona a dependência, depois de ler a documentação da versão. |
| D19 | Citações | A T69 cobra no máximo uma citação direta por fonte, com até 20 palavras. As cerca de 15 palavras do guia são meta de escrita no prompt, não critério da suíte. O Zod da spec (até 3 citações, 160 caracteres) permanece. |
| D20 | Imagem própria | Arquivo opcional no dialog da T40. Com arquivo, alt obrigatório e crédito opcional. JPEG, PNG ou WebP, até 8 MB. Bytes em `article_own_images`, não no payload do job. `PublishToCms` chama `uploadMedia` só quando a origem é `own`. |
| D21 | Plano B de extração | Fora da 1A.1. Na 1A.1, falha do Readability encerra em `extraction_failed` com o pedido para colar o texto. Playwright, Chromium e o caso B5 ficam na T67–T69. |
| D22 | Versão do AZ Bridge | `1.1.0` na T32, inclusive os testes que hoje fixam `1.0.0`. |

## Contas e chaves

Nada disto entra no git. O `.env.example` só ganha o nome da variável, vazio, na tarefa que passa a lê-la.

Antes da T01:

- O `tokens.json` do sistema de design, entregue por você. Sem ele a tarefa para. Não é segredo.

Antes da T02, no build:

- Rede para o `next/font` buscar Archivo e Inter. Sem chave de fonte.

Antes da T43 (primeiro uso real do modelo e da homologação):

- `ANTHROPIC_API_KEY` com limite de gasto já definido no console da Anthropic (pedido da T27 da Fase 0).
- `LLM_MODEL` preenchido (o identificador do modelo, não um segredo).
- `LLM_PRICE_INPUT_PER_MTOK` e `LLM_PRICE_OUTPUT_PER_MTOK` preenchidos, para o custo da versão não nascer nulo.
- `SIMILARITY_THRESHOLD` (o exemplo traz `0.15`).
- WordPress de homologação com o AZ Bridge `1.1.0`, usuário `studio`, Application Password, `WP_BASE_URL`, `WP_APP_PASSWORD`, `WP_WEBHOOK_SECRET` iguais aos do Studio. Nunca `https://aznews.com.br`.
- Mapa de editorias preenchido na T41 antes de publicar.
- Guia semeado (T25).
- Um arquivo JPEG, PNG ou WebP de até 8 MB para o passo da imagem própria. Sem conta de armazenamento.

Antes da T52:

- `AUTO_PUBLISH_DAILY_CAP` se o padrão 10 não servir.

Antes da T56:

- Par VAPID gerado na máquina (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`). Sem conta em serviço de push.

Antes da T57:

- Senha do MinIO só no `.env` de dev e, no deploy, no `.env` da VPS (chmod 600). O compose versionado não leva senha.

Antes da T63:

- `LLM_MONTHLY_BUDGET_USD` no `.env`, alinhado ao limite do console da Anthropic.

Antes da T67, no ensaio manual (o `pnpm test` não precisa):

- Chromium do Playwright na máquina (`pnpm exec playwright install chromium`). Sem chave. A imagem do worker instala o mesmo browser no build da T67.

Antes da T69:

- A mesma chave do Claude, com saldo para 12 matérias (duas chamadas cada, mais a repetição de similaridade quando houver).
- Os HTML das fontes, baixados por `fixtures:fetch` e deixados fora do git.
- Chromium instalado, para o B5.

Antes do piloto (T70):

- Tudo o que a T43 e a T61 pedem, mais a caixa no celular de quem aprova (inscrição de push da T56).
