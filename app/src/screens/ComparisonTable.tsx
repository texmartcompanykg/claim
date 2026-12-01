import { type Item, type Level, type Source, SOURCES, VERDICT, check } from '../rules';

const CELL = { ok: ['ok', 'Совпадает'], minor: ['dr', 'Расходится'], critical: ['bad', 'Критично'] } as const;

export function Verdict({ level, note }: { level: Level; note?: string }) {
  return (
    <div className={`verdict ${level}`} role="status">
      <span>{VERDICT[level].text}{note && <small>{note}</small>}</span>
    </div>
  );
}

export const LEVEL_TAG = { ok: ['ok', 'Соответствует'], minor: ['dr', 'Незначительные'], critical: ['bad', 'Критично'] } as const;

export default function ComparisonTable({ sources }: { sources: Partial<Record<Source, Item>> }) {
  const { rows, level } = check(sources);
  const n = rows.filter((r) => r.level !== 'ok').length;
  return (
    <>
      <Verdict level={level} note={n ? `Расхождений: ${n}` : undefined} />
      <table className="cmp" style={{ marginTop: 12 }}>
        <thead><tr><th>Поле</th>{SOURCES.map((x) => <th key={x.id}>{x.title}</th>)}<th>Итог</th></tr></thead>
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
