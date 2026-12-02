import { useRef, useState } from 'react';
import { type Intake, KIDDO } from '../data';
import { Camera, Check as CheckIcon } from '../icons';

type Slot = { id: string; title: string; hint: string; group: string; screenshot?: boolean };

// По каждой модели четыре фото по порядку. Бирка первая: по её DataMatrix приложение узнаёт модель.
// Позже распознавание на планшете проверит, что на фото то, что просили, и предложит переснять.
const KINDS = [
  { kind: 'tag', title: 'Бирка с DataMatrix', hint: 'Код и текст бирки целиком' },
  { kind: 'cz', title: 'Скриншот Честного знака', hint: 'Из приложения «Честный знак»', screenshot: true },
  { kind: 'label', title: 'Вшитый ярлык', hint: 'Разверните, чтобы читался состав' },
  { kind: 'collar', title: 'Ярлык на воротнике', hint: 'Бренд должен читаться' },
];
// Модели снимаются друг за другом. Следующая модель начинается с её бирки,
// пока спецификатор не нажмёт «Других моделей нет». Комплект: у каждого изделия
// свои четыре фото и своя сверка (решение владельца 02.12.2026). Лимита фото нет.
// Код РВБ: одна поставка WB = одна спецификация, поэтому на спецификацию одно фото короба
// с наклейкой поставки (решение владельца 02.12.2026).
export const needsSupplyBox = (intake: Intake) => intake.clientCode.trim().toUpperCase().startsWith('РВБ');
const SUPPLY_BOX: Slot = { id: 'supply:box', title: 'Короб с наклейкой поставки', hint: 'Номер поставки WB должен читаться', group: 'Поставка WB' };

export function slotsOf(intake: Intake): Slot[] {
  const slots: Slot[] = needsSupplyBox(intake) ? [SUPPLY_BOX] : [];
  let n = 0;
  slots.push(...intake.models.flatMap((m, i) => {
    const prev = intake.models[i - 1];
    const sameKit = m.kit !== undefined && prev?.kit === m.kit;
    if (!sameKit) n++;
    const part = m.kit !== undefined ? `, изделие ${intake.models.slice(0, i + 1).filter((x) => x.kit === m.kit).length} комплекта` : '';
    const bags = m.bags.length ? ` · ${m.bags.length > 1 ? 'мешки' : 'мешок'} ${m.bags.join(', ')}` : '';
    const group = `Модель ${n}${part}: ${m.name}${bags}`;
    return KINDS.map((k) => ({ id: `${m.article}:${k.kind}`, title: k.title, hint: k.hint, group, screenshot: k.screenshot }));
  }));
  if (!intake.modelsDone) {
    slots.push(intake.nextIsKit
      ? { id: NEW, title: 'Бирка следующего изделия комплекта', hint: 'Снимите бирку другого изделия из этого комплекта', group: 'Изделие комплекта' }
      : { id: NEW, title: 'Бирка следующей модели', hint: 'Возьмите товар другой модели. Других нет — нажмите «Других моделей нет»', group: `Модель ${n + 1}` });
  }
  return slots;
}
const NEW = 'new';
export const missingPhotos = (intake: Intake) => slotsOf(intake).filter((s) => s.id !== NEW && !intake.photos[s.id]);

// Тестовая сборка (1С на заглушке): можно пройти шаг без камеры — фото из галереи или картинка-заглушка.
const TEST_TOOLS = !import.meta.env.VITE_ONEC_URL;
function testPhoto(title: string): string {
  const c = document.createElement('canvas');
  c.width = 480; c.height = 360;
  const g = c.getContext('2d')!;
  g.fillStyle = '#cfd6de'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#3d4450'; g.font = '600 26px sans-serif'; g.fillText('Тестовое фото', 24, 60);
  g.font = '20px sans-serif'; g.fillText(title, 24, 100);
  return c.toDataURL('image/jpeg', 0.7);
}

async function compress(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8);
}

