import { type Item, type Source, VERDICT, check } from '../rules';

const CELL = { ok: ['ok', 'Совпадает'], minor: ['dr', 'Расходится'], critical: ['bad', 'Критично'] } as const;

export function Verdict({ sources }: { sources: Record<Source, Item> }) {
  const { level, rows } = check(sources);
  const n = rows.filter((r) => r.level !== 'ok').length;
  return (
    <div className={`verdict ${level}`} role="status">
      <span>{VERDICT[level].text}{n > 0 && <small>Расхождений: {n}</small>}</span>
    </div>
  );
}

export default function ComparisonTable({ sources }: { sources: Record<Source, Item> }) {
  const { rows } = check(sources);
  return (
    <>
      <Verdict sources={sources} />
      <table className="cmp" style={{ marginTop: 12 }}>
        <thead><tr><th>Поле</th><th>Честный знак</th><th>Бирка</th><th>Вшитый ярлык</th><th>Итог</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className={r.level}>
              <td><b>{r.title}</b></td>
              {r.values.map((v, i) => <td key={i}>{v || '—'}</td>)}
              <td><span className={`tag ${CELL[r.level][0]}`}>{CELL[r.level][1]}</span>{r.level === 'critical' && <small>{r.note}</small>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ fontSize: 13, color: '#5b6470' }}>Страну берём только из «сделано в» или «произведено в». «Разработано в» не считается.</p>
    </>
  );
}
