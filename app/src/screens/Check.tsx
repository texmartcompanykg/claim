import type { ScreenProps } from '../App';
import { PICKUP_PRICE, SERVICES, fmtKg, fmtRub, num } from '../data';
import { Back, Check as CheckIcon, Next } from '../icons';
import Saved from './Saved';
import { missingPhotos } from './Photos';
import { checkModels } from '../rules';

export default function Check({ intake, update, go, toast }: ScreenProps) {
  const svcTotal = SERVICES.reduce((a, s) => a + s.price * (intake.services[s.id] ?? 0), 0) + (intake.pickup ? PICKUP_PRICE : 0);
  const totalKg = intake.places.reduce((a, p) => a + num(p.weight), 0);
  const setSvc = (id: string, d: number) => update({ services: { ...intake.services, [id]: Math.max(0, (intake.services[id] ?? 0) + d) } });

  // Белый груз: дальше только с полной проверкой товара и без критичных нарушений.
  const save = () => {
    if (intake.kind !== 'grey') {
      if (!intake.models.length || missingPhotos(intake).length || !intake.modelsDone) { toast('Сначала закончите проверку товара'); return go('goods'); }
      if (checkModels(intake.models).level === 'critical') return toast('Критично: приёмка ждёт решения проверяющего');
    }
    go('sign');
  };

  return (
    <>
      <div className="content">
        <div className="svcgrid">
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

        </div>
      </div>
      <div className="foot">
        <button className="btn" onClick={() => go('places')}><Back />Места</button>
        <Saved />
        <div className="sp" />
        <button className="btn p big" onClick={save}>Дальше: акт <Next /></button>
      </div>
    </>
  );
}
