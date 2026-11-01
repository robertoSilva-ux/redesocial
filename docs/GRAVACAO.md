# Roteiro da gravação (15 min) e checklist de entrega

O enunciado pede 15 minutos cobrindo: o que mudou no schema e por quê; como cada funcionalidade foi
implementada; como a autorização foi aplicada; como a UI foi atualizada sem reload; decisões técnicas.

O roteiro abaixo é **demonstração**, não leitura de código: cada bloco abre a tela ou um arquivo e
mostra o comportamento. Tempo total 14 min, com 1 min de folga.

## Antes de gravar (5 min)

```bash
npx prisma generate          # sempre depois de mexer no schema
npm run prisma:seed          # dados de demonstração
npm test                     # precisa estar verde ANTES de gravar
npm run dev                  # http://localhost:3003
```

Duas abas abertas: a aplicação (`carla@exemplo.com`) e outra em janela anônima (`bruno@exemplo.com`)
— a segunda sessão é o que gera curtida/comentário de **outra pessoa**, necessária para demonstrar o
contador de novidades. DevTools aberto na aba Network, filtro `Fetch/XHR`, com "Preserve log" ligado.

## Bloco 1 — Schema e migrations (3 min)

1. Abrir `prisma/schema.prisma` e apontar as três mudanças: `Like` com alvo exclusivo
   (`postId` **ou** `commentId`, com `CHECK`), `Comment` (1:N com `Post`, `updatedAt` que serve ao
   "editado"), `PostImage` (1:N com `order`) e `User.lastSeenAt`.
2. Abrir `prisma/migrations/20261031230000_add_post_image/migration.sql` e mostrar **a ordem**: cria
   `PostImage` → `INSERT ... SELECT` de `imageUrl` → só então reconstrói `Post` sem a coluna. Frase de
   efeito: *"a coluna só morre depois que o dado já foi copiado"*.
3. Duas decisões de modelagem para citar: um `Like` com alvo exclusivo em vez de `CommentLike`
   (ADR-0002) e `PostImage` como tabela própria em vez de reaproveitar `Image` (ADR-0009).

## Bloco 2 — Curtida em post, e o otimista (2 min)

1. No feed, curtir um post: o número muda **no mesmo instante** (é otimista, ADR-0004).
2. Network: um `POST /posts/:id/like` com `Accept: application/json`, **sem** navegação.
3. Desligar a rede pelo DevTools (offline) e curtir de novo: o estado **volta** ao anterior e aparece
   o aviso de erro — é o rollback.
4. Mostrar em `public/feed.js` a guarda de duplo clique (`form.dataset.pending`).

## Bloco 3 — Comentários: criar, editar, apagar (3 min)

1. Comentar no feed: aparece sem reload; o aviso "nenhum comentário ainda" some; o contador sobe.
2. Clicar em **editar** no próprio comentário, trocar o texto, salvar: `PATCH /comments/:id`, e a marca
   "(editado)" aparece.
3. Pontuar o par de rotas (ADR-0004): `PATCH` serve o `fetch`, `POST /comments/:id/edit` serve o
   `<form>` sem JS — mesma autorização nos dois, porque `requireOwnComment` é middleware.
4. Tentar apagar um comentário de outra pessoa (aba do Bruno): botão não aparece para ele; e
   `requireOwnComment` devolve **403** se for forçado — o teste cobre.
5. Curtir um comentário: mesma mecânica, mesmo handler, rota `/comments/:id/like`.

## Bloco 4 — Múltiplas fotos e carrossel (2 min)

1. Criar post com 2–3 fotos (`upload.array('images', N)`; cada arquivo passa pela mesma
   `ImageStorage` — mostrar a porta em `src/uploads/`).
2. No feed, o carrossel: setas, indicadores, teclado ← →, e o contador "Foto 1 de 2" para leitor de
   tela. Com 1 foto não existe carrossel; com 0, nada.
3. Frase: *"o storage não mudou; mudou quantos arquivos chegam por requisição"*.

## Bloco 5 — Scroll infinito (2 min)

