/**
 * Testes da função "dicas-ia" com o Supabase e a Anthropic SIMULADOS (nada sai para a internet).
 * Rodar (precisa do Deno): deno test --allow-env --node-modules-dir=none supabase/functions/dicas-ia/
 */
import assert from 'node:assert/strict';

Deno.env.set('SUPABASE_URL', 'https://teste.supabase.co');
Deno.env.set('SUPABASE_ANON_KEY', 'chave-publica-de-teste');
Deno.env.set('ANTHROPIC_API_KEY', 'sk-ant-de-teste');

const { handler, validate } = await import('./index.ts');

type Scenario = {
  user?: boolean;
  consent?: boolean | string;
  remaining?: number;
  anthropicStatus?: number;
  anthropicBody?: Record<string, unknown>;
};

const okMessage = (text: string, stop_reason = 'end_turn') => ({
  id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-haiku-5-5',
  content: [{ type: 'thinking', thinking: '', signature: 'sig' }, { type: 'text', text }],
  stop_reason, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 5 },
});

/** Troca o fetch por um falso que responde como Supabase/Anthropic e guarda o que foi enviado à IA. */
function mockFetch(s: Scenario) {
  const sentToAI: Record<string, unknown>[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (async (input: Request | URL | string, init?: RequestInit) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const reply = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'retry-after-ms': '1' } });

    if (url.pathname === '/auth/v1/user') {
      return s.user === false ? reply({ message: 'invalid JWT' }, 401) : reply({ id: 'u1', aud: 'authenticated', role: 'authenticated' });
    }
    if (url.pathname === '/rest/v1/user_settings') {
      const row = { ai_consent_at: s.consent === false ? null : typeof s.consent === 'string' ? s.consent : '2026-11-30T19:00:00Z' };
      return (request.headers.get('accept') ?? '').includes('vnd.pgrst.object') ? reply(row) : reply([row]);
    }
    if (url.pathname === '/rest/v1/rpc/consume_ai_quota') return reply(s.remaining ?? 19);
    if (url.hostname === 'api.anthropic.com') {
      sentToAI.push(await request.json());
      return reply(s.anthropicBody ?? okMessage('Dá sim: sobram R$ 600,00 no mês.'), s.anthropicStatus ?? 200);
    }
    throw new Error(`URL inesperada: ${request.url}`);
  }) as typeof fetch;
  return { sentToAI, restore: () => (globalThis.fetch = original) };
}

const summary = { hoje: '2026-11-30', etapa: { numero: 3 }, renda_mensal: 4000 };
const post = (body: unknown, auth = 'Bearer token-da-pessoa') =>
  new Request('https://teste.supabase.co/functions/v1/dicas-ia', {
    method: 'POST',
    headers: { Authorization: auth, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
const chat = { mode: 'chat', summary, messages: [{ role: 'user', content: 'Posso comprar uma TV de R$ 2.000?' }] };

Deno.test('validate: aceita chat e análise bem formados e recusa o resto', () => {
  assert.equal(validate(chat), null);
  assert.equal(validate({ mode: 'analise', summary }), null);
  assert.ok(validate({ mode: 'outro', summary }));
  assert.ok(validate({ mode: 'chat', summary, messages: [] }));
  assert.ok(validate({ mode: 'chat', summary, messages: [{ role: 'assistant', content: 'oi' }] }));
  assert.ok(validate({ mode: 'chat', summary, messages: [{ role: 'user', content: 'x'.repeat(1501) }] }));
  assert.ok(validate({ mode: 'chat', summary: { grande: 'x'.repeat(16000) }, messages: chat.messages }));
});

Deno.test('OPTIONS responde com CORS (o app na web precisa disso)', async () => {
  const res = await handler(new Request('https://x', { method: 'OPTIONS' }));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), '*');
});

Deno.test('sem login: 401 e não chama a IA', async () => {
  const mock = mockFetch({ user: false });
  try {
    const res = await handler(post(chat));
    assert.equal(res.status, 401);
    assert.equal(mock.sentToAI.length, 0);
  } finally {
    mock.restore();
  }
});

Deno.test('sem autorização da pessoa: 403 e não chama a IA', async () => {
  const mock = mockFetch({ consent: false });
  try {
    const res = await handler(post(chat));
    assert.equal(res.status, 403);
    assert.equal((await res.json()).error, 'consent');
    assert.equal(mock.sentToAI.length, 0);
  } finally {
    mock.restore();
  }
});

Deno.test('limite do dia atingido: 429 e não chama a IA', async () => {
  const mock = mockFetch({ remaining: -1 });
  try {
    const res = await handler(post(chat));
    assert.equal(res.status, 429);
    assert.match((await res.json()).message, /perguntas de hoje/);
    assert.equal(mock.sentToAI.length, 0);
  } finally {
    mock.restore();
  }
});

Deno.test('chat: usa o Haiku 5.5, manda os dados na 1ª mensagem e devolve só o texto', async () => {
  const mock = mockFetch({ remaining: 7 });
  try {
    const res = await handler(post(chat));
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { reply: 'Dá sim: sobram R$ 600,00 no mês.', remaining: 7, actions: [] });
    const sent = mock.sentToAI[0] as {
      model: string; output_config: { effort: string }; system: { cache_control: unknown; text: string }[];
      messages: { content: { text: string }[] }[]; tools: { name: string; strict: boolean }[];
    };
    assert.deepEqual(sent.tools.map((tool) => tool.name), ['registrar_lancamento', 'criar_caixinha', 'guardar_na_caixinha', 'ajustar_orcamento']);
    assert.ok(sent.tools.every((tool) => tool.strict));
    assert.equal(sent.model, 'claude-haiku-5-5');
    assert.equal(sent.output_config.effort, 'low');
    assert.deepEqual(sent.system[0].cache_control, { type: 'ephemeral' });
    assert.match(sent.system[0].text, /Você é a Heidi/);
    assert.match(sent.system[0].text, /consultor registrado na CVM/);
    assert.match(sent.messages[0].content[0].text, /<dados_financeiros>[\s\S]*"renda_mensal":4000/);
    assert.equal(sent.messages[0].content[1].text, 'Posso comprar uma TV de R$ 2.000?');
  } finally {
    mock.restore();
  }
});

