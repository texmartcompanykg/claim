// Сервер приложения «Спецификатор»: принимает спецификации с планшетов, держит очередь проверки для админки,
// читает справочники 1С и записывает спецификации в 1С по OData (решение владельца 03.12.2026).
// Отдаёт и собранное приложение (app/dist): админка — по адресу /#admin.
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import type { Intake } from '../app/src/data.ts';
import { checkModels } from '../app/src/rules.ts';
import { docDate, toODataSpec } from '../app/src/onec-post.ts';
import { STUB, WRITES, loadDirectory, refsFor, userFor, writeSpec, type Directory } from './odata.ts';
import { get, list, save, type Rec, type Decision } from './store.ts';
import { adminFrom, tabletOk } from './auth.ts';

const PORT = Number(process.env.PORT ?? 8080);
const STATIC = process.env.STATIC_DIR ?? new URL('../app/dist/', import.meta.url).pathname;
const now = () => new Date().toLocaleString('ru-RU', { timeZone: 'Asia/Bishkek', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

// --- Справочники 1С: при запуске и раз в 10 минут ---
let dir: Directory | null = null;
let dirError = '';
async function refresh() {
  try { dir = await loadDirectory(); dirError = ''; } catch (e) { dirError = String(e); console.error('Справочники 1С:', dirError); }
}

// --- Отправка в 1С: очередь, повтор через 1, 5, 15, 60 минут ---
const BACKOFF = [60e3, 5 * 60e3, 15 * 60e3, 60 * 60e3];
export async function sendOne(r: Rec): Promise<Rec> {
  if (!dir) return r;
  const user = await userFor(dir, r.login);
  const { body, missing } = toODataSpec(r.intake, user, refsFor(dir, docDate(r.number)));
  if (missing.length) { r.status = 'error'; r.error = `Нет в 1С: ${missing.join(', ')}`; save(r); return r; }
  try {
    await writeSpec(body);
    r.status = 'sent'; r.error = ''; r.sentAt = new Date().toISOString();
  } catch (e) {
    const msg = String(e);
    // Проведённый документ правит офис — повторять бессмысленно.
    if (msg.includes('проведена')) { r.status = 'error'; r.error = msg.replace(/^Error: /, ''); }
    else { r.error = msg.replace(/^Error: /, ''); r.nextTry = Date.now() + BACKOFF[Math.min(r.attempts, BACKOFF.length - 1)]; r.attempts++; }
  }
  save(r);
  return r;
}
let busy = false;
async function pump() {
  if (busy) return; busy = true;
  try { for (const r of list(['queued'])) if (r.nextTry <= Date.now()) await sendOne(r); } finally { busy = false; }
}

// --- HTTP ---
const json = (res: ServerResponse, code: number, data: unknown) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(data)); };
async function body(req: IncomingMessage): Promise<any> {
  const chunks: Buffer[] = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > 50e6) throw new Error('Слишком большой запрос'); chunks.push(c as Buffer); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}
const answer = (r: Rec) => ({ guid: r.guid, Номер: r.number, status: r.status, Ошибка: r.status === 'error' ? r.error : '' });

const specifierName = (login: string) => String(dir?.users.find((u) => String(u.Code) === login || String(u.Description) === login)?.Description ?? login);
// Для админки: без фото в списке, фото — в карточке.
const brief = (r: Rec) => ({
  guid: r.guid, number: r.number, status: r.status, error: r.error, level: r.level, client: r.intake.sender, receiver: r.intake.receiver,
  warehouse: r.intake.warehouse, city: r.intake.city, specifier: specifierName(r.login), time: r.intake.createdAt, places: r.intake.places.length,
  goods: [...new Set(r.intake.places.map((p) => p.goods))].join(', '), models: r.intake.models, notes: r.notes, decision: r.decision,
});

