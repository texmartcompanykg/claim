// Очередь приёмок для проверяющего. На сервере её даёт /api/admin/queue, без сервера (макет, разработка) — тестовые данные ниже.
import { FRAI, KIDDO } from '../data';
import type { Item, Model, Source } from '../rules';

export type Decision = 'accept' | 'redo' | 'reject';
export type Review = {
  guid?: string;
  status?: 'review' | 'queued' | 'sent' | 'error' | 'redo' | 'rejected';
  error?: string;
  number: string;
  client: string;
  phone: string;
  warehouse: string;
  specifier: string;
  time: string;
  places: number;
  goods: string;
  models: Model[];
  notes: { time: string; who: string; text: string }[];
  decision?: { kind: Decision; who: string; time: string; comment: string };
};

const jacket = (sources: Partial<Record<Source, Item>>): Model => ({ name: 'Куртка женская Frai', article: 'FR-2231', bags: [1, 2], sources });
const boots: Model = { name: 'Ботинки детские Kiddo', article: 'KD-118', bags: [3], sources: KIDDO };
const clone = (patch: (s: Partial<Record<Source, Item>>) => void) => {
  const s = structuredClone(FRAI);
  patch(s);
  return s;
};

export const QUEUE: Review[] = [
  {
    number: '26.261201071203', client: 'МП0811 ИП Осмонова Г.', phone: '+996 555 120 811', warehouse: 'Бишкек, ул. Горького',
    specifier: 'Айбек Токтогулов', time: '02.12, 00:07', places: 5, goods: 'Куртки женские',
    models: [jacket(clone((s) => { s.cz!.country = 'Китай'; s.tag!.country = 'Made in China'; })), boots], notes: [],
  },
  {
    number: '26.261201054410', client: 'РВБ1702 ИП Садыков Э.', phone: '+996 700 417 020', warehouse: 'Бишкек, Дордой',
    specifier: 'Нурлан Абдыкадыров', time: '01.12, 23:44', places: 12, goods: 'Платья',
    models: [jacket(clone((s) => { s.label!.brand = 'Zara'; })), boots],
    notes: [{ time: '01.12, 23:58', who: 'Жанара К.', text: 'Позвонила клиенту, обещал перешить ярлыки до утра' }],
  },
  {
    number: '26.261201030122', client: 'МП2208 ОсОО «Текстиль Плюс»', phone: '+996 551 220 800', warehouse: 'Бишкек, ул. Горького',
    specifier: 'Айбек Токтогулов', time: '01.12, 23:03', places: 3, goods: 'Детские костюмы',
    models: [jacket(clone((s) => { s.tag!.importer = 'ООО «Альфа Трейд»'; })), boots], notes: [],
  },
  {
    number: '26.261201221507', client: 'РВБ5599 ИП Алиева Раушан', phone: '+996 770 559 900', warehouse: 'Бишкек, ул. Горького',
    specifier: 'Айбек Токтогулов', time: '02.12, 00:22', places: 3, goods: 'Женские платья, детская обувь',
    models: [jacket(FRAI), boots], notes: [],
  },
  {
    number: '26.261201184012', client: 'МП1204 ИП Жумабаев А.', phone: '+996 555 120 400', warehouse: 'Бишкек, Дордой',
    specifier: 'Нурлан Абдыкадыров', time: '01.12, 18:40', places: 12, goods: 'Футболки',
    models: [jacket(clone((s) => { s.tag!.article = s.cz!.article; })), boots], notes: [],
    decision: undefined,
  },
  {
    number: '26.20261130002011', client: 'МП0457 ИП Иманалиева С.', phone: '+996 700 045 700', warehouse: 'Бишкек, ул. Горького',
    specifier: 'Айбек Токтогулов', time: '30.11, 20:11', places: 20, goods: 'Пуховики',
    models: [jacket(clone((s) => { s.cz!.country = 'Турция'; })), boots], notes: [],
    decision: { kind: 'redo', who: 'Жанара К.', time: '30.11, 21:30', comment: 'Клиент заберёт груз, переоформит в Честном знаке' },
  },
  {
    number: '26.261202091530', client: 'МП3310 ИП Бекмуратова А.', phone: '+996 700 331 000', warehouse: 'Бишкек, ул. Горького',
    specifier: 'Айбек Токтогулов', time: '02.12, 09:15', places: 4, goods: 'Платья',
    models: [jacket(FRAI)], notes: [], status: 'error', error: 'Нет в 1С: Отправитель МП3310',
  },
];

// Сервер: админка открыта по адресу /admin/, браузер уже спросил имя и пароль, запросы идут с ними же.
export const ON_SERVER = location.pathname.startsWith('/admin');
type Brief = Omit<Review, 'client' | 'phone'> & { guid: string; client: string; receiver: string; city: string };
const toReview = (b: Brief): Review => ({ ...b, phone: '', warehouse: `${b.city}, ${b.warehouse}` });
async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { ...init, headers: { 'Content-Type': 'application/json' } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Ошибка ${res.status}`);
  return data as T;
}
export const api = {
  me: () => call<{ name: string; stub: boolean; refsAt: string | null; refsError: string }>('/api/admin/me'),
  queue: async () => (await call<Brief[]>('/api/admin/queue')).map(toReview),
  decide: async (guid: string, kind: Decision, comment: string) => toReview(await call<Brief>(`/api/admin/intakes/${guid}/decision`, { method: 'POST', body: JSON.stringify({ kind, comment }) })),
  note: async (guid: string, text: string) => toReview(await call<Brief>(`/api/admin/intakes/${guid}/note`, { method: 'POST', body: JSON.stringify({ text }) })),
  retry: async (guid: string) => toReview(await call<Brief>(`/api/admin/intakes/${guid}/retry`, { method: 'POST', body: '{}' })),
};