Deno.test('análise do mês: pede as três partes, com um pouco mais de reflexão', async () => {
  const mock = mockFetch({ anthropicBody: okMessage('O que foi bem:\n• ...') });
  try {
    const res = await handler(post({ mode: 'analise', summary }));
    assert.equal(res.status, 200);
    const sent = mock.sentToAI[0] as { output_config: { effort: string }; messages: { content: { text: string }[] }[]; tools?: unknown };
    assert.equal(sent.output_config.effort, 'medium');
    assert.equal(sent.tools, undefined); // análise não propõe ações
    assert.match(sent.messages[0].content[1].text, /Próximos 3 passos/);
  } finally {
    mock.restore();
  }
});

Deno.test('IA recusou: resposta educada em vez de erro', async () => {
  const mock = mockFetch({ anthropicBody: okMessage('', 'refusal') });
  try {
    const res = await handler(post(chat));
    assert.match((await res.json()).reply, /não consigo atender/);
  } finally {
    mock.restore();
  }
});

Deno.test('chave inválida ou expirada: mensagem clara', async () => {
  const mock = mockFetch({ anthropicStatus: 401, anthropicBody: { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } } });
  const log = console.error;
  console.error = () => {};
  try {
    const res = await handler(post(chat));
    assert.equal(res.status, 500);
    assert.equal((await res.json()).error, 'config');
  } finally {
    console.error = log;
    mock.restore();
  }
});

Deno.test('IA ocupada (429): pede para tentar de novo', async () => {
  const mock = mockFetch({ anthropicStatus: 429, anthropicBody: { type: 'error', error: { type: 'rate_limit_error', message: 'slow down' } } });
  try {
    const res = await handler(post(chat));
    assert.equal(res.status, 503);
    assert.equal((await res.json()).error, 'busy');
  } finally {
    mock.restore();
  }
});

Deno.test('autorização antiga (antes das ações): 403 pedindo para autorizar de novo', async () => {
  const mock = mockFetch({ consent: '2026-11-30T12:00:00Z' });
  try {
    const res = await handler(post(chat));
    assert.equal(res.status, 403);
    assert.match((await res.json()).message, /autorize de novo/);
    assert.equal(mock.sentToAI.length, 0);
  } finally {
    mock.restore();
  }
});

Deno.test('ações: só PROPÕE (devolve para o app confirmar), no máximo 3, e ignora ferramentas desconhecidas', async () => {
  const tool = (id: string, name: string, input: unknown) => ({ type: 'tool_use', id, name, input });
  const lancamento = { tipo: 'gasto', valor: 45, data: '2026-11-29', categoria: 'Mercado', descricao: 'Mercado', pagar_com: 'Nubank' };
  const body = {
    ...okMessage(''),
    stop_reason: 'tool_use',
    content: [
      { type: 'text', text: 'Montei o registro: confere aqui embaixo.' },
      tool('t1', 'registrar_lancamento', lancamento),
      tool('t2', 'apagar_tudo', {}),
      tool('t3', 'guardar_na_caixinha', { caixinha: 'Reserva', valor: 200 }),
      tool('t4', 'ajustar_orcamento', { valor: 3000 }),
      tool('t5', 'criar_caixinha', { nome: 'Viagem', meta: 5000, prazo: null, valor_inicial: null }),
    ],
  };
  const mock = mockFetch({ anthropicBody: body });
  try {
    const res = await handler(post({ ...chat, messages: [{ role: 'user', content: 'gastei 45 no mercado ontem no Nubank' }] }));
    const result = await res.json();
    assert.equal(res.status, 200);
    assert.equal(result.reply, 'Montei o registro: confere aqui embaixo.');
    assert.deepEqual(result.actions.map((a: { name: string }) => a.name), ['registrar_lancamento', 'guardar_na_caixinha', 'ajustar_orcamento']);
    assert.deepEqual(result.actions[0], { id: 't1', name: 'registrar_lancamento', input: lancamento });
  } finally {
    mock.restore();
  }
});

Deno.test('ações sem texto: a Heidi ainda diz para conferir', async () => {
  const body = { ...okMessage(''), stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'ajustar_orcamento', input: { valor: 3000 } }] };
  const mock = mockFetch({ anthropicBody: body });
  try {
    const result = await (await handler(post(chat))).json();
    assert.match(result.reply, /Confere e confirma/);
    assert.equal(result.actions.length, 1);
  } finally {
    mock.restore();
  }
});
