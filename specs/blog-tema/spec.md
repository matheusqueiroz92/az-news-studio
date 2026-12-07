# Spec — Tema próprio do blog AZ News

- Status: aprovada (desenho), implementação depois do lançamento da Fase 1A
- Data: 2026-12-07
- Desenho de referência: canvas "AZ News — Nova home do blog" (https://claude.ai/artifact/8t27v9bEFVm7N1Ti2ethcX)
- Identidade: [ADR 0007](../../docs/adr/0007-identidade-visual-e-interface.md)

## 1. Objetivo

Trocar o visual atual do aznews.com.br (Elementor) por um tema próprio, com a nova identidade, regras de exibição automáticas e site mais leve, sem mudar o jeito de escrever matérias.

## 2. Decisões

- **Tema próprio**, em `wordpress/aznews-theme/` neste repositório (ao lado do `az-bridge`). Tema clássico em PHP com `theme.json` gerado a partir do `tokens.json` do sistema de design.
- **Sem Elementor** no tema. As matérias continuam no Editor Clássico; só home, cabeçalho, rodapé e páginas institucionais são refeitos.
- **Testado no staging** (`homolog.aznews.com.br`) antes de ir para a produção.
- Temas claro e escuro, com o padrão do sistema da pessoa e a escolha guardada no navegador.

## 3. Regras de exibição da home

Ordem das seções: Publicidade → Destaques → Últimas → Entrevista AZ → Região → Parceiros → Mais lidas e Esporte → Newsletter.

| Seção | Regra |
| --- | --- |
| **Destaques** | Três matérias fixas: Manchete, Destaque 2 e Destaque 3. A posição é um campo da matéria (no WordPress, e na Fase 1A também no "Aprovar e publicar" do Studio). Sem rodízio automático. |
| Prazo dos destaques | Posição sem matéria nova há mais de 12 h é ocupada pela matéria mais recente com imagem destacada. Matéria sem imagem nunca entra nos destaques. |
| **Últimas** | As 4 matérias mais recentes, em ordem de publicação, em cards. Link "Ver todas as notícias". |
| **Sem repetição** | Uma matéria aparece uma vez só na página: o que está nos destaques não entra em Últimas, Região nem Esporte. |
| **Região** | As 4 mais recentes da editoria Região (ou com tag de cidade da região), sem repetir. |
| **Esporte** | As 2 mais recentes de Esporte, sem repetir. |
| **Mais lidas** | As 5 mais acessadas nos últimos 7 dias. Primeiro com contador próprio no WordPress; na Fase 3, com dados do GA4 vindos do Studio. |
| **Entrevista AZ** | Vídeo mais recente do canal em destaque e os 3 anteriores. Lista do YouTube, em cache, atualizada a cada hora. Miniatura; o player só carrega no clique. |
| **Parceiros** | Logos dos contratos vigentes, gerenciados no painel. |
| **Publicidade** | Espaços fixos (970 × 90, 300 × 250, 300 × 600), sempre com a etiqueta "Publicidade". |
| **Newsletter** | Um formulário só, funcionando, com envio diário às 7h; ao lado, o link do canal do WhatsApp. |

### Faixa do tempo (cabeçalho)

- Quatro cidades por vez, alinhadas com o menu, trocando de quatro em quatro a cada 4 s (pausa com o mouse em cima; sem animação para quem pede menos movimento).
- Ícone por condição: sol, parcialmente nublado, nublado, chuva.
- A faixa inteira leva à página de previsão completa.
- Fonte dos dados: **a definir** (API de previsão, em cache).

## 4. Páginas

| Página | Conteúdo |
| --- | --- |
| **Home** | Seção 3. |
| **Matéria** | Caminho (Início › Editoria); etiqueta; título; linha fina em serifa; autor; datas de publicação e de atualização; compartilhar (WhatsApp primeiro); foto com legenda e crédito; texto em Newsreader; anúncio após o 3º parágrafo; assuntos (tags); convite ao canal do WhatsApp; **comentários** (nome, e-mail não publicado, moderação, respostas recuadas, antispam); coluna com Mais lidas e anúncio 300 × 600; "Leia também" com 3 da mesma editoria. |
| **Todas as notícias** | Lista cronológica agrupada por dia ("Hoje", "Ontem", data por extenso); filtros por editoria e cidade; busca; botão "Carregar mais"; coluna com Mais lidas e anúncio. O mesmo modelo serve para editoria, cidade, tag e resultados de busca. |
| **Previsão do tempo** | Cidade em destaque com dados completos e próximos 5 dias; grade com as cidades da região; clique troca o destaque. |
| Depois | Entrevista AZ (grade de vídeos), 404, institucionais (Quem somos, Fale conosco, Anuncie, Privacidade). |

## 5. Fora do escopo desta spec

- Redesenho do Instagram e do YouTube (modelos de post, vinhetas, tarjas): junto com a Fase 2.
- Versões de celular das páginas além da home: desenhadas na implementação, a partir dos componentes.

## 6. Critérios de aceitação

- [ ] Home, matéria, lista e previsão seguem o desenho aprovado, nos temas claro e escuro.
- [ ] Regras da seção 3 cobertas por testes (posições, prazo de 12 h, sem repetição).
- [ ] Nenhuma matéria existente quebra ao trocar o tema no staging.
- [ ] Yoast, comentários, anúncios e cache (LiteSpeed) funcionando com o tema novo.
- [ ] Core Web Vitals no celular em "bom" na home e na matéria.
- [ ] Elementor desativado na produção ao final da migração.
