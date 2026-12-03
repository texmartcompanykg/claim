// Тестовые данные. Позже их заменят справочники и ответы 1С.
import type { Item, Model, Source } from './rules';

export type Place = {
  n: number;
  goods: string;
  qty: string;
  weight: string;
  tag?: { kind: 'rfid' | 'barcode'; code: string };
};

export type Kind = 'mp' | 'importer' | 'grey';
export const KIND_TITLE: Record<Kind, string> = { mp: 'Белый на маркетплейс', importer: 'Белый импортёру', grey: 'Серый' };
export const RATES_BY_KIND: Record<Kind, string[]> = {
  mp: ['Белый до МП'],
  importer: ['Белый до склада', 'Белый вес-габарит', 'Белый до МП'],
  grey: ['Серый до склада', 'Серый до МП', 'Серый вес-габарит'],
};

export type Intake = {
  guid: string;
  kind: Kind;
  number: string;
  createdAt: string;
  sender: string;
  receiver: string;
  city: string;
  point: string;
  warehouse: string;
  sc: string;
  wbSupply: string;
  rate: string;
  payer: 'sender' | 'receiver';
  comment: string;
  clientCode: string;
  places: Place[];
  services: Record<string, number>;
  pickup: boolean;
  photos: Record<string, string>;
  extra: string[];
  models: Model[];
  openModel: number;
  modelsDone: boolean;
  nextIsKit?: boolean;
};

export const SERVICES = [
  { id: 'bag_s', name: 'Мешок маленький', price: 150 },
  { id: 'bag_m', name: 'Мешок средний', price: 200 },
  { id: 'bag_l', name: 'Мешок большой', price: 250 },
  { id: 'bag_fabric', name: 'Мешок тканевый', price: 300 },
  { id: 'box', name: 'Коробка', price: 350 },
];
export const PICKUP_PRICE = 1000;

// Короткая метка типа для шапки и списка приёмок.
export const KIND_SHORT: Record<Kind, string> = { mp: 'Белый на МП', importer: 'Белый импортёру', grey: 'Серый' };

export const SHIFT = [
  { number: '26.261201184012', client: 'МП1204', places: 12, status: 'sent', kind: 'mp' },
  { number: '26.261201151220', client: 'БМП330', places: 2, status: 'sent', kind: 'importer' },
  { number: '26.261201110548', client: 'МП2093', places: 7, status: 'queued', kind: 'grey' },
  { number: '26.261201071203', client: 'МП0811', places: 5, status: 'review', kind: 'mp' },
  { number: '26.261201093015', client: 'МП0457', places: 20, status: 'sent', kind: 'mp' },
] as const;

// Куртка Frai: Честный знак, бирка с DataMatrix 0104630568338091, вшитый ярлык.
export const FRAI: Partial<Record<Source, Item>> = {
  cz: { brand: 'Frai', name: 'Куртка женская', gender: 'Женский', size: '46', color: 'Бежевый', composition: 'Полиэстер 100%', manufacturer: 'ИП Алиева Р.', importer: 'ООО «Фрай»', country: 'Кыргызстан', article: 'FR-2231', eac: 'Есть' },
  tag: { brand: 'FRAI', name: 'Куртка жен.', gender: 'Жен.', size: '46', color: 'Бежевый', composition: 'ПЭ 100%', manufacturer: 'ИП Алиева Раушан', importer: 'ООО Фрай', country: 'Сделано в Кыргызстане', article: 'FR-2213', eac: 'ЕАС' },
  label: { brand: 'FRAI', size: '46', composition: 'Полиэстер 100%', country: 'Сделано в Кыргызстане', eac: 'ЕАС' },
  collar: { brand: 'FRAI' },
};

export const KIDDO: Partial<Record<Source, Item>> = {
  cz: { brand: 'Kiddo', name: 'Ботинки детские', gender: 'Детский', size: '28', color: 'Синий', composition: 'Искусственная кожа', importer: 'ООО «Киддо»', country: 'Киргизия', article: 'KD-118', eac: 'Есть' },
  tag: { brand: 'Kiddo', name: 'Ботинки дет.', gender: 'Детский', size: '28', color: 'Синий', composition: 'Иск. кожа', importer: 'ООО Киддо', country: 'Сделано в Кыргызстане', article: 'KD-118', eac: 'ЕАС' },
  label: { brand: 'Kiddo', size: '28', composition: 'Искусственная кожа', eac: 'ЕАС' },
  collar: { brand: 'Kiddo' },
};

