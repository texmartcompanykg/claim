import { useState } from 'react';
import type { ScreenProps } from '../App';
import { Next } from '../icons';
import Saved from './Saved';
import Photos, { missingPhotos } from './Photos';
import { LEVEL_TAG, Verdict } from './ComparisonTable';
import { checkModels } from '../rules';
import { KIND_TITLE } from '../data';

// Шаг 1 «Проверка товара» (белый груз): фото по моделям, сверка с Честным знаком, итог.
// Товар проверяют до заведения спецификации (решение владельца 03.12.2026).
export default function Goods({ intake, update, go, toast }: ScreenProps) {
  const verdict = checkModels(intake.models);
  // Удаление модели — в два нажатия: «Удалить», затем «Точно удалить?». Фото модели удаляются вместе с ней.
  const [confirm, setConfirm] = useState<string | null>(null);
  const remove = (article: string) => {
    let models = intake.models.filter((m) => m.article !== article);
    // Если в комплекте осталось одно изделие, это уже не комплект.
    models = models.map((m) => (m.kit !== undefined && models.filter((x) => x.kit === m.kit).length < 2 ? { ...m, kit: undefined } : m));
    const photos = Object.fromEntries(Object.entries(intake.photos).filter(([k]) => !k.startsWith(`${article}:`)));
    update({ models, photos, openModel: 0, modelsDone: models.length ? intake.modelsDone : false });
    setConfirm(null);
    toast('Модель удалена');
  };
  const next = () => {
    if (!intake.models.length) return toast('Снимите бирку первой модели: по её DataMatrix приложение узнает модель');
    const miss = missingPhotos(intake);
    if (miss.length) return toast(`Осталось снять: ${miss.length} фото. Следующее: «${miss[0].title}»`);
    if (!intake.modelsDone) return toast('Снимите бирку следующей модели или нажмите «Других моделей нет»');
    // Пока проверяющий не решит, приёмка не сохраняется и акт не подписывается (решение владельца 02.12.2026).
    if (verdict.level === 'critical') return toast('Критично: приёмка ждёт решения проверяющего. Дальше — после его решения');
    go('requisites');
  };
  return (
    <>
      <div className="content">
        <div className="goodsbar">
          <span className="kindchip">{KIND_TITLE[intake.kind]}<button className="btn s" onClick={() => go('start')}>Изменить</button></span>
          <Verdict level={verdict.level} note={`Моделей: ${intake.models.length}. Итог по худшей модели`} />
        </div>
        <div className="goodsgrid">
          <div className="panel">
            <h3>Модели</h3>
            {!intake.models.length && <p className="meta">Снимите бирку с DataMatrix: модель появится здесь.</p>}
            <ul className="models">
              {verdict.results.map((r, i) => (
                <li key={r.model.article}>
                  <button onClick={() => { update({ openModel: i }); go('compare'); }}>
                    <span><b>{r.model.name}{r.model.kit !== undefined ? ' · комплект' : ''}</b><small>артикул {r.model.article} · сверка</small></span>
                    <span className={`tag ${LEVEL_TAG[r.level][0]}`}>{LEVEL_TAG[r.level][1]}</span>
                  </button>
                  {confirm === r.model.article
                    ? <span className="del"><button className="btn s danger" onClick={() => remove(r.model.article)}>Точно удалить?</button><button className="btn s" onClick={() => setConfirm(null)}>Нет</button></span>
                    : <button className="btn s del" aria-label={`Удалить модель ${r.model.name}`} onClick={() => setConfirm(r.model.article)}>Удалить</button>}
                </li>
              ))}
            </ul>
          </div>
          <Photos intake={intake} update={update} />
        </div>
      </div>
      <div className="foot">
        <Saved />
        <div className="sp" />
        <button className="btn p big" onClick={next}>Дальше: реквизиты <Next /></button>
      </div>
    </>
  );
}
