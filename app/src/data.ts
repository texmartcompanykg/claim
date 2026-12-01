// Тестовые данные. Позже их заменят справочники и ответы 1С.

export type Place = {
  n: number;
  goods: string;
  qty: string;
  weight: string;
  tag?: { kind: 'rfid' | 'barcode'; code: string };
};

export type Intake = {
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
  marking: 'checked' | 'unchecked';
  checks: Record<string, boolean>;
  photos: string[];
};

export const RATES = [
  'Белый до склада', 'Белый до МП', 'Белый вес-габарит',
  'Серый до склада', 'Серый до МП', 'Серый вес-габарит',
];

export const SERVICES = [
  { id: 'bag_s', name: 'Мешок маленький', price: 150 },
  { id: 'bag_m', name: 'Мешок средний', price: 200 },
  { id: 'bag_l', name: 'Мешок большой', price: 250 },
  { id: 'bag_fabric', name: 'Мешок тканевый', price: 300 },
  { id: 'box', name: 'Коробка', price: 350 },
];
export const PICKUP_PRICE = 1000;

export const CHECKS = [
  { id: 'cz', title: 'ЧЗ', hint: 'Честный знак: артикул, бренд, импортёр, цвет, размер' },
  { id: 'trts', title: 'ТР ТС', hint: 'ТР ТС 2011, ст. 9' },
  { id: 'gost', title: 'ГОСТ', hint: 'Состав, бренд, страна происхождения' },
  { id: 'country', title: 'Страна производства', hint: 'Указана на товаре' },
];

export const SHIFT = [
  { number: '26.20261201001840', client: 'МП1204', places: 12, status: 'sent' },
  { number: '26.20261201001512', client: 'БМП330', places: 2, status: 'sent' },
  { number: '26.20261201001105', client: 'МП2093', places: 7, status: 'queued' },
  { number: '26.20261201000930', client: 'МП0457', places: 20, status: 'sent' },
] as const;

export function newIntake(): Intake {
  return {
    number: '26.20261201002215',
    createdAt: '01.12.2026, 00:22',
    sender: 'РВБ5599 ИП Алиева Раушан',
    receiver: 'РВБ5599 ИП Алиева Раушан',
    city: 'Москва',
    point: 'Маркетплейс',
    warehouse: 'Москва МП',
    sc: 'Электросталь',
    wbSupply: '28471935',
    rate: 'Серый до МП',
    payer: 'receiver',
    comment: 'выезд 4 короб',
    clientCode: 'РВБ5599',
    places: [
      { n: 1, goods: 'Женские платья', qty: '40', weight: '26,0', tag: { kind: 'rfid', code: 'E280 6894 0000 5012' } },
      { n: 2, goods: 'Женские платья', qty: '40', weight: '26,8', tag: { kind: 'rfid', code: 'E280 6894 0000 5013' } },
      { n: 3, goods: 'Детская обувь', qty: '24', weight: '18,4', tag: { kind: 'barcode', code: '26.20261201002215.3' } },
    ],
    services: { bag_s: 0, bag_m: 2, bag_l: 0, bag_fabric: 1, box: 0 },
    pickup: false,
    marking: 'checked',
    checks: { cz: true, trts: true, gost: false, country: true },
    photos: ['Мешки', 'Этикетка', 'Товар', 'Метки'],
  };
}

export const num = (s: string) => Number(s.replace(',', '.')) || 0;
export const fmtKg = (v: number) => v.toFixed(1).replace('.', ',');
export const fmtRub = (v: number) => v.toLocaleString('ru-RU') + ' ₽';
