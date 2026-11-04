# Entrega do Trabalho II — revisão item por item

Revisão feita contra `TRABALHOS/TRABALHO II.md` (enunciado do professor), com resultados **medidos**,
não declarados. Data da revisão: 31/10/2026.

## Veredito

**As 10 atividades obrigatórias estão implementadas e cobertas por teste.**
Não há marcador de pendência no código (`TODO`, `FIXME`, `NotImplemented`) nem teste pulado.
O que resta é **entrega operacional** (gravação de 15 min) e uma lacuna conhecida fora do escopo do
enunciado, listada no fim.

## 1. Atividades obrigatórias

| # | Atividade | Implementação | Teste |
| --- | --- | --- | --- |
| 1 | Curtidas em posts | `src/likes/LikeController.ts` (`togglePostLike`, `unlikePost`), `src/likes/likeRoutes.ts` — `POST`/`DELETE /posts/:id/like` | `likes.routes.test.ts` (10) |
| 2 | Comentários em posts | `src/comments/CommentController.ts` (`create`, `listByPost`, `remove`), `commentRoutes.ts` — `POST`/`GET /posts/:id/comments`, `DELETE /comments/:id` | `comments.routes.test.ts` (25) |
| 3 | Curtidas em comentários | `LikeController.toggleCommentLike`/`unlikeComment`/`commentLikeState` — `POST`/`DELETE /comments/:id/like` | `comment-likes.routes.test.ts` (10) |
| 4 | Múltiplas fotos | `PostImage` (1:N, `order`) + migração com passo de dados; `upload.array('images', N)` em `src/uploads/upload.ts` | `post-images.test.ts` (7) |
| 5 | Carrossel | `src/views/partials/carousel.ejs` + `public/carousel.js` (só quando > 1 foto) | `post-images.test.ts` + verificação no navegador |
| 6 | Scroll infinito | `UserController.feedPage` (cursor composto), `GET /feed/more`, `public/feed.js` (`IntersectionObserver`) | `feed-pagination.test.ts` (7) |
| 7 | Edição de comentário | `CommentController.update` — `PATCH /comments/:id` + fallback `POST /comments/:id/edit` | `comments.routes.test.ts` (7 testes do bloco PATCH) |
| 8 | Atualização otimista | `toggleLike` em `public/feed.js`: pinta antes, reverte no erro | verificação no navegador (DevTools) |
| 9 | Ordenar por curtidas | `src/comments/commentListing.ts` + toggle na página do post | `comment-sort-likes.routes.test.ts` (17) |
| 10 | Contador de novidades | `src/notifications/NotificationController.ts` + `partials/novidades.ejs` | `notifications.test.ts` (8) |

As atividades 1 → 6 dependem umas das outras, e foram feitas nessa ordem. As 7 → 10 vêm depois.

## 2. Critérios de avaliação

| Critério | Evidência |
| --- | --- |
| **Testes passam** (sem regressão da Aula 05) | `npm test` → **17 arquivos, 165 testes, 0 falhas, 0 pulados**. A suíte da Aula 05 (`auth`, `users`, `posts`, `pagination`, `errors`, `schema`) continua inteira e verde. |
| **Cobertura mantida** | Caminho feliz **e** de erro em cada funcionalidade nova: sem sessão (**401 no `fetch`, 302 na navegação**), alheio (403), inválido (400), inexistente (404). Cobertura: 92,84% statements · 80,39% branches · 96,26% functions · 92,73% lines. |
| **Autorização pela sessão** | `authorId`/`userId` saem de `req.session.userId` na borda; o corpo é ignorado — há teste explícito ("a autoria vem da sessão, não do corpo") em comentários e curtidas. |
| **Fronteira de módulo** | Tabela "De → para" em `docs/arquitetura/c4.md`; `likes/` e `comments/` colaboram pelo `PrismaClient`, não por import de Controller (ADR-0001). |
| **Migração sem perda** | `prisma/migrations/20261031230000_add_post_image/migration.sql` tem passo de dados (`INSERT ... SELECT` de `Post.imageUrl` para `PostImage`, `order = 0`) **antes** da reconstrução que remove a coluna (ADR-0003). Reproduzido num banco descartável com o schema antigo: post com `imageUrl = 'uploads/antiga.png'` virou `PostImage(url, order=0, postId=1)`, o post sem foto continuou sem foto, os dois posts sobreviveram e a coluna desapareceu. **Não há teste automatizado** disso: o `test.db` nasce vazio e o `INSERT` legitimamente não seleciona nada lá. |
| **UI sem reload** | Verificado no DevTools: curtir, comentar, editar, carregar mais posts e ordenar disparam **só** `fetch`/`XHR`, com a URL e o marcador de navegação intactos — no feed **e** na página do post. |
| **Registro de decisões** | As 4 perguntas da discussão obrigatória estão respondidas no `README.md` (seção "Discussão obrigatória — Trabalho II") **e** viraram ADRs: 0001 (módulos), 0003 (migração com dados), 0004 (fetch × form), além de 0002, 0005, 0008–0012. |