// Номер спецификации присваивает планшет, как в 1С (ответ владельца 03.12.2026):
// <номер учётной записи 1С>.<ггММддЧЧммсс>, время по Бишкеку. Например 46.261202041520.
// Номер учётной записи пока тестовый, позже — из учётной записи 1С при входе.
export const ACCOUNT = '26';
const pad = (n: number) => String(n).padStart(2, '0');
function bishkek(d: Date) {
  const t = new Date(d.getTime() + 6 * 3600_000); // Бишкек UTC+6, без перехода на летнее время
  return { y: t.getUTCFullYear(), M: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(), m: t.getUTCMinutes(), s: t.getUTCSeconds() };
}
export function specNumber(d = new Date(), account = ACCOUNT): string {
  const t = bishkek(d);
  return `${account}.${pad(t.y % 100)}${pad(t.M)}${pad(t.d)}${pad(t.h)}${pad(t.m)}${pad(t.s)}`;
}
const createdText = (d: Date) => { const t = bishkek(d); return `${pad(t.d)}.${pad(t.M)}.${t.y}, ${pad(t.h)}:${pad(t.m)}`; };

export function newIntake(): Intake {
  const now = new Date();
  const number = specNumber(now);
  return {
    guid: crypto.randomUUID(),
    kind: 'mp',
    number,
    createdAt: createdText(now),
    sender: 'РВБ5599 ИП Алиева Раушан',
    receiver: 'РВБ5599 ИП Алиева Раушан',
    city: 'Москва',
    point: 'Маркетплейс',
    warehouse: 'Москва МП',
    sc: 'Электросталь',
    wbSupply: '28471935',
    rate: 'Белый до МП',
    payer: 'receiver',
    comment: 'выезд 4 короб',
    clientCode: 'РВБ5599',
    places: [
      { n: 1, goods: 'Женские платья', qty: '40', weight: '26,0', tag: { kind: 'rfid', code: 'E280 6894 0000 5012' } },
      { n: 2, goods: 'Женские платья', qty: '40', weight: '26,8', tag: { kind: 'rfid', code: 'E280 6894 0000 5013' } },
      { n: 3, goods: 'Детская обувь', qty: '24', weight: '18,4', tag: { kind: 'barcode', code: `${number}.3` } },
    ],
    services: { bag_s: 0, bag_m: 2, bag_l: 0, bag_fabric: 1, box: 0 },
    pickup: false,
    photos: { 'FR-2231:tag': 'demo', 'FR-2231:cz': 'demo', 'FR-2231:label': 'demo', 'FR-2231:collar': 'demo', 'KD-118:tag': 'demo', 'KD-118:cz': 'demo' },
    extra: [],
    models: [
      { name: 'Куртка женская Frai', article: 'FR-2231', bags: [1, 2], sources: FRAI },
      { name: 'Ботинки детские Kiddo', article: 'KD-118', bags: [3], sources: KIDDO },
    ],
    openModel: 0,
    modelsDone: false,
  };
}

export const num = (s: string) => Number(s.replace(',', '.')) || 0;
export const fmtKg = (v: number) => v.toFixed(1).replace('.', ',');
export const fmtRub = (v: number) => v.toLocaleString('ru-RU') + ' ₽';

// Тестовый справочник клиентов 1С. Позже — Catalog_Контрагенты из OData 1С через сервер приложения (решение владельца 03.12.2026).
export type Client = { code: string; name: string };
export const CLIENTS: Client[] = [
  { code: 'РВБ5599', name: 'ИП Алиева Раушан' },
  { code: 'БМП1102', name: 'ИП Алиева Раушан Маратовна' },
  { code: 'МП0457', name: 'ИП Алиев Руслан' },
  { code: 'Б2210', name: 'ООО «Фрай»' },
  { code: 'РВБ1916', name: 'ИП Карымшакова Жанылай Уранбековна' },
];
