import type { ScreenProps } from '../App';
import { type Kind, RATES_BY_KIND } from '../data';
import { Next } from '../icons';

// Экран «Какой груз принимаем?» (макет, доска 0).
const TILES: { kind: Kind; title: string; sub: string; color: string; items: string[] }[] = [
  { kind: 'mp', title: 'Белый на маркетплейс', sub: 'Короба на Wildberries или Ozon', color: '#005baf',
    items: ['Фото товара по моделям', 'Фото короба с наклейкой поставки (РВБ)', 'Отправитель = получатель', 'Белый до МП'] },
  { kind: 'importer', title: 'Белый импортёру', sub: 'Мешки или короба до склада в России', color: '#17703d',
    items: ['Фото товара по моделям', 'Отправитель: изготовитель с бирки', 'Получатель: импортёр из Честного знака', 'Белый до склада, вес-габарит или до МП'] },
  { kind: 'grey', title: 'Серый', sub: 'Без проверки товара', color: '#5b6470',
    items: ['Без фото', 'Сразу реквизиты', 'Серый до склада, до МП или вес-габарит'] },
];

export default function Start({ intake, update, go }: ScreenProps) {
  const pick = (kind: Kind) => {
    const rates = RATES_BY_KIND[kind];
    update({
      kind,
      rate: rates.includes(intake.rate) ? intake.rate : rates[0],
      point: kind === 'mp' ? 'Маркетплейс' : intake.point === 'Маркетплейс' ? '' : intake.point,
    });
    go(kind === 'grey' ? 'requisites' : 'goods');
  };
  return (
    <div className="content">
      <h2 style={{ font: '700 20px Inter', margin: '0 0 12px' }}>Какой груз принимаем?</h2>
      <div className="tiles">
        {TILES.map((t) => (
          <button key={t.kind} className={`tile${intake.kind === t.kind ? ' on' : ''}`} style={{ '--c': t.color } as React.CSSProperties} onClick={() => pick(t.kind)}>
            <b>{t.title}</b>
            <span className="sub">{t.sub}</span>
            <ul>{t.items.map((x) => <li key={x}>{x}</li>)}</ul>
            <span className="go">Выбрать <Next /></span>
          </button>
        ))}
      </div>
    </div>
  );
}
