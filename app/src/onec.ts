// Отправка спецификации. Планшет шлёт её серверу приложения (VITE_API_URL), сервер проверяет и пишет в 1С по OData.
// Без сервера (разработка, макет) работает заглушка: проверяет обязательные поля, отвечает как 1С
// и сохраняет последний запрос — его видно по адресу #onec.
import { type Intake, SERVICES, num } from './data';
import { checkModels } from './rules';

export type OneCItem = Record<string, unknown>;
export type OneCResult = { guid: string; Номер: string; Ошибка: string };

const split = (v: string) => { const [code, ...rest] = v.trim().split(' '); return { code, name: rest.join(' ') }; };
const iso = (number: string) => {
  // Номер «учётка.ггММддЧЧммсс» -> дата по Бишкеку.
  const s = number.split('.')[1] ?? '';
  const d = s.length >= 14 ? s.slice(2) : s;
  return d.length === 12 ? `20${d.slice(0, 2)}-${d.slice(2, 4)}-${d.slice(4, 6)}T${d.slice(6, 8)}:${d.slice(8, 10)}:${d.slice(10, 12)}+06:00` : new Date().toISOString();
};

export function toOneC(intake: Intake, author = 'Спецификатор'): OneCItem {
  const s = split(intake.sender), r = split(intake.receiver);
  const level = checkModels(intake.models).level;
  const ok = level !== 'critical';
  const isMp = intake.point === 'Маркетплейс';
  return {
    guid: intake.guid,
    Номер: intake.number,
    Дата: iso(intake.number),
    Организация: null, Подразделение: null, СкладОтправитель: null, СкладТовары: null,
    Автор: author,
    КодОтправителя: s.code, Отправитель: s.name,
    КодПолучателя: r.code, Получатель: r.name,
    ПолучательДолга: intake.payer === 'sender' ? 'Отправитель' : 'Получатель',
    ГородНазначения: intake.city,
    Пункт: isMp ? intake.sc : intake.point,
    СкладПолучатель: intake.warehouse,
    ДоставкаРассчитываетсяПо: intake.rate,
    Комментарий: intake.comment,
    Валюта: 'RUB',
    Упаковщик1: null,
    ЧЗ: ok, ОтсутствиеВЧЗ: false,
    ТРТС2011СТ9: ok, НеСоответствуетТРТС2011СТ9: !ok,
    ГОСТ: ok, ОтсутствиеПоГОСТ: false,
    СтранаПроизводитель: 'Кыргызстан',
    Услуги: intake.places.map((p, i) => ({
      НомерСтроки: i + 1, Номенклатура: p.goods, видРасчета: intake.rate,
      НомерМешка: `${s.code}/${p.n}`, Количество: 1, Вес: num(p.weight), Объем: 0,
      Штрихкод: p.tag ? p.tag.code.replace(/\s/g, '') : `${intake.number}.${p.n}`,
      НомерWB: isMp ? intake.wbSupply : '',
    })),
    Товары: SERVICES.filter((x) => (intake.services[x.id] ?? 0) > 0)
      .map((x, i) => ({ НомерСтроки: i + 1, Номенклатура: x.name, Количество: intake.services[x.id] })),
  };
}

const REQUIRED = ['КодОтправителя', 'КодПолучателя', 'ГородНазначения', 'Пункт', 'СкладПолучатель', 'ДоставкаРассчитываетсяПо'];

async function stub(items: OneCItem[]): Promise<OneCResult[]> {
  await new Promise((r) => setTimeout(r, 500));
  try { localStorage.setItem('onec.last', JSON.stringify({ at: new Date().toISOString(), body: { items } }, null, 2)); } catch { /* нет хранилища */ }
  const fail = location.search.includes('onec=fail');
  return items.map((it) => {
    const miss = REQUIRED.filter((k) => !it[k]);
    const err = fail ? 'Заглушка: 1С не ответила (проверка ошибки)' : miss.length ? `Не заполнено: ${miss.join(', ')}` : !(it.Услуги as unknown[]).length ? 'Нет ни одного места' : '';
    return { guid: String(it.guid), Номер: String(it.Номер), Ошибка: err };
  });
}

export type SubmitResult = { Номер: string; Ошибка: string; status: 'review' | 'queued' | 'sent' | 'error' | 'redo' | 'rejected' };
export const API_URL = import.meta.env.VITE_API_URL as string | undefined;

async function toServer(intake: Intake, login: string): Promise<SubmitResult> {
  const res = await fetch(`${API_URL!.replace(/\/$/, '')}/api/intakes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${import.meta.env.VITE_TABLET_TOKEN ?? ''}` },
    body: JSON.stringify({ intake, login }),
  });
  if (!res.ok) throw new Error(`Сервер ответил ${res.status}`);
  return res.json();
}

// Подписанная спецификация: на сервер, без сервера — в заглушку 1С.
export async function submit(intake: Intake, login: string): Promise<SubmitResult> {
  if (API_URL) return toServer(intake, login);
  const [r] = await stub([toOneC(intake)]);
  return { Номер: r.Номер, Ошибка: r.Ошибка, status: r.Ошибка ? 'error' : 'sent' };
}

export const lastSent = () => { try { return localStorage.getItem('onec.last'); } catch { return null; } };
