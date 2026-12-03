// Справочники 1С по OData (решение владельца 03.12.2026). Читает сервер приложения, не планшет.
// Имена наборов и полей сверены с $metadata рабочей базы 03.12.2026.
// Документ: «Спецификатор ← 1С: справочники (OData)».

export const ODATA_SETS = {
  clients: { set: 'Catalog_Контрагенты', select: ['Ref_Key', 'Code', 'Description', 'НаименованиеПолное', 'ИНН', 'ДоставкаРассчитываетсяПо', 'ПолучательДолга', 'СкладПолучатель_Key', 'IsFolder', 'DeletionMark', 'DataVersion'] },
  contacts: { set: 'InformationRegister_КонтактнаяИнформация', select: ['Объект', 'Объект_Type', 'Тип', 'Вид', 'Представление'] },
  points: { set: 'Catalog_Пункт', select: ['Ref_Key', 'Code', 'Description', 'АдресСкладаПункта', 'DeletionMark', 'DataVersion'] },
  warehouses: { set: 'Catalog_Склады', select: ['Ref_Key', 'Code', 'Description', 'город_Key', 'Префикс', 'IsFolder', 'DeletionMark', 'DataVersion'] },
  cities: { set: 'Catalog_Города', select: ['Ref_Key', 'Code', 'Description', 'DeletionMark', 'DataVersion'] },
  goods: { set: 'Catalog_Номенклатура', select: ['Ref_Key', 'Code', 'Description', 'Parent_Key', 'IsFolder', 'Услуга', 'DeletionMark', 'DataVersion'] },
  // Цены перевозки и упаковки: регистр ЦеныНоменклатурыУпаковки, его заполняет документ
  // УстановкаЦенНоменклатурыУпаковки (подсказка владельца 03.12.2026). Действует запись с самым поздним Period.
  prices: { set: 'InformationRegister_ЦеныНоменклатурыУпаковки_RecordType', select: ['Period', 'Active', 'Номенклатура_Key', 'ВидРасчета', 'Город_Key', 'ИзСклада_Key', 'ВСклад_Key', 'Подразделение_Key', 'Валюта_Key', 'Цена', 'МинимальныйВес'] },
  packers: { set: 'Catalog_ФизическиеЛица', select: ['Ref_Key', 'Description', 'DeletionMark'] },
  users: { set: 'Catalog_Пользователи', select: ['Ref_Key', 'Code', 'Description', 'ФизЛицо_Key'] },
} as const;

// Вид расчёта в 1С — перечисление РасчетСтоимостиДоставки. В OData приходит имя значения,
// в приложении и в POST (как в выгрузке 1С) — представление.
export const RATE_FROM_ODATA: Record<string, string> = {
  БелыйДоМП: 'Белый до МП',
  БелыйДоСклада: 'Белый до склада',
  БелыйВесГабарит: 'Белый вес-габарит',
  СерыйДоМП: 'Серый до МП',
  СерыйДоСклада: 'Серый до склада',
  СерыйВесГабарит: 'Серый вес-габарит',
};

// Пробелы и кавычки в $filter — только %20 и %27: «+» 1С читает как сложение и отвечает 500.
export const odataQuery = (p: Record<string, string | number>) =>
  Object.entries(p).map(([k, v]) => `${k}=${encodeURIComponent(String(v)).replace(/'/g, '%27')}`).join('&');

export type PriceRow = { Period: string; Номенклатура_Key: string; ВидРасчета: string; Город_Key: string; ИзСклада_Key: string; ВСклад_Key: string; Цена: number; МинимальныйВес: number };

// Срез последних на дату документа: для каждого набора «номенклатура + вид расчёта + город + из склада + в склад» —
// запись с самым поздним Period не позже даты спецификации (onDate, ISO «2026-12-03T19:47:00»).
export function currentPrices(rows: PriceRow[], onDate: string): Map<string, PriceRow> {
  const key = (r: PriceRow) => [r.Номенклатура_Key, r.ВидРасчета, r.Город_Key, r.ИзСклада_Key, r.ВСклад_Key].join('|');
  const out = new Map<string, PriceRow>();
  for (const r of rows) { if (r.Period > onDate) continue; const k = key(r); const was = out.get(k); if (!was || r.Period > was.Period) out.set(k, r); }
  return out;
}

// Предварительная сумма перевозки: за место — цена × места, за кг — цена × max(вес, минимальный вес).
export const transportCost = (p: PriceRow, perKg: boolean, places: number, kg: number) =>
  perKg ? p.Цена * Math.max(kg, p.МинимальныйВес || 0) : p.Цена * places;