async function api(req: IncomingMessage, res: ServerResponse, path: string) {
  // Планшет (Capacitor) ходит с другого источника (https://localhost): разрешаем ему адреса планшетов, не админки.
  if (!path.startsWith('/api/admin')) {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  }
  // Планшеты
  if (path === '/api/intakes' && req.method === 'POST') {
    if (!tabletOk(req.headers.authorization)) return json(res, 401, { error: 'Нет доступа' });
    const { intake, login } = (await body(req)) as { intake: Intake; login: string };
    if (!intake?.guid || !intake.number) return json(res, 400, { error: 'Нет guid или номера' });
    const was = get(intake.guid);
    if (was && ['sent', 'redo', 'rejected'].includes(was.status)) return json(res, 200, answer(was)); // повтор той же отправки
    const level = checkModels(intake.models).level;
    const r: Rec = {
      guid: intake.guid, number: intake.number, login: String(login ?? ''), intake, level,
      status: level === 'critical' ? 'review' : 'queued', error: '', notes: was?.notes ?? [], attempts: 0, nextTry: 0,
      createdAt: was?.createdAt ?? new Date().toISOString(),
    };
    save(r);
    if (r.status === 'queued') await sendOne(r);
    return json(res, 200, answer(get(r.guid)!));
  }
  if (path.startsWith('/api/intakes/') && req.method === 'GET') {
    if (!tabletOk(req.headers.authorization)) return json(res, 401, { error: 'Нет доступа' });
    const r = get(decodeURIComponent(path.split('/')[3]));
    return r ? json(res, 200, answer(r)) : json(res, 404, { error: 'Нет такой спецификации' });
  }
  if (path === '/api/refs' && req.method === 'GET') {
    if (!tabletOk(req.headers.authorization)) return json(res, 401, { error: 'Нет доступа' });
    if (!dir) return json(res, 503, { error: 'Справочники 1С ещё не загружены', detail: dirError });
    const pick = (rows: Record<string, unknown>[], ...f: string[]) => rows.map((r) => Object.fromEntries(f.map((k) => [k, r[k]])));
    return json(res, 200, {
      at: dir.at, clients: pick(dir.clients, 'Code', 'Description', 'ДоставкаРассчитываетсяПо', 'ПолучательДолга'),
      points: pick(dir.points, 'Description'), warehouses: pick(dir.warehouses, 'Description'), cities: pick(dir.cities, 'Description'),
      goods: pick(dir.goods, 'Description'), packers: pick(dir.packers, 'Description'),
    });
  }

  // Админка
  const who = adminFrom(req.headers.authorization);
  if (path.startsWith('/api/admin')) {
    if (!who) { res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="Specifikator", charset="UTF-8"' }); return res.end(); }
    if (path === '/api/admin/me') return json(res, 200, { name: who, stub: STUB, writes: WRITES, refsAt: dir?.at ?? null, refsError: dirError });
    if (path === '/api/admin/queue' && req.method === 'GET') return json(res, 200, list().map(brief));
    const m = path.match(/^\/api\/admin\/intakes\/([^/]+)(?:\/(decision|note|retry))?$/);
    if (m) {
      const r = get(decodeURIComponent(m[1]));
      if (!r) return json(res, 404, { error: 'Нет такой спецификации' });
      if (!m[2] && req.method === 'GET') return json(res, 200, { ...brief(r), photos: r.intake.photos });
      if (req.method !== 'POST') return json(res, 405, { error: 'Только POST' });
      const b = await body(req);
      if (m[2] === 'note') {
        if (!String(b.text ?? '').trim()) return json(res, 400, { error: 'Пустая запись' });
        r.notes.push({ time: now(), who, text: String(b.text).trim() }); save(r); return json(res, 200, brief(r));
      }
      if (m[2] === 'decision') {
        if (r.status !== 'review') return json(res, 409, { error: 'Решение уже принято' });
        const kind = b.kind as Decision['kind'];
        if (!['accept', 'redo', 'reject'].includes(kind)) return json(res, 400, { error: 'Неизвестное решение' });
        if (kind !== 'accept' && !String(b.comment ?? '').trim()) return json(res, 400, { error: 'Нужен комментарий' });
        r.decision = { kind, who, time: now(), comment: String(b.comment ?? '').trim() };
        r.status = kind === 'accept' ? 'queued' : kind; r.nextTry = 0; save(r);
        if (kind === 'accept') await sendOne(r);
        return json(res, 200, brief(get(r.guid)!));
      }
      if (m[2] === 'retry') {
        if (r.status !== 'error' && r.status !== 'queued') return json(res, 409, { error: 'Нечего повторять' });
        r.status = 'queued'; r.nextTry = 0; r.attempts = 0; save(r);
        await refresh(); await sendOne(r);
        return json(res, 200, brief(get(r.guid)!));
      }
    }
  }
  if (path === '/api/health') return json(res, 200, { ok: true, stub: STUB, writes: WRITES, refsAt: dir?.at ?? null });
  return json(res, 404, { error: 'Нет такого адреса' });
}

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.woff': 'font/woff', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
async function files(req: IncomingMessage, res: ServerResponse, path: string) {
  // Админка — /admin/: браузер спрашивает имя и пароль проверяющего. Файлы приложения те же.
  if (path === '/admin') { res.writeHead(301, { Location: '/admin/' }); return res.end(); }
  if (path.startsWith('/admin/')) {
    if (!adminFrom(req.headers.authorization)) { res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="Specifikator", charset="UTF-8"', 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Нужен вход проверяющего'); }
    path = path.slice('/admin'.length) || '/';
  }
  const file = normalize(join(STATIC, path === '/' ? 'index.html' : path));
  if (!file.startsWith(normalize(STATIC))) return json(res, 403, { error: 'Нет доступа' });
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' });
    res.end(data);
  } catch { const data = await readFile(join(STATIC, 'index.html')); res.writeHead(200, { 'Content-Type': TYPES['.html'] }); res.end(data); }
}

export const server = createServer(async (req, res) => {
  const path = decodeURI(new URL(req.url ?? '/', 'http://x').pathname);
  try { if (path.startsWith('/api/')) await api(req, res, path); else await files(req, res, path); }
  catch (e) { console.error(e); if (!res.headersSent) json(res, 500, { error: String(e) }); }
});

if (process.env.NODE_ENV !== 'test') {
  if (!process.env.TABLET_TOKEN) console.warn('TABLET_TOKEN не задан: планшеты не смогут отправлять спецификации');
  console.log(STUB ? '1С: заглушка (ONEC_ODATA_URL не задан)' : WRITES ? '1С: OData, спецификации записываются' : '1С: OData, справочники из 1С, спецификации НЕ записываются (ONEC_WRITE не 1)');
  await refresh();
  setInterval(refresh, 10 * 60e3);
  setInterval(pump, 30e3);
  server.listen(PORT, () => console.log(`Сервер на порту ${PORT}`));
}
export { refresh, pump };
