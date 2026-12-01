import { useRef, useState } from 'react';
import type { Intake } from '../data';
import { Camera, Check as CheckIcon } from '../icons';

export const MAX_PHOTOS = 20;

type Slot = { id: string; title: string; hint: string; group: string; screenshot?: boolean };

// Порядок съёмки: сначала общие фото, потом по каждой модели — ЧЗ, бирка, ярлык.
export function slotsOf(intake: Intake): Slot[] {
  const common: Slot[] = [
    { id: 'bags', title: 'Все мешки вместе', hint: 'Отойдите, чтобы в кадр вошли все места', group: 'Общие' },
    { id: 'goods', title: 'Товар в открытом мешке', hint: 'Откройте любой мешок', group: 'Общие' },
    { id: 'tags', title: 'Метки и штрихкоды на мешках', hint: 'Номера мешков должны читаться', group: 'Общие' },
  ];
  const models = intake.models.flatMap((m) => {
    const group = `${m.name} · ${m.bags.length > 1 ? 'мешки' : 'мешок'} ${m.bags.join(', ')}`;
    return [
      { id: `${m.article}:cz`, title: 'Скриншот Честного знака', hint: 'Из приложения «Честный знак»', group, screenshot: true },
      { id: `${m.article}:tag`, title: 'Бирка с DataMatrix', hint: 'Код и текст бирки целиком', group },
      { id: `${m.article}:label`, title: 'Вшитый ярлык', hint: 'Разверните ярлык, чтобы читался состав', group },
    ];
  });
  return [...common, ...models];
}
export const missingPhotos = (intake: Intake) => slotsOf(intake).filter((s) => !intake.photos[s.id]);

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

  const shoot = (slot?: Slot) => {
    setTarget(slot?.id ?? null);
    (slot?.screenshot ? gallery : cam).current?.click();
  };
  const onFile = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    const url = await compress(f);
    if (active && target !== 'extra') update({ photos: { ...intake.photos, [active.id]: url } });
    else update({ extra: [...intake.extra, url] });
    setTarget(null);
  };

  let group = '';
  return (
    <div className="panel">
      <h3>Фото · {total} из {MAX_PHOTOS}</h3>
      {next ? (
        <button className="btn p" style={{ width: '100%', height: 'auto', minHeight: 56, padding: '8px 14px', justifyContent: 'flex-start', textAlign: 'left', whiteSpace: 'normal' }} onClick={() => shoot(next)}>
          <Camera />
          <span>Сейчас: {next.title}<small style={{ display: 'block', fontWeight: 500, fontSize: 13, opacity: 0.9 }}>{next.group.split(' · ')[0]}. {next.hint}</small></span>
        </button>
      ) : (
        <div className="verdict ok"><CheckIcon />Все нужные фото сняты</div>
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
      {total < MAX_PHOTOS && <button className="btn s" style={{ width: '100%', justifyContent: 'center' }} onClick={() => { setTarget('extra'); cam.current?.click(); }}><Camera />Доп. фото{intake.extra.length ? ` (${intake.extra.length})` : ''}</button>}
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { onFile(e.target.files); e.target.value = ''; }} />
      <input ref={gallery} type="file" accept="image/*" hidden onChange={(e) => { onFile(e.target.files); e.target.value = ''; }} />
    </div>
  );
}