## 3. Discussão obrigatória — onde cada resposta está registrada

| Pergunta do enunciado | Resposta | Registro formal |
| --- | --- | --- |
| 1. `LikeController`/`CommentController` como módulos ou dentro de `PostController`? | módulos novos, com `PrismaClient` por injeção | ADR-0001 |
| 2. Migração com passo de dados × `migrate reset`? | passo de dados; `reset` só em desenvolvimento | ADR-0003 |
| 3. Por que `fetch`, e o que o cliente passa a ter de tratar? | fluidez; em troca: estado de carregando, erro de rede, duplo clique, `credentials` | ADR-0004 |
| 4. Delegação de eventos para posts inseridos depois | um listener no ancestral estável (`#feed`) | ADR-0004 |

## 4. Desvios conscientes do enunciado

O enunciado sugere nomes e formatos; três foram trocados de propósito, com o custo registrado:

| Enunciado | O que foi feito | Por quê |
| --- | --- | --- |
| model `CommentLike` (item 3) | um único `Like` com alvo exclusivo (`postId` **ou** `commentId`, com `CHECK`) — ADR-0002 | evita duas tabelas quase idênticas e duas rotas de contagem; o custo é uma constraint a mais no schema |
| `GET /api/feed?cursor=&limit=` devolvendo os próximos posts (item 6) | `GET /feed/more` devolvendo **fragmento HTML** com `X-Next-Cursor` — ADR-0010 | medido: card renderizado 4.940 B / 1.537 B gzip contra JSON 264 B / 208 B; o JSON só compensa com segundo consumidor, que não existe. O custo é o endpoint servir só a este cliente |
| "ordem por data" como padrão, curtidas como opção (item 9) | toggle *mais antigos / mais curtidos* na página do post, com `?sort=likes` e fragmento — ADR-0011 | sem interface, o item não apareceria para quem só navega |

## 5. Resultados brutos (31/10/2026)

```
$ npm test
 Test Files  17 passed (17)
      Tests  165 passed (165)

$ npx tsc --noEmit
(sem saída)

$ npx vitest run --coverage --coverage.reportOnFailure
Statements   : 92.84% ( 506/545 )
Branches     : 80.39% ( 242/301 )
Functions    : 96.26% ( 129/134 )
Lines        : 92.73% ( 498/537 )
```

Cobertura baixa em `src/uploads/s3Storage.ts` e `src/uploads/ImageStorage.ts` (0%): o adaptador S3 exige
credenciais da AWS e a porta é uma interface sem código executável. O adaptador local, que é o usado em
desenvolvimento e nos testes, está em 100%.

## 6. Lacunas conhecidas (declaradas, não escondidas)

1. **Arquivo órfão no upload** (`E0d`, cartão bloqueado): `POST /posts` com `content` vazio e arquivo
   válido grava a imagem em `uploads/` antes de falhar na validação — o arquivo fica sem dono. Corrigir
   exige `remove()` na porta `ImageStorage`. **Não é um item do enunciado**, mas é um defeito real.
2. **`/feed/more` e o fragmento de comentários não têm rate limit** e não são cacheáveis (dependem da
   sessão). Aceitável no escopo do trabalho.
3. **`?sort=likes&order=asc` é ignorado em silêncio** (sempre "mais curtidos primeiro", com `meta`
   reportando `order: desc`). Decisão registrada no ADR-0011.
4. **A página do post carrega `feed.js` desde o E7**; até então curtir/comentar ali recarregava a
   página. A verificação do critério "sem reload" foi feita nas duas telas depois da correção.
