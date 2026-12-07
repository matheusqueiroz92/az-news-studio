# ADR 0007 — Identidade visual única e base de interface

- Status: aceita
- Data: 2026-12-07

## Contexto

O Studio chegou ao fim da Fase 0 com a interface sem estilo, e o blog (aznews.com.br) tem um visual que não conversa com a logo nem com o canal e o Instagram. A Fase 1A vai criar telas exigentes (Revisão, Caixa de aprovação no celular, Fila), e o blog vai ser redesenhado depois dela. Sem uma base comum, cada tela e cada canal seguiria um estilo diferente.

## Decisão

1. **Uma identidade visual única para tudo do AZ News** (Studio, blog, YouTube e Instagram), registrada no sistema de design "AZ News" (artifact do Claude, https://claude.ai/artifact/3FM4gRmGgGFYqM8eSVZsJA). É a referência visual e o manual da marca.
2. **Tokens com uma fonte só.** O `tokens.json` do sistema de design é copiado para o repositório (na primeira tarefa de interface da Fase 1A) e passa a ser a fonte das variáveis CSS do Studio e do `theme.json` do tema do blog. Mudou uma cor, muda nos dois.
3. **Paleta:** `azul-az` (#1E2BD9), `vermelho-az` (#D7000F) e `marinho` (#0B0C3A), refinados do #0000FF e #FF0000 da logo, que ficam só na logo. Na interface, as cores têm papel (`primaria`, `destaque`, `perigo`, `sucesso`, `alerta`); o vermelho de marca nunca indica erro.
4. **Tipografia:** Archivo (títulos), Inter (interface) e Newsreader (leitura de matéria no blog), todas do Google Fonts.
5. **Temas claro e escuro**, à escolha da pessoa.
6. **Studio:** Tailwind CSS e shadcn/ui, com o tema do shadcn mapeado para os tokens. Ícones Lucide.
7. **Blog:** tema próprio do WordPress (ver `specs/blog-tema/spec.md`), sem Elementor.
8. **Motivo gráfico:** a etiqueta em paralelogramo inclinado, tirada dos retângulos da logo, para editoria, chapéu, tarja de nome e títulos de seção.

## Consequências

- A primeira tarefa de interface da Fase 1A cria o pacote de tokens, o tema do shadcn, a casca do app (menu lateral, cabeçalho, alternância de tema) e refaz as telas da Fase 0 (login, Usuários, Conexões).
- Todo texto sobre fundo passa 4,5:1 nos dois temas; status nunca só por cor.
- Mockups aprovados: canvas "AZ News — Nova home do blog" (https://claude.ai/artifact/8t27v9bEFVm7N1Ti2ethcX).
- Pendências de marca: versão horizontal da logo e o símbolo "AZ" isolado (favicon e avatar).
