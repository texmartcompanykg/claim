import type { ScreenProps } from '../App';
import { PICKUP_PRICE, SERVICES, fmtKg, fmtRub, num } from '../data';
import { Back, Check as CheckIcon, Next } from '../icons';
import Saved from './Saved';
import Photos, { missingPhotos } from './Photos';
import { LEVEL_TAG, Verdict } from './ComparisonTable';
import { checkModels } from '../rules';

export default function Check({ intake, update, go, toast }: ScreenProps) {
  const verdict = checkModels(intake.models);
  const svcTotal = SERVICES.reduce((a, s) => a + s.price * (intake.services[s.id] ?? 0), 0) + (intake.pickup ? PICKUP_PRICE : 0);
  const totalKg = intake.places.reduce((a, p) => a + num(p.weight), 0);
  const setSvc = (id: string, d: number) => update({ services: { ...intake.services, [id]: Math.max(0, (intake.services[id] ?? 0) + d) } });

  const save = () => {
    if (!intake.models.length) return toast('Сверьте хотя бы одну модель: отсканируйте DataMatrix');
    const miss = missingPhotos(intake);
    if (!miss.length && !intake.modelsDone) return toast('Снимите бирку следующей модели или нажмите «Других моделей нет»');
    if (miss.length) return toast(`Осталось снять: ${miss.length} фото. Следующее: «${miss[0].title}»`);
    if (checkModels(intake.models).level === 'critical') {
      // Решение владельца 02.12.2026: пока проверяющий не решит, приёмка не сохраняется и акт не подписывается.
      return toast('Критично: приёмка ждёт решения проверяющего. Пока он не решит, она не сохраняется и акт не подписывается');
    }
    go('sign');
  };

  return (
    <>
      <div className="content">
        <div className="checkgrid">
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
            <h3>Проверка товара</h3>
            <Verdict level={verdict.level} note={`Моделей: ${intake.models.length}. Итог по худшей модели`} />
            <ul className="models">
              {verdict.results.map((r, i) => (
                <li key={r.model.article}>
                  <button onClick={() => { update({ openModel: i }); go('compare'); }}>
                    <span><b>{r.model.name}</b><small>артикул {r.model.article} · {r.model.bags.length > 1 ? "мешки" : "мешок"} {r.model.bags.join(", ")}</small></span>
                    <span className={`tag ${LEVEL_TAG[r.level][0]}`}>{LEVEL_TAG[r.level][1]}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <Photos intake={intake} update={update} />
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