export default function Photos({ intake, update }: { intake: Intake; update: (p: Partial<Intake>) => void }) {
  const cam = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const slots = slotsOf(intake);
  const next = slots.find((s) => !intake.photos[s.id]);
  const [target, setTarget] = useState<string | null>(null);
  const active = slots.find((s) => s.id === target) ?? next;
  const total = Object.keys(intake.photos).length + intake.extra.length;
  const last = intake.models[intake.models.length - 1];

  const shoot = (slot?: Slot) => {
    setTarget(slot?.id ?? null);
    (slot?.screenshot ? gallery : cam).current?.click();
  };
  const onFile = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    apply(await compress(f));
  };
  const apply = (url: string, slot = active, extra = target === 'extra') => {
    if (slot?.id === NEW && !extra) {
      // Тестовый режим: название и артикул потом возьмём из DataMatrix и скриншота ЧЗ.
      const n = intake.models.length + 1;
      const article = `TEST-${n}`;
      const kit = intake.nextIsKit && last ? last.kit ?? Math.max(0, ...intake.models.map((m) => m.kit ?? 0)) + 1 : undefined;
      const models = kit !== undefined && last && last.kit === undefined ? [...intake.models.slice(0, -1), { ...last, kit }] : intake.models;
      const model = { name: `Модель ${n}`, article, bags: [], sources: structuredClone(KIDDO), kit };
      update({ models: [...models, model], photos: { ...intake.photos, [`${article}:tag`]: url }, nextIsKit: false });
    } else if (slot && !extra) update({ photos: { ...intake.photos, [slot.id]: url } });
    else update({ extra: [...intake.extra, url] });
    setTarget(null);
  };

  let group = '';
  return (
    <div className="panel">
      <h3>Фото · {total}</h3>
      {next ? (
        <button className="btn p" style={{ width: '100%', height: 'auto', minHeight: 56, padding: '8px 14px', justifyContent: 'flex-start', textAlign: 'left', whiteSpace: 'normal' }} onClick={() => shoot(next)}>
          <Camera />
          <span>Сейчас: {next.title}<small style={{ display: 'block', fontWeight: 500, fontSize: 13, opacity: 0.9 }}>{next.group.split(' · ')[0]}. {next.hint}</small></span>
        </button>
      ) : (
        <div className="verdict ok"><CheckIcon />Все нужные фото сняты</div>
      )}
      {next?.id === NEW && last && (
        <button className="btn" style={{ width: '100%', marginTop: 8, justifyContent: 'center' }} onClick={() => update({ nextIsKit: !intake.nextIsKit })}>
          {intake.nextIsKit ? 'Нет, это другая модель' : 'Это комплект: следующее изделие'}
        </button>
      )}
      {next?.id === NEW && (
        <button className="btn" style={{ width: '100%', marginTop: 8, justifyContent: 'center' }} onClick={() => update({ modelsDone: true, nextIsKit: false })}>
          Других моделей нет
        </button>
      )}
      {intake.modelsDone && (
        <button className="btn s" style={{ width: '100%', marginTop: 8, justifyContent: 'center' }} onClick={() => update({ modelsDone: false })}>
          Нашлась ещё модель
        </button>
      )}
      <ol className="shots">
        {slots.map((s, i) => {
          const head = s.group !== group ? (group = s.group) : null;
          const done = !!intake.photos[s.id];
          return (
            <li key={s.id}>
              {head && <div className="sg">{head}</div>}
              <button className={done ? 'done' : s === next ? 'now' : ''} onClick={() => shoot(s)} aria-label={`${s.title}${done ? ', снято, переснять' : ''}`}>
                <i>{done ? <CheckIcon size={14} /> : i + 1}</i>
                <span>{s.title}</span>
                {done && intake.photos[s.id].startsWith('data:') && <img src={intake.photos[s.id]} alt="" />}
                {s === next && <em>сейчас</em>}
              </button>
            </li>
          );
        })}
      </ol>
      <button className="btn s" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }} onClick={() => { setTarget('extra'); cam.current?.click(); }}><Camera />Доп. фото{intake.extra.length ? ` (${intake.extra.length})` : ''}</button>
      {TEST_TOOLS && next && (
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <button className="btn s" style={{ flex: 1, justifyContent: 'center' }} onClick={() => { setTarget(next.id); gallery.current?.click(); }}>Из галереи</button>
          <button className="btn s" style={{ flex: 1, justifyContent: 'center' }} onClick={() => { apply(testPhoto(next.title), next, false); setTarget(null); }}>Тестовое фото</button>
        </div>
      )}
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { onFile(e.target.files); e.target.value = ''; }} />
      <input ref={gallery} type="file" accept="image/*" hidden onChange={(e) => { onFile(e.target.files); e.target.value = ''; }} />
    </div>
  );
}
