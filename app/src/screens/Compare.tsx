import type { ScreenProps } from '../App';
import { Back, Check as CheckIcon } from '../icons';
import ComparisonTable from './ComparisonTable';
import { check } from '../rules';

export default function Compare({ intake, go }: ScreenProps) {
  const model = intake.models[intake.openModel] ?? intake.models[0];
  const { level } = check(model.sources);
  return (
    <div className="app client">
      <header className="top">
        <button className="btn s" onClick={() => go('check')}><Back />Назад</button>
        <div><div className="num" style={{ fontSize: 22 }}>Сверка с Честным знаком</div><div className="meta" style={{ margin: 0 }}>Модель {intake.openModel + 1} из {intake.models.length}: {model.name}, артикул {model.article}</div></div>
      </header>
      <div className="content" style={{ overflow: 'auto' }}>
        <div className="src">
          <div className="srcc"><div className="thumb" />Скриншот Честного знака</div>
          <div className="srcc"><div className="thumb" />Бирка с DataMatrix<br />0104630568338091</div>
          <div className="srcc"><div className="thumb" />Вшитый ярлык</div>
        </div>
        <ComparisonTable sources={model.sources} />
      </div>
      <div className="foot">
        {level === 'critical' && <div className="warn" style={{ background: '#fde5e5', color: '#b3261e' }}>Есть критичные расхождения. После сохранения вся приёмка уйдёт на решение проверяющему.</div>}
        <div className="sp" />
        <button className="btn p big" onClick={() => go('check')}><CheckIcon />Готово</button>
      </div>
    </div>
  );
}
