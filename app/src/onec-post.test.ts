// Проверки записи спецификации в 1С по OData: npx tsx src/onec-post.test.ts
import { newIntake } from './data';
import { toODataSpec, postSpec, docDate, userFromSettings, type Refs } from './onec-post';

let fail = 0;
const eq = (name: string, got: unknown, want: unknown) => { if (JSON.stringify(got) !== JSON.stringify(want)) { fail++; console.log('FAIL', name, JSON.stringify(got), '≠', JSON.stringify(want)); } };
const k = (s: string) => `key-${s}`;
const refs: Refs = {
  client: (c) => (c === 'РВБ5599' ? k(c) : undefined), city: k, point: k, warehouse: k, goods: k, packer: k,
  currency: k('RUB'), country: k('KG'),
  price: (g, r) => (r === 'БелыйДоМП' ? { Period: '', Номенклатура_Key: g, ВидРасчета: r, Город_Key: '', ИзСклада_Key: '', ВСклад_Key: '', Цена: g.includes('Мешок') ? 200 : 1500, МинимальныйВес: 0 } : undefined),
};
const user = { Автор_Key: k('user'), Организация_Key: k('org'), Подразделение_Key: k('dep'), СкладОтправитель_Key: k('wh'), СкладТовары_Key: k('tmz') };

const i = newIntake(); i.number = '46.261203194714';
const { body, missing } = toODataSpec(i, user, refs);
eq('всё найдено', missing, []);
eq('дата из номера', body.Date, '2026-12-03T19:47:14');
eq('Ref_Key = guid планшета', body.Ref_Key, i.guid);
eq('вид расчёта именем перечисления', body.ДоставкаРассчитываетсяПо, 'БелыйДоМП');
eq('пункт МП = СЦ', body.Пункт_Key, k('Электросталь'));
eq('места', body.Услуги.length, 3);
eq('место 1', body.Услуги[0], { LineNumber: '1', Номенклатура_Key: k('Женские платья'), Количество: 1, Вес: 26, Объем: 0, Цена: 1500, Сумма: 1500, Штрихкод: 'E280689400005012', НомерМешка: 'РВБ5599/1', видРасчета: 'БелыйДоМП' });
eq('товары', body.Товары.map((t) => [t.Количество, t.Цена]), [[2, 200], [1, 200]]);
eq('сумма документа', body.СуммаДокумента, 4500 + 600);
eq('без Posted', 'Posted' in body, false);

const bad = toODataSpec({ ...i, sender: 'XX1 Нет такого' }, { Автор_Key: k('user') }, refs).missing;
eq('нет отправителя и настроек', bad, ['Организация пользователя', 'Подразделение пользователя', 'Склад отправителя пользователя', 'Склад ТМЗ пользователя', 'Отправитель XX1']);
let thrown = ''; try { docDate('46.abc'); } catch (e) { thrown = String(e); }
eq('номер без даты', thrown.includes('нет даты'), true);

const names = new Map([['s1', 'ОсновнаяОрганизация'], ['s2', 'ОсновнойСклад'], ['s3', 'ОсновноеПодразделение']]);
eq('настройки пользователя', userFromSettings('u', [{ Настройка_Key: 's1', Значение: 'o' }, { Настройка_Key: 's2', Значение: 'w' }, { Настройка_Key: 's3', Значение: '00000000-0000-0000-0000-000000000000' }], names), { Автор_Key: 'u', Организация_Key: 'o', СкладОтправитель_Key: 'w' });

// Обмен: нет документа -> POST; есть непроведённый -> PATCH; проведённый -> ошибка.
const auth = { base: 'https://1c.test/base', authorization: 'Basic x' };
const fake = (getStatus: number, posted = false) => {
  const calls: string[] = [];
  const f = (async (url: string, init?: RequestInit) => { calls.push(`${init?.method ?? 'GET'} ${decodeURI(url)}`); const st = init?.method ? 201 : getStatus; return new Response(JSON.stringify({ Posted: posted }), { status: st }); }) as typeof fetch;
  return { f, calls };
};
const run = async () => {
  let x = fake(404); eq('новый — POST', await postSpec(auth, body, x.f), { created: true });
  eq('POST адрес', x.calls[1], 'POST https://1c.test/base/odata/standard.odata/Document_Спецификации?$format=json');
  x = fake(200); eq('повтор — PATCH', await postSpec(auth, body, x.f), { created: false });
  eq('PATCH адрес', x.calls[1], `PATCH https://1c.test/base/odata/standard.odata/Document_Спецификации(guid'${i.guid}')?$format=json`);
  x = fake(200, true); let err = ''; try { await postSpec(auth, body, x.f); } catch (e) { err = String(e); }
  eq('проведённый не трогаем', err.includes('проведена') && x.calls.length === 1, true);
  console.log(fail ? `${fail} ошибок` : 'все проверки записи в 1С прошли');
  process.exit(fail ? 1 : 0);
};
run();
