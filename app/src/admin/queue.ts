// Тестовая очередь приёмок для проверяющего. Позже её даст сервер.
import { FRAI, KIDDO } from '../data';
import type { Item, Model, Source } from '../rules';

export type Decision = 'accept' | 'redo' | 'reject';
export type Review = {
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
    number: '26.20261201000712', client: 'МП0811 ИП Осмонова Г.', phone: '+996 555 120 811', warehouse: 'Бишкек, ул. Горького',
    specifier: 'Айбек Токтогулов', time: '02.12, 00:07', places: 5, goods: 'Куртки женские',
    models: [jacket(clone((s) => { s.cz!.country = 'Китай'; s.tag!.country = 'Made in China'; })), boots], notes: [],
  },
  {
    number: '26.20261201000544', client: 'РВБ1702 ИП Садыков Э.', phone: '+996 700 417 020', warehouse: 'Бишкек, Дордой',
    specifier: 'Нурлан Абдыкадыров', time: '01.12, 23:44', places: 12, goods: 'Платья',
    models: [jacket(clone((s) => { s.label!.brand = 'Zara'; })), boots],
    notes: [{ time: '01.12, 23:58', who: 'Жанара К.', text: 'Позвонила клиенту, обещал перешить ярлыки до утра' }],
  },
  {
    number: '26.20261201000301', client: 'МП2208 ОсОО «Текстиль Плюс»', phone: '+996 551 220 800', warehouse: 'Бишкек, ул. Горького',
    specifier: 'Айбек Токтогулов', time: '01.12, 23:03', places: 3, goods: 'Детские костюмы',
    models: [jacket(clone((s) => { s.tag!.importer = 'ООО «Альфа Трейд»'; })), boots], notes: [],
  },
  {
    number: '26.20261201002215', client: 'РВБ5599 ИП Алиева Раушан', phone: '+996 770 559 900', warehouse: 'Бишкек, ул. Горького',
    specifier: 'Айбек Токтогулов', time: '02.12, 00:22', places: 3, goods: 'Женские платья, детская обувь',
    models: [jacket(FRAI), boots], notes: [],
  },
  {
    number: '26.20261201001840', client: 'МП1204 ИП Жумабаев А.', phone: '+996 555 120 400', warehouse: 'Бишкек, Дордой',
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
];
