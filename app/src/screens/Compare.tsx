import type { ScreenProps } from '../App';
import { Back, Check as CheckIcon } from '../icons';
import ComparisonTable from './ComparisonTable';
import { check } from '../rules';

export default function Compare({ intake, go }: ScreenProps) {
  const { level } = check(intake.sources);
  return (
    <div className="app client">
      <header className="top">
        <button className="btn s" onClick={() => go('check')}><Back />Назад</button>
        <div className="num" style={{ fontSize: 24 }}>Сверка с Честным знаком</div>
      </header>
      <div className="content" style={{ overflow: 'auto' }}>
        <div className="src">
          <div className="srcc"><div className="thumb" />Скриншот Честного знака</div>
          <div className="srcc"><div className="thumb" />Бирка с DataMatrix<br />0104630568338091</div>
          <div className="srcc"><div className="thumb" />Вшитый ярлык</div>
        </div>
        <ComparisonTable sources={intake.sources} />
      </div>
      <div className="foot">
        {level === 'critical' && <div className="warn" style={{ background: '#fde5e5', color: '#b3261e' }}>Есть критичные расхождения. После сохранения приёмка уйдёт на решение проверяющему.</div>}
        <div className="sp" />
        <button className="btn p big" onClick={() => go('check')}><CheckIcon />Готово</button>
      </div>
    </div>
  );
}
