// Вход. Планшеты — общий токен TABLET_TOKEN (заголовок Authorization: Bearer …).
// Проверяющие в админке — имя и пароль (Basic, окно браузера), пароли хранятся только хешем в DATA_DIR/admins.json.
import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const file = `${process.env.DATA_DIR ?? './data'}/admins.json`;
type Admins = Record<string, string>; // имя -> salt:hash
const load = (): Admins => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {});

export function addAdmin(name: string, password: string) {
  const salt = randomBytes(16).toString('hex');
  const all = load();
  all[name] = `${salt}:${scryptSync(password, salt, 32).toString('hex')}`;
  writeFileSync(file, JSON.stringify(all, null, 2), { mode: 0o600 });
}

export function adminFrom(header?: string): string | null {
  if (!header?.startsWith('Basic ')) return null;
  const [name, ...rest] = Buffer.from(header.slice(6), 'base64').toString('utf8').split(':');
  const stored = load()[name];
  if (!stored) return null;
  const [salt, hash] = stored.split(':');
  const got = scryptSync(rest.join(':'), salt, 32);
  return timingSafeEqual(got, Buffer.from(hash, 'hex')) ? name : null;
}

export function tabletOk(header?: string): boolean {
  const token = process.env.TABLET_TOKEN;
  if (!token || !header?.startsWith('Bearer ')) return false;
  const a = Buffer.from(header.slice(7)), b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}
