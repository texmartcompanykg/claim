// Проверка сервера на заглушке 1С: npx tsx test.ts
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
process.env.NODE_ENV = 'test';
process.env.DATA_DIR = mkdtempSync(`${tmpdir()}/spec-`);
process.env.TABLET_TOKEN = 'tablet-test-token';
delete process.env.ONEC_ODATA_URL;
const { server, refresh } = await import('./index.ts');
const { addAdmin } = await import('./auth.ts');
const { stubWritten } = await import('./odata.ts');
const { newIntake } = await import('../app/src/data.ts');
addAdmin('Жанара', 'пароль-123');
await refresh();
await new Promise<void>((r) => server.listen(0, r));
const port = (server.address() as { port: number }).port;
const url = (p: string) => `http://127.0.0.1:${port}${p}`;
const tab = { Authorization: 'Bearer tablet-test-token', 'Content-Type': 'application/json' };
const adm = { Authorization: 'Basic ' + Buffer.from('Жанара:пароль-123').toString('base64'), 'Content-Type': 'application/json' };
let fail = 0;
const eq = (name: string, got: unknown, want: unknown) => { if (JSON.stringify(got) !== JSON.stringify(want)) { fail++; console.log('FAIL', name, JSON.stringify(got), '≠', JSON.stringify(want)); } };
const post = async (p: string, h: Record<string, string>, b: unknown) => { const r = await fetch(url(p), { method: 'POST', headers: h, body: JSON.stringify(b) }); return { code: r.status, data: await r.json().catch(() => null) }; };

// Без токена — нельзя.
eq('без токена', (await post('/api/intakes', { 'Content-Type': 'application/json' }, {})).code, 401);

// Чистая приёмка — сразу в 1С.
const ok = newIntake(); ok.models = ok.models.slice(1); ok.models[0].sources = structuredClone((await import('../app/src/data.ts')).FRAI); ok.models[0].bags = [1, 2, 3];
let r = await post('/api/intakes', tab, { intake: ok, login: '26' });
eq('чистая -> sent', [r.code, r.data.status, r.data.Ошибка], [200, 'sent', '']);
eq('записано в 1С', stubWritten.map((b) => b.Ref_Key), [ok.guid]);
eq('повтор не дублирует', (await post('/api/intakes', tab, { intake: ok, login: '26' })).data.status, 'sent');
eq('в 1С одна запись', stubWritten.length, 1);

// Критичная — ждёт проверяющего, в 1С не уходит.
const bad = newIntake(); bad.models[0].sources = structuredClone(bad.models[0].sources); bad.models[0].sources.label = { ...bad.models[0].sources.label, brand: 'Zara' };
r = await post('/api/intakes', tab, { intake: bad, login: '26' });
eq('критичная -> review', r.data.status, 'review');
eq('админка без входа', (await fetch(url('/api/admin/queue'))).status, 401);
const q = await (await fetch(url('/api/admin/queue'), { headers: adm })).json();
eq('в очереди две', q.length, 2);
eq('отказ без комментария', (await post(`/api/admin/intakes/${bad.guid}/decision`, adm, { kind: 'reject' })).code, 400);
await post(`/api/admin/intakes/${bad.guid}/note`, adm, { text: 'Позвонила клиенту' });
r = await post(`/api/admin/intakes/${bad.guid}/decision`, adm, { kind: 'accept' });
eq('принята -> sent', [r.data.status, r.data.decision.who, r.data.notes.length], ['sent', 'Жанара', 1]);
eq('решение второй раз', (await post(`/api/admin/intakes/${bad.guid}/decision`, adm, { kind: 'reject', comment: 'x' })).code, 409);

// Неизвестный клиент — ошибка с понятным текстом, повтор после исправления справочника.
const unk = newIntake(); unk.sender = 'ZZ999 Нет такого'; unk.models = ok.models;
r = await post('/api/intakes', tab, { intake: unk, login: '26' });
eq('нет клиента', [r.data.status, r.data.Ошибка], ['error', 'Нет в 1С: Отправитель ZZ999']);
eq('статус по guid', (await (await fetch(url(`/api/intakes/${unk.guid}`), { headers: tab })).json()).status, 'error');
eq('справочники планшету', (await (await fetch(url('/api/refs'), { headers: tab })).json()).clients.length > 0, true);
eq('приложение отдаётся', (await fetch(url('/'))).status, 200);
eq('админка без входа', (await fetch(url('/admin/'))).status, 401);
eq('админка со входом', (await fetch(url('/admin/'), { headers: adm })).status, 200);

server.close();
console.log(fail ? `${fail} ошибок` : 'все проверки сервера прошли');
process.exit(fail ? 1 : 0);
