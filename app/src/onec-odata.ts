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
  prices: { set: 'InformationRegister_ЦеныНоменклатуры', select: ['Period', 'Номенклатура_Key', 'ТипЦен_Key', 'Цена'] },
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
