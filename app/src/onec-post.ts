// Запись спецификации в 1С через OData (решение владельца 03.12.2026).
// Сервер приложения создаёт документ Document_Спецификации стандартным POST OData — тем же входом,
// которым читает справочники. Разработчику 1С метод писать не нужно. Имена полей — из $metadata 03.12.2026.
// Решения владельца 03.12.2026: документ только записываем, не проводим; Цену и Сумму ставит приложение
// по прайсу; Автор — по логину спецификатора, организация, подразделение и склады — из настроек пользователя 1С.
// Документ: «Спецификатор → 1С: запись спецификации (OData)».
import type { Intake } from './data';
import { SERVICES, num } from './data';
import { checkModels } from './rules';
import { RATE_FROM_ODATA, transportCost, type PriceRow } from './onec-odata';

export const SPEC_SET = 'Document_Спецификации';

// Вид расчёта: в приложении представление («Белый до МП»), в OData — имя значения перечисления (БелыйДоМП).
export const RATE_TO_ODATA: Record<string, string> = Object.fromEntries(Object.entries(RATE_FROM_ODATA).map(([k, v]) => [v, k]));
// Цена за кг (с минимальным весом), остальные — за место. Уточнить у владельца по прайсу.
const PER_KG = new Set(['БелыйВесГабарит', 'СерыйВесГабарит', 'СерыйДоСклада']);

// Справочники 1С, которые сервер уже прочитал по OData: по коду или наименованию — Ref_Key.
export type Refs = {
  client: (code: string) => string | undefined; // Catalog_Контрагенты по Code
  city: (name: string) => string | undefined; // Catalog_Города
  point: (name: string) => string | undefined; // Catalog_Пункт
  warehouse: (name: string) => string | undefined; // Catalog_Склады
  goods: (name: string) => string | undefined; // Catalog_Номенклатура
  packer: (name: string) => string | undefined; // Catalog_ФизическиеЛица
  currency: string; // Catalog_Валюты: рубль
  country: string; // страна производитель: Кыргызстан
  // Действующая цена на дату спецификации (currentPrices) для номенклатуры и вида расчёта.
  price: (goodsKey: string, rate: string) => PriceRow | undefined;
};

// Учётка спецификатора: Автор — Catalog_Пользователи по логину, остальное — InformationRegister_НастройкиПользователей.
export type User = {
  Автор_Key: string;
  Организация_Key: string;
  Подразделение_Key: string;
  СкладОтправитель_Key: string;
  СкладТовары_Key: string;
};

// Какие настройки пользователя 1С дают поля шапки. Имена предопределённых настроек — подтвердить у разработчика 1С.
export const USER_SETTINGS: Record<Exclude<keyof User, 'Автор_Key'>, string> = {
  Организация_Key: 'ОсновнаяОрганизация',
  Подразделение_Key: 'ОсновноеПодразделение',
  СкладОтправитель_Key: 'ОсновнойСклад',
  СкладТовары_Key: 'ОсновнойСкладТМЗ',
};

// Строки регистра настроек пользователя + имена настроек (ChartOfCharacteristicTypes_НастройкиПользователей,
// PredefinedDataName по Ref_Key) -> поля шапки. Пустое значение — поля нет.
export function userFromSettings(author: string, rows: { Настройка_Key: string; Значение: string }[], names: Map<string, string>): Partial<User> {
  const byName = new Map(rows.map((r) => [names.get(r.Настройка_Key) ?? '', r.Значение]));
  const out: Partial<User> = { Автор_Key: author };
  for (const [field, name] of Object.entries(USER_SETTINGS) as [keyof typeof USER_SETTINGS, string][]) {
    const v = byName.get(name);
    if (v && v !== EMPTY) out[field] = v;
  }
  return out;
}

const EMPTY = '00000000-0000-0000-0000-000000000000';

// Номер «учётка.ггММддЧЧммсс» -> дата документа по Бишкеку, как её пишет 1С (без пояса).
export function docDate(number: string): string {
  const d = number.split('.')[1] ?? '';
  if (!/^\d{12}$/.test(d)) throw new Error(`Номер ${number}: нет даты`);
  return `20${d.slice(0, 2)}-${d.slice(2, 4)}-${d.slice(4, 6)}T${d.slice(6, 8)}:${d.slice(8, 10)}:${d.slice(10, 12)}`;
}

const round2 = (x: number) => Math.round(x * 100) / 100;
const code = (v: string) => v.trim().split(' ')[0];

export type SpecBody = Record<string, unknown> & { Ref_Key: string; Услуги: Record<string, unknown>[]; Товары: Record<string, unknown>[] };

