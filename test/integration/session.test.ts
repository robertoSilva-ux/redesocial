import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { PrismaClient } from '@prisma/client';
import { createServer } from '../../src/server.js';
import { createTestPrismaClient, resetDatabase } from '../helpers/testDb.js';
import { FakeImageStorage } from '../helpers/fakeImageStorage.js';
import { registerAndLogin } from '../helpers/auth.js';

/**
 * Configuração da sessão e a resposta de `requireAuth` para os dois clientes.
 *
 * Três correções que estes testes travam (achadas na revisão do E7):
 *
 * 1. `requireAuth` respondia **302** também para `fetch`. O cliente seguia o
 *    redirect, recebia a página de login com `200` e estourava no `res.json()`,
 *    então uma sessão expirada aparecia como "não foi possível" em vez de
 *    "sua sessão expirou". Agora é `401` para quem pede JSON.
 * 2. `saveUninitialized` estava `true` (com comentário dizendo o contrário):
 *    todo visitante anônimo ganhava sessão e cookie, o que num `MemoryStore`
 *    é vazamento de memória.
 * 3. `sameSite` não era declarado — a proteção contra POST cross-site ficava
 *    dependendo do default do navegador. Agora é explícito no código.
 */

const prisma: PrismaClient = createTestPrismaClient();
const app = createServer(prisma, new FakeImageStorage());

beforeEach(async () => {
  await resetDatabase(prisma);
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('cookie de sessão', () => {
  it('visitante anônimo não ganha sessão nem cookie (saveUninitialized: false)', async () => {
    const res = await request(app).get('/login');

    expect(res.status).toBe(200);
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('login emite cookie HttpOnly e SameSite=Lax', async () => {
    const res = await request(app)
      .post('/register')
      .type('form')
      .send({ name: 'Fulana', email: 'fulana@exemplo.com', password: 'senha123' });

    const cookies = res.headers['set-cookie'] as unknown as string[];
    const sessao = cookies.find((c) => c.startsWith('connect.sid='));

    expect(sessao).toBeDefined();
    expect(sessao).toMatch(/HttpOnly/i);
    expect(sessao).toMatch(/SameSite=Lax/i);
  });
});

describe('requireAuth responde ao cliente, não só ao navegador', () => {
  it('GET / sem sessão: 401 + JSON para o fetch, 302 /login para a navegação', async () => {
    const fetch = await request(app).get('/').set('Accept', 'application/json');
    const navegacao = await request(app).get('/').set('Accept', 'text/html');

    expect(fetch.status).toBe(401);
    expect(fetch.body).toEqual({ error: 'Autenticação necessária' });
    expect(fetch.headers.location).toBeUndefined(); // não redireciona

    expect(navegacao.status).toBe(302);
    expect(navegacao.headers.location).toBe('/login');
  });

  it('rota de página protegida segue a mesma regra', async () => {
    const fetch = await request(app).get('/posts/1').set('Accept', 'application/json');
    const navegacao = await request(app).get('/posts/1');

    expect(fetch.status).toBe(401);
    expect(navegacao.status).toBe(302);
    expect(navegacao.headers.location).toBe('/login');
  });

  it('escrita sem sessão: 401 JSON no fetch e 302 no formulário', async () => {
    const { userId } = await registerAndLogin(app, prisma, 'alvo@exemplo.com', 'Alvo');
    await prisma.post.create({ data: { content: 'post alvo', authorId: userId } });

    const fetch = await request(app).post('/follow').set('Accept', 'application/json').send({ targetId: userId });
    const formulario = await request(app).post('/follow').type('form').send({ targetId: userId });

    expect(fetch.status).toBe(401);
    expect(formulario.status).toBe(302);
  });

  it('com sessão, a mesma rota continua funcionando (nothing quebrou no caminho feliz)', async () => {
    const { agent } = await registerAndLogin(app, prisma, 'logada@exemplo.com', 'Logada');

    const res = await agent.get('/').set('Accept', 'text/html');

    expect(res.status).toBe(200);
    expect(res.text).toContain('Rede social');
  });
});
