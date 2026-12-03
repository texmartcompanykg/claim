// Клиент OData 1С: чтение справочников и запись спецификаций. Адрес и вход — только из переменных окружения.
// Без ONEC_ODATA_URL работает заглушка: справочники тестовые, записи складываются в память.
import { ODATA_SETS, currentPrices, odataQuery, type PriceRow } from '../app/src/onec-odata.ts';
import { postSpec, userFromSettings, type Refs, type SpecBody, type User } from '../app/src/onec-post.ts';
import { CLIENTS } from '../app/src/data.ts';

type Row = Record<string, unknown>;
export type Directory = { clients: Row[]; points: Row[]; warehouses: Row[]; cities: Row[]; goods: Row[]; packers: Row[]; users: Row[]; prices: PriceRow[]; currency: string; country: string; at: string };

const env = process.env;
export const STUB = !env.ONEC_ODATA_URL;
// Запись в 1С только при ONEC_WRITE=1. Без него справочники читаются из настоящей 1С, а спецификации — в заглушку:
// так проверяют планшеты и админку, не засоряя 1С. Документ сервер только записывает, никогда не проводит.
export const WRITES = !STUB && env.ONEC_WRITE === '1';
const base = (env.ONEC_ODATA_URL ?? '').replace(/\/$/, ''); // …/<база>/odata/standard.odata
const authorization = 'Basic ' + Buffer.from(`${env.ONEC_LOGIN ?? ''}:${env.ONEC_PASSWORD ?? ''}`).toString('base64');

async function get(set: string, q: Record<string, string | number>): Promise<Row[]> {
  const out: Row[] = [];
  for (let skip = 0; ; skip += 1000) {
    const url = `${base}/${encodeURIComponent(set)}?${odataQuery({ $format: 'json', ...q, $top: 1000, $skip: skip })}`;
    const res = await fetch(url, { headers: { Authorization: authorization, Accept: 'application/json' } });
    if (!res.ok) throw new Error(`OData ${set}: ${res.status} ${(await res.text()).slice(0, 200)}`);
    const page = (await res.json()).value as Row[];
    out.push(...page);
    if (page.length < 1000) return out;
  }
}
const live = "DeletionMark eq false";

export async function loadDirectory(): Promise<Directory> {
  const at = new Date().toISOString();
  if (STUB) {
    const named = (names: string[]) => names.map((n) => ({ Ref_Key: `stub-${n}`, Code: n, Description: n }));
    return {
      clients: CLIENTS.map((c) => ({ Ref_Key: `stub-${c.code}`, Code: c.code, Description: c.name })),
      points: named(['Маркетплейс', 'Электросталь', 'Коледино', 'Склад Москва']),
      warehouses: named(['Москва МП', 'Москва склад']), cities: named(['Москва', 'Краснодар']),
      goods: named(['Женские платья', 'Детская обувь', 'Мешок маленький', 'Мешок средний', 'Мешок большой', 'Мешок тканевый', 'Коробка', 'Забор груза']),
      packers: named(['Асанов Б.']), users: [{ Ref_Key: 'stub-user', Code: '26', Description: 'Спецификатор 26' }],
      prices: [], currency: 'stub-RUB', country: 'stub-KG', at,
    };
  }
  const sel = (k: keyof typeof ODATA_SETS) => ({ $select: ODATA_SETS[k].select.join(',') });
  const [clients, points, warehouses, cities, goods, packers, users] = await Promise.all([
    get(ODATA_SETS.clients.set, { ...sel('clients'), $filter: `${live} and IsFolder eq false` }),
    get(ODATA_SETS.points.set, { ...sel('points'), $filter: live }),
    get(ODATA_SETS.warehouses.set, { ...sel('warehouses'), $filter: `${live} and IsFolder eq false` }),
    get(ODATA_SETS.cities.set, { ...sel('cities'), $filter: live }),
    get(ODATA_SETS.goods.set, { ...sel('goods'), $filter: `${live} and IsFolder eq false` }),
    get(ODATA_SETS.packers.set, { ...sel('packers'), $filter: live }),
    get(ODATA_SETS.users.set, sel('users')),
  ]);
  const year = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 19);
  const prices = (await get(ODATA_SETS.prices.set, { ...sel('prices'), $filter: `Active eq true and Period ge datetime'${year}'` })) as unknown as PriceRow[];
  const one = async (set: string, filter: string) => String((await get(set, { $select: 'Ref_Key', $filter: filter }))[0]?.Ref_Key ?? '');
  const [currency, country] = await Promise.all([
    one('Catalog_Валюты', "Code eq '643'"),
    // СтранаПроизводитель_Key ведёт в Catalog_Страны (по $metadata), не в классификатор стран мира.
    one('Catalog_Страны', "Description eq 'Кыргызстан' or Description eq 'КЫРГЫЗСТАН'"),
  ]);
  return { clients, points, warehouses, cities, goods, packers, users, prices, currency, country, at };
}

// Ссылки для записи спецификации: поиск по коду клиента и по наименованию.
export function refsFor(d: Directory, onDate: string): Refs {
  const by = (rows: Row[], field: string) => { const m = new Map<string, string>(); for (const r of rows) m.set(String(r[field]).trim().toLowerCase(), String(r.Ref_Key)); return (v: string) => m.get(v.trim().toLowerCase()); };
  const prices = currentPrices(d.prices, onDate);
  return {
    client: by(d.clients, 'Code'), city: by(d.cities, 'Description'), point: by(d.points, 'Description'),
    warehouse: by(d.warehouses, 'Description'), goods: by(d.goods, 'Description'), packer: by(d.packers, 'Description'),
    currency: d.currency, country: d.country,
    // Цена без учёта города и складов, если по ним нет отдельной строки: берём любую действующую на номенклатуру и вид расчёта.
    price: (goodsKey, rate) => [...prices.values()].find((p) => p.Номенклатура_Key === goodsKey && p.ВидРасчета === rate),
  };
}

// Автор и настройки учётки спецификатора: по логину 1С (Code или Description пользователя).
export async function userFor(d: Directory, login: string): Promise<Partial<User>> {
  const u = d.users.find((x) => String(x.Code) === login || String(x.Description) === login);
  if (!u) return {};
  if (STUB) return { Автор_Key: String(u.Ref_Key), Организация_Key: 'stub-org', Подразделение_Key: 'stub-dep', СкладОтправитель_Key: 'stub-wh', СкладТовары_Key: 'stub-tmz' };
  const rows = await get('InformationRegister_НастройкиПользователей', { $filter: `Пользователь_Key eq guid'${u.Ref_Key}'` });
  const kinds = await get('ChartOfCharacteristicTypes_НастройкиПользователей', { $select: 'Ref_Key,PredefinedDataName' });
  const names = new Map(kinds.map((k) => [String(k.Ref_Key), String(k.PredefinedDataName)]));
  return userFromSettings(String(u.Ref_Key), rows as { Настройка_Key: string; Значение: string }[], names);
}

export const stubWritten: SpecBody[] = [];
export async function writeSpec(body: SpecBody): Promise<{ created: boolean }> {
  if (!WRITES) { const i = stubWritten.findIndex((b) => b.Ref_Key === body.Ref_Key); if (i >= 0) stubWritten[i] = body; else stubWritten.push(body); return { created: i < 0 }; }
  const root = base.replace(/\/odata\/standard\.odata$/, '');
  return postSpec({ base: root, authorization }, body);
}