// Тело POST. missing — ссылки, которых нет в справочниках: с ними сервер не отправляет, спецификация ждёт.
export function toODataSpec(intake: Intake, user: Partial<User>, refs: Refs): { body: SpecBody; missing: string[] } {
  const missing: string[] = [];
  const need = (label: string, v: string | undefined) => { if (!v) missing.push(label); return v ?? null; };
  const isMp = intake.point === 'Маркетплейс';
  const rate = RATE_TO_ODATA[intake.rate];
  if (!rate) missing.push(`Вид расчёта «${intake.rate}»`);
  const sender = code(intake.sender), receiver = code(intake.receiver);
  const ok = checkModels(intake.models).level !== 'critical';

  const places = intake.places.map((p, i) => {
    const goodsKey = need(`Товар места «${p.goods}»`, refs.goods(p.goods));
    const pr = goodsKey && rate ? refs.price(goodsKey, rate) : undefined;
    const kg = num(p.weight);
    const sum = pr ? round2(transportCost(pr, PER_KG.has(rate), 1, kg)) : 0;
    return {
      LineNumber: String(i + 1),
      Номенклатура_Key: goodsKey,
      Количество: 1,
      Вес: kg,
      Объем: 0,
      Цена: pr?.Цена ?? 0,
      Сумма: sum,
      Штрихкод: p.tag ? p.tag.code.replace(/\s/g, '') : `${intake.number}.${p.n}`,
      НомерМешка: `${sender}/${p.n}`,
      видРасчета: rate ?? '',
    };
  });

  const lines = SERVICES.filter((s) => (intake.services[s.id] ?? 0) > 0).map((s) => ({ name: s.name, qty: intake.services[s.id] }));
  if (intake.pickup) lines.push({ name: 'Забор груза', qty: 1 });
  const goods = lines.map((l, i) => {
    const key = need(`Товар «${l.name}»`, refs.goods(l.name));
    const pr = key && rate ? refs.price(key, rate) : undefined;
    return { LineNumber: String(i + 1), Номенклатура_Key: key, Количество: l.qty, Цена: pr?.Цена ?? 0 };
  });

  const body: SpecBody = {
    Ref_Key: intake.guid,
    Number: intake.number,
    Date: docDate(intake.number),
    Автор_Key: need('Автор (пользователь 1С)', user.Автор_Key),
    Организация_Key: need('Организация пользователя', user.Организация_Key),
    Подразделение_Key: need('Подразделение пользователя', user.Подразделение_Key),
    СкладОтправитель_Key: need('Склад отправителя пользователя', user.СкладОтправитель_Key),
    СкладТовары_Key: need('Склад ТМЗ пользователя', user.СкладТовары_Key),
    Отправитель_Key: need(`Отправитель ${sender}`, refs.client(sender)),
    КодОтправителя: sender,
    Получатель_Key: need(`Получатель ${receiver}`, refs.client(receiver)),
    ПолучательДолга: intake.payer === 'sender' ? 'Отправитель' : 'Получатель',
    ГородНазначения_Key: need(`Город «${intake.city}»`, refs.city(intake.city)),
    Пункт_Key: need(`Пункт «${isMp ? intake.sc : intake.point}»`, refs.point(isMp ? intake.sc : intake.point)),
    СкладПолучатель_Key: need(`Склад получателя «${intake.warehouse}»`, refs.warehouse(intake.warehouse)),
    ДоставкаРассчитываетсяПо: rate ?? '',
    НомерПоставкиВБ: isMp ? intake.wbSupply : '',
    Валюта_Key: refs.currency,
    СтранаПроизводитель_Key: refs.country,
    Комментарий: intake.comment,
    ЧЗ: ok, ОтсутствиеВЧЗ: false,
    ТРТС2011СТ9: ok, НеСоответствуетТРТС2011СТ9: !ok,
    ГОСТ: ok, ОтсутствиеПоГОСТ: false,
    СуммаДокумента: round2(places.reduce((a, p) => a + p.Сумма, 0) + goods.reduce((a, g) => a + g.Цена * g.Количество, 0)),
    Услуги: places,
    Товары: goods,
  };
  return { body, missing };
}

export type OneCAuth = { base: string; authorization: string }; // адрес базы и «Basic …» — только из настроек сервера

// Запись в 1С. Повтор безопасен: документ с тем же Ref_Key не создаётся второй раз, а исправляется (PATCH),
// пока его не провели. Проведённый правит только офис — сервер его не трогает.
export async function postSpec(auth: OneCAuth, body: SpecBody, f: typeof fetch = fetch): Promise<{ created: boolean }> {
  const url = `${auth.base}/odata/standard.odata/${SPEC_SET}`;
  const headers = { Authorization: auth.authorization, 'Content-Type': 'application/json; charset=utf-8', Accept: 'application/json' };
  const one = `${url}(guid'${body.Ref_Key}')?$format=json`;
  const was = await f(`${one}&$select=Ref_Key,Posted`, { headers });
  if (was.ok) {
    if ((await was.json()).Posted) throw new Error('Спецификация уже проведена в 1С, изменения вносит офис');
    const { Ref_Key: _key, ...rest } = body;
    const res = await f(one, { method: 'PATCH', headers, body: JSON.stringify(rest) });
    if (!res.ok) throw new Error(`1С ответила ${res.status}: ${await res.text()}`);
    return { created: false };
  }
  if (was.status !== 404) throw new Error(`1С ответила ${was.status}: ${await was.text()}`);
  const res = await f(`${url}?$format=json`, { method: 'POST', headers, body: JSON.stringify(body) });
  if (res.status !== 201 && !res.ok) throw new Error(`1С ответила ${res.status}: ${await res.text()}`);
  return { created: true };
}
