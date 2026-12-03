// Запись спецификации в 1С (решение владельца 03.12.2026): справочники читаем по OData, а пишем на свой адрес
// HTTP-сервиса 1С (redexpress/v1/messages) — POST {"Table":"Спецификации","items":[…]}. Имена полей — как в
// $metadata 03.12.2026; ссылки передаём и GUID из OData (…_Key), и кодом/названием рядом — для человека.
// Решения владельца 03.12.2026: документ только записываем, не проводим; Цену и Сумму ставит приложение
// по прайсу; Автор — по логину спецификатора, организация, подразделение и склады — из настроек пользователя 1С.
// Документ: «Спецификатор → 1С: запись спецификации (OData)».
import type { Intake } from './data';
import { SERVICES, num } from './data';
import { checkModels } from './rules';
import { RATE_FROM_ODATA, transportCost, type PriceRow } from './onec-odata';

export const SPEC_TABLE = 'Спецификации';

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
  const point = isMp ? intake.sc : intake.point;
  const ok = checkModels(intake.models).level !== 'critical';

  const places = intake.places.map((p, i) => {
    const goodsKey = need(`Товар места «${p.goods}»`, refs.goods(p.goods));
    const pr = goodsKey && rate ? refs.price(goodsKey, rate) : undefined;
    const kg = num(p.weight);
    const sum = pr ? round2(transportCost(pr, PER_KG.has(rate), 1, kg)) : 0;
    return {
      LineNumber: String(i + 1),
      Номенклатура_Key: goodsKey,
      Номенклатура: p.goods,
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
    return { LineNumber: String(i + 1), Номенклатура_Key: key, Номенклатура: l.name, Количество: l.qty, Цена: pr?.Цена ?? 0 };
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
    Отправитель: intake.sender,
    КодОтправителя: sender,
    Получатель_Key: need(`Получатель ${receiver}`, refs.client(receiver)),
    Получатель: intake.receiver,
    КодПолучателя: receiver,
    ПолучательДолга: intake.payer === 'sender' ? 'Отправитель' : 'Получатель',
    ГородНазначения_Key: need(`Город «${intake.city}»`, refs.city(intake.city)),
    ГородНазначения: intake.city,
    Пункт_Key: need(`Пункт «${point}»`, refs.point(point)),
    Пункт: point,
    СкладПолучатель_Key: need(`Склад получателя «${intake.warehouse}»`, refs.warehouse(intake.warehouse)),
    СкладПолучатель: intake.warehouse,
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

export type OneCAuth = { url: string; authorization: string }; // адрес HTTP-сервиса и «Basic …» — только из настроек сервера
export type OneCAnswer = { guid: string; Номер: string; Ошибка: string };

// Отправка в 1С. Повтор с тем же guid 1С не создаёт второй документ, а исправляет первый, пока его не провели
// (договорённость с разработчиком 1С). Ответ — по строке на каждую спецификацию, Ошибка пустая — записана.
export async function postSpecs(auth: OneCAuth, items: SpecBody[], f: typeof fetch = fetch): Promise<OneCAnswer[]> {
  const res = await f(auth.url, {
    method: 'POST',
    headers: { Authorization: auth.authorization, 'Content-Type': 'application/json; charset=utf-8', Accept: 'application/json' },
    body: JSON.stringify({ Table: SPEC_TABLE, items }),
  });
  if (!res.ok) throw new Error(`1С ответила ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return (await res.json()).items as OneCAnswer[];
}
