import { useRef } from 'react';
import type { ScreenProps } from '../App';
import { CHECKS, PICKUP_PRICE, SERVICES, fmtKg, fmtRub, num } from '../data';
import { Back, Camera, Check as CheckIcon, Next } from '../icons';
import Saved from './Saved';
import { Verdict } from './ComparisonTable';
import { check } from '../rules';

const MIN_PHOTOS = 4;
const MAX_PHOTOS = 20;

// Сжимаем фото до 1600 px по длинной стороне, JPEG 80 %.
async function compress(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8);
}

export default function Check({ intake, update, go, toast }: ScreenProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const svcTotal = SERVICES.reduce((a, s) => a + s.price * (intake.services[s.id] ?? 0), 0) + (intake.pickup ? PICKUP_PRICE : 0);
  const totalKg = intake.places.reduce((a, p) => a + num(p.weight), 0);
  const setSvc = (id: string, d: number) => update({ services: { ...intake.services, [id]: Math.max(0, (intake.services[id] ?? 0) + d) } });
  const checked = intake.marking === 'checked';

  const addPhotos = async (files: FileList | null) => {
    if (!files) return;
    const room = MAX_PHOTOS - intake.photos.length;
    const list = Array.from(files).slice(0, room);
    const urls = await Promise.all(list.map(compress));
    update({ photos: [...intake.photos, ...urls] });
    if (files.length > room) toast(`Можно не больше ${MAX_PHOTOS} фото`);
  };

  const save = () => {
    if (intake.photos.length < MIN_PHOTOS) return toast(`Нужно не меньше ${MIN_PHOTOS} фото`);
    if (checked && !CHECKS.every((c) => intake.checks[c.id])) return toast('Отметьте все пункты проверки или выберите «Не проверен»');
    if (check(intake.sources).level === 'critical') {
      toast('Критичные расхождения: приёмка ушла на решение проверяющему');
      return go('requisites');
    }
    go('sign');
  };

  return (
    <>
      <div className="content">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(320px,1fr))', gap: 16 }}>
          <div className="panel">
            <h3>Доп. услуги</h3>
            {SERVICES.map((s) => (
              <div className="svc" key={s.id}>
                <span className="nm">{s.name}</span>
                <span className="pr">{fmtRub(s.price)}</span>
                <div className="step2">
                  <button aria-label={`Меньше: ${s.name}`} onClick={() => setSvc(s.id, -1)}>−</button>
                  <b aria-live="polite">{intake.services[s.id] ?? 0}</b>
                  <button aria-label={`Больше: ${s.name}`} onClick={() => setSvc(s.id, 1)}>+</button>
                </div>
              </div>
            ))}
            <label className="chk" onClick={() => update({ pickup: !intake.pickup })}>
              <span className={`box ${intake.pickup ? 'on' : ''}`} role="checkbox" aria-checked={intake.pickup}>{intake.pickup && <CheckIcon />}</span>
              <span style={{ flex: 1 }}>Забор груза<small>Забрали груз у клиента</small></span>
              <span className="pr" style={{ color: '#5b6470', fontSize: 14 }}>{fmtRub(PICKUP_PRICE)}</span>
            </label>
            <div className="sum"><span>Доп. услуги итого</span><b>{fmtRub(svcTotal)}</b></div>
            <div className="sum"><span>Мест / вес</span><b>{intake.places.length} / {fmtKg(totalKg)} кг</b></div>
            <div className="sum"><span>Перевозка</span><b>считает 1С</b></div>
          </div>

          <div className="panel">
            <h3>Маркировка товара</h3>
            <div className="seg" role="radiogroup" aria-label="Маркировка товара" style={{ marginBottom: 8 }}>
              <button role="radio" aria-checked={checked} className={checked ? 'on' : ''} onClick={() => update({ marking: 'checked' })}>Проверен</button>
              <button role="radio" aria-checked={!checked} className={!checked ? 'on' : ''} onClick={() => update({ marking: 'unchecked' })}>Не проверен</button>
            </div>
            {checked ? CHECKS.map((c) => (
              <label className="chk" key={c.id} onClick={() => update({ checks: { ...intake.checks, [c.id]: !intake.checks[c.id] } })}>
                <span className={`box ${intake.checks[c.id] ? 'on' : ''}`} role="checkbox" aria-checked={!!intake.checks[c.id]}>{intake.checks[c.id] && <CheckIcon />}</span>
                <span>{c.title}<small>{c.hint}</small></span>
              </label>
            )) : <p style={{ color: '#3d4450', fontSize: 15 }}>Офис увидит, что товар не проверен.</p>}
            <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Verdict sources={intake.sources} />
              <button className="btn s" onClick={() => go('compare')}>Открыть сверку с Честным знаком</button>
            </div>
          </div>

          <div className="panel">
            <h3>Фото · {intake.photos.length} из {MIN_PHOTOS}–{MAX_PHOTOS}</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8 }}>
              {intake.photos.map((p, i) => (
                <div className="ph" key={i} style={p.startsWith('data:') ? { backgroundImage: `url(${p})`, backgroundSize: 'cover' } : undefined}>
                  {!p.startsWith('data:') && <span>{p}</span>}
                </div>
              ))}
              {intake.photos.length < MAX_PHOTOS && (
                <button className="ph add" onClick={() => fileRef.current?.click()}><span style={{ all: 'unset', display: 'grid', placeItems: 'center' }}><Camera />Снять</span></button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" capture="environment" multiple hidden onChange={(e) => { addPhotos(e.target.files); e.target.value = ''; }} />
            <p style={{ margin: '10px 0 0', fontSize: 13, color: '#5b6470' }}>Фото сжимаются до 1600 px, чтобы быстро уходили в 1С.</p>
          </div>
        </div>
      </div>
      <div className="foot">
        <button className="btn" onClick={() => go('places')}><Back />Места</button>
        <Saved />
        <div className="sp" />
        <button className="btn p big" onClick={save}>Сохранить <Next /></button>
      </div>
    </>
  );
}