1. Rolar até o fim do feed: os próximos posts entram **sem** reload.
2. Network: **uma** requisição `GET /feed/more?cursor=...`, resposta `text/html` (fragmento) e header
   `X-Next-Cursor`.
3. Explicar o cursor composto (`createdAt` + `id`): `createdAt` no SQLite tem resolução de segundo,
   então só data repetiria ou pularia post (ADR-0010).
4. Curtir um post que **veio** do scroll: funciona sem nenhum listener novo — é a delegação de eventos
   no `#feed` (pergunta 4 da discussão obrigatória).
5. No fim da lista: "Você chegou ao fim do feed".

## Bloco 6 — Ordenação de comentários (1 min)

1. Na página de um post, alternar *mais antigos* / *mais curtidos*: a lista troca **sem** reload
   (`GET /posts/:id/comments?sort=likes` com `Accept: text/html`).
2. Desligar o JavaScript (DevTools → Settings → Disable JavaScript) e clicar de novo: a página
   recarrega já ordenada — é o mesmo link, com `href` de verdade.
3. Mostrar o desempate no código: `[{ likes: { _count: 'desc' } }, { createdAt: 'desc' }, { id: 'desc' }]`.

## Bloco 7 — Contador de novidades (2 min)

1. Na aba do Bruno, curtir e comentar um post da Carla.
2. Na aba da Carla (sessão anterior já "vista"), recarregar o feed: selo **"2 novas"** no header, com
   `title` detalhando ("1 curtida e 1 comentário…").
3. Recarregar de novo: o selo **some** — o acesso consumiu (`lastSeenAt`), e o número é derivado de
   `createdAt` por `count()`, sem contador materializado (ADR-0012).
4. Abrir a página do post com novidade pendente: o selo aparece e **não** consome.

## Bloco 8 — Autorização e testes (1 min)

1. `requireAuth` nas rotas de escrita; sessão como única fonte de `authorId`/`userId` — citar o teste
   "a autoria vem da sessão, não do corpo".
2. Rodar `npm test` na tela: **165 testes em 17 arquivos**, incluindo a suíte da Aula 05 sem regressão.
3. Fechar apontando `docs/adr/` (12 ADRs) e `docs/ENTREGA.md` (mapa item → arquivo → teste).

## Checklist de entrega

- [ ] `npm test` verde **na máquina de quem entrega** (não só no CI): 17 arquivos, 165 testes.
- [ ] `npx tsc --noEmit` sem saída.
- [ ] `npx prisma migrate status` → "Database schema is up to date".
- [ ] `npm run prisma:seed` roda do zero em banco novo (`rm dev.db` antes, se quiser provar).
- [ ] Repositório no GitHub com `main` igual ao `origin` (`git status` = "nothing to commit").
- [ ] `README.md` com o link para `docs/` e a seção do Trabalho II (o patch `readme-trabalho-ii.patch`
      aplica isso; se não aplicar, conferir se o README mudou).
- [ ] `docs/ENTREGA.md` atualizado com a data e os números da suíte do dia da gravação.
- [ ] Vídeo de ~15 min, com áudio, cobrindo os 8 blocos acima.
- [ ] Nome do arquivo do vídeo e link (Drive/YouTube não listado) anotados onde o professor pediu.
- [ ] Se o professor pedir o vídeo no repositório: **não** commitar o vídeo (tamanho); usar link.

## Riscos de gravação (e como evitar)

| Risco | Prevenção |
| --- | --- |
| Porta 3003 ocupada por um servidor antigo | `ss -ltnp \| grep 3003` e `kill` antes de gravar |
| Suíte vermelha por cliente Prisma velho | `npx prisma generate` antes de `npm test` |
| Demonstração de novidades não mostra nada | a sessão precisa ter `lastSeenAt` anterior: abrir o feed **antes** de gerar a atividade |
| Esquecer de mostrar o DevTools | deixar a aba Network aberta e "Preserve log" ligado desde o início |
| Estourar 15 min | o bloco 3 e o 5 são os que rendem; cortar o 4 (carrossel) se precisar |
