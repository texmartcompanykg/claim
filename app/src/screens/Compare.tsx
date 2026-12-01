import type { ScreenProps } from '../App';
import { Back, Check as CheckIcon } from '../icons';

type Row = { field: string; cz: string; tag: string; label: string; status: 'ok' | 'bad' | 'none' };

// Пример сверки (куртка Frai). Позже строки заполнит распознавание текста с фото.
const ROWS: Row[] = [
  { field: 'Бренд', cz: 'Frai', tag: 'FRAI', label: 'FRAI', status: 'ok' },
  { field: 'Наименование', cz: 'Куртка женская', tag: 'Куртка жен.', label: '—', status: 'ok' },
  { field: 'Пол', cz: 'Женский', tag: 'Жен.', label: '—', status: 'ok' },
  { field: 'Размер', cz: '46', tag: '46', label: '46', status: 'ok' },
  { field: 'Цвет', cz: 'Бежевый', tag: 'Бежевый', label: '—', status: 'ok' },
  { field: 'Состав', cz: 'Полиэстер 100%', tag: 'ПЭ 100%', label: 'Полиэстер 100%', status: 'ok' },
  { field: 'Производитель', cz: 'ИП Алиева Р.', tag: 'ИП Алиева Раушан', label: '—', status: 'ok' },
  { field: 'Импортёр', cz: 'ООО «Фрай»', tag: '—', label: '—', status: 'none' },
  { field: 'Страна', cz: 'Кыргызстан', tag: 'Киргизия', label: 'Сделано в Кыргызстане', status: 'ok' },
  { field: 'Артикул', cz: 'FR-2231', tag: 'FR-2213', label: '—', status: 'bad' },
  { field: 'ТР ТС / ЕАС', cz: 'Есть', tag: 'ЕАС', label: 'ЕАС', status: 'ok' },
];
const STATUS = { ok: ['ok', 'Совпадает'], bad: ['dr', 'Расходится'], none: ['', 'Нет на ярлыке'] } as const;

export default function Compare({ go, update }: ScreenProps) {
  const bad = ROWS.filter((r) => r.status === 'bad').length;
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
        <table className="cmp">
          <thead><tr><th>Поле</th><th>Честный знак</th><th>Бирка</th><th>Вшитый ярлык</th><th>Итог</th></tr></thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.field} style={r.status === 'bad' ? { background: '#fff8e6' } : undefined}>
                <td><b>{r.field}</b></td><td>{r.cz}</td><td>{r.tag}</td><td>{r.label}</td>
                <td><span className={`tag ${STATUS[r.status][0]}`}>{STATUS[r.status][1]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p style={{ fontSize: 13, color: '#5b6470' }}>Страну берём только из «сделано в» или «произведено в». «Разработано в» не считается.</p>
      </div>
      <div className="foot">
        {bad > 0 && <div className="warn">Расхождений: {bad}. Приёмку можно сохранить только как «Не проверен» с комментарием.</div>}
        <div className="sp" />
        <button className="btn p big" onClick={() => { if (bad) update({ marking: 'unchecked' }); go('check'); }}><CheckIcon />Готово</button>
      </div>
    </div>
  );
}
