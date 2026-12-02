import type { ScreenProps } from '../App';
import { Back, Check as CheckIcon } from '../icons';
import ComparisonTable from './ComparisonTable';
import { SOURCES, check } from '../rules';

export default function Compare({ intake, go }: ScreenProps) {
  const model = intake.models[intake.openModel] ?? intake.models[0];
  const { level } = check(model.sources);
  return (
    <div className="app client">
      <header className="top">
        <button className="btn s" onClick={() => go('goods')}><Back />Назад</button>
        <div><div className="num" style={{ fontSize: 22 }}>Сверка с Честным знаком</div><div className="meta" style={{ margin: 0 }}>Модель {intake.openModel + 1} из {intake.models.length}: {model.name}, артикул {model.article}</div></div>
      </header>
      <div className="content" style={{ overflow: 'auto' }}>
        <div className="src">
          {SOURCES.map((x) => (
            <div className="srcc" key={x.id}>
              {intake.photos[`${model.article}:${x.id}`]?.startsWith('data:') ? <img className="thumb" src={intake.photos[`${model.article}:${x.id}`]} alt="" /> : <div className="thumb" />}
              {x.id === 'cz' ? 'Скриншот ЧЗ' : x.title}
            </div>
          ))}
        </div>
        <ComparisonTable sources={model.sources} />
      </div>
      <div className="foot">
        {level === 'critical' && <div className="warn" style={{ background: '#fde5e5', color: '#b3261e' }}>Есть критичные расхождения. После сохранения вся приёмка уйдёт на решение проверяющему.</div>}
        <div className="sp" />
        <button className="btn p big" onClick={() => go('goods')}><CheckIcon />Готово</button>
      </div>
    </div>
  );
}
