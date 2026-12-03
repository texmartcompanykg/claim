import { useEffect, useState } from 'react';
import { type Level, VERDICT, checkModels } from '../rules';
import ComparisonTable from '../screens/ComparisonTable';
import { Back } from '../icons';
import { type Decision, type Review, ON_SERVER, QUEUE, api } from './queue';

const DEMO_ME = 'Жанара Келдибекова';
const DECISIONS: Record<Decision, { text: string; cls: string; done: string }> = {
  accept: { text: 'Принять', cls: 'ok', done: 'Принят' },
  redo: { text: 'Вернуть клиенту на переделку', cls: 'dr', done: 'Возвращён на переделку' },
  reject: { text: 'Не принимать', cls: 'bad', done: 'Не принят' },
};
type Tab = 'critical' | 'minor' | 'error' | 'done';
const TABS: { id: Tab; title: string }[] = [
  { id: 'critical', title: 'Ждут решения' },
  { id: 'minor', title: 'С незначительными нарушениями' },
  { id: 'error', title: 'Не ушли в 1С' },
  { id: 'done', title: 'Решённые' },
];
const now = () => new Date().toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const levelOf = (r: Review): Level => checkModels(r.models).level;
const tabOf = (r: Review): Tab | null => (r.status === 'error' ? 'error' : r.decision ? 'done' : levelOf(r) === 'critical' ? 'critical' : levelOf(r) === 'minor' ? 'minor' : null);
const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

export default function Admin() {
  const [queue, setQueue] = useState<Review[]>(ON_SERVER ? [] : QUEUE);
  const [me, setMe] = useState(ON_SERVER ? '' : DEMO_ME);
  const [problem, setProblem] = useState('');
  useEffect(() => {
    if (!ON_SERVER) return;
    const load = () => api.queue().then((q) => { setQueue(q); setProblem(''); }).catch((e) => setProblem(String(e.message ?? e)));
    api.me().then((m) => setMe(m.name)).catch(() => {});
    load();
    const t = setInterval(load, 30e3);
    return () => clearInterval(t);
  }, []);
  const [tab, setTab] = useState<Tab>('critical');
  const [open, setOpen] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [note, setNote] = useState('');

  const idOf = (r: Review) => r.guid ?? r.number;
  const patch = (id: string, p: Partial<Review>) => setQueue((q) => q.map((r) => (idOf(r) === id ? { ...r, ...p } : r)));
  const put = (r: Review) => patch(idOf(r), r);
  const run = (f: () => Promise<Review>) => f().then((r) => { put(r); setProblem(''); return r; }).catch((e) => { setProblem(String(e.message ?? e)); throw e; });
  const list = queue.filter((r) => tabOf(r) === tab);
  const cur = queue.find((r) => idOf(r) === open);

  const decide = (kind: Decision) => {
    if (!cur) return;
    if (kind !== 'accept' && !comment.trim()) return;
    const done = () => { setComment(''); setOpen(null); };
    if (ON_SERVER && cur.guid) return void run(() => api.decide(cur.guid!, kind, comment.trim())).then(done, () => {});
    patch(idOf(cur), { decision: { kind, who: me, time: now(), comment: comment.trim() } });
    done();
  };

  return (
    <div className="app" style={{ gridTemplateRows: '64px 1fr' }}>
      <header className="top">
        <div className="logo"><span><span className="r">RED</span> <span className="e">EXPRESS</span></span><small>Проверка приёмок</small></div>
        <div className="sp" />
        <div className="user"><div className="ava">{initials(me || '?')}</div><div className="who"><b style={{ fontWeight: 600 }}>{me}</b><small>проверка приёмок</small></div></div>
      </header>
      {!cur ? (
        <main className="content"><div style={{ maxWidth: 1200, margin: '0 auto' }}>
          <h1 className="num" style={{ fontSize: 26, margin: '4px 0 12px' }}>Приёмки на проверке</h1>
          {problem && <p role="alert" style={{ margin: '0 0 12px', color: '#b3261e', fontWeight: 600 }}>{problem}</p>}
          <nav className="steps" style={{ padding: 0, marginBottom: 16 }} aria-label="Разделы">
            {TABS.map((t) => (
              <button key={t.id} className={`step ${tab === t.id ? 'on' : ''}`} onClick={() => setTab(t.id)}>
                {t.title}<i>{queue.filter((r) => tabOf(r) === t.id).length}</i>
              </button>
            ))}
          </nav>
          {list.length === 0 ? <p style={{ color: '#5b6470' }}>Здесь пусто.</p> : (
            <table>
              <thead><tr><th>Спецификация</th><th>Клиент</th><th>Склад, спецификатор</th><th>Мест</th><th>{tab === 'done' ? 'Решение' : tab === 'error' ? 'Что ответила 1С' : 'Что не так'}</th></tr></thead>
              <tbody>
                {list.map((r) => {
                  const want = tab === 'minor' ? 'minor' : 'critical';
                  const bad = checkModels(r.models).results.flatMap((m) => m.rows.filter((x) => x.level === want).map((x) => ({ ...x, id: `${m.model.article}-${x.id}`, title: `${m.model.name}: ${x.level === 'critical' ? x.note.charAt(0).toLowerCase() + x.note.slice(1) : x.title.toLowerCase()}` })));
                  return (
                    <tr key={idOf(r)} onClick={() => setOpen(idOf(r))} style={{ cursor: 'pointer' }}>
                      <td><button className="it" style={{ minHeight: 0, padding: 0 }} onClick={() => setOpen(idOf(r))}><b>{r.number}</b></button><span style={{ fontSize: 13, color: '#5b6470' }}>{r.time}</span></td>
                      <td>{r.client}<br /><span style={{ fontSize: 13, color: '#5b6470' }}>{r.goods}</span></td>
                      <td>{r.warehouse}<br /><span style={{ fontSize: 13, color: '#5b6470' }}>{r.specifier}</span></td>
                      <td>{r.places}</td>
                      <td>{tab === 'error' ? <div style={{ fontSize: 14 }}>{r.error}</div> : r.decision
                        ? <><span className={`tag ${DECISIONS[r.decision.kind].cls}`}>{DECISIONS[r.decision.kind].done}</span><br /><span style={{ fontSize: 13, color: '#5b6470' }}>{r.decision.who}, {r.decision.time}</span></>
                        : bad.map((x) => <div key={x.id} style={{ fontSize: 14 }}>{x.title}</div>)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div></main>
      ) : (
        <main className="act" style={{ alignContent: 'start' }}>
          <div>
            <button className="btn s" onClick={() => setOpen(null)}><Back />К списку</button>
            <h1 className="num" style={{ fontSize: 26, margin: '12px 0 4px' }}>{cur.number}</h1>
            <dl className="kv">
              <dt>Клиент</dt><dd>{cur.client}</dd>
              {cur.phone && <><dt>Телефон</dt><dd><a href={`tel:${cur.phone.replace(/\s/g, '')}`}>{cur.phone}</a></dd></>}
              <dt>Товар</dt><dd>{cur.goods}, {cur.places} мест</dd>
              <dt>Склад</dt><dd>{cur.warehouse}</dd>
              <dt>Спецификатор</dt><dd>{cur.specifier}, {cur.time}</dd>
            </dl>
            <div className="src">
              <div className="srcc"><div className="thumb" />Скриншот Честного знака</div>
              <div className="srcc"><div className="thumb" />Бирка</div>
              <div className="srcc"><div className="thumb" />Вшитый ярлык</div>
            </div>
            {cur.models.map((m, i) => (
              <section key={m.article} style={{ marginTop: i ? 24 : 0 }}>
                <h2 style={{ font: '700 18px Inter', margin: '0 0 8px' }}>Модель {i + 1} из {cur.models.length}: {m.name} <span style={{ fontWeight: 400, color: '#5b6470', fontSize: 15 }}>артикул {m.article}</span></h2>
                <ComparisonTable sources={m.sources} />
              </section>
            ))}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="panel">
              <h3>Связь с клиентом</h3>
              {cur.notes.length === 0 && <p style={{ margin: '0 0 8px', color: '#5b6470', fontSize: 15 }}>Записей пока нет.</p>}
              {cur.notes.map((n, i) => <div className="sum" key={i} style={{ display: 'block' }}><span style={{ fontSize: 13 }}>{n.time}, {n.who}</span><div>{n.text}</div></div>)}
              <label htmlFor="note" className="sr">Запись о разговоре</label>
              <textarea id="note" className="inp" style={{ height: 72, padding: 10 }} placeholder="Например: позвонила, клиент перешьёт ярлыки" value={note} onChange={(e) => setNote(e.target.value)} />
              <button className="btn s" style={{ marginTop: 8 }} disabled={!note.trim()} onClick={() => {
                if (ON_SERVER && cur.guid) return void run(() => api.note(cur.guid!, note.trim())).then(() => setNote(''), () => {});
                patch(idOf(cur), { notes: [...cur.notes, { time: now(), who: me, text: note.trim() }] }); setNote('');
              }}>Добавить запись</button>
            </div>
            {cur.status === 'error' && (
              <div className="panel">
                <h3>Не ушла в 1С</h3>
                <p style={{ margin: '0 0 10px', fontSize: 15 }}>{cur.error}</p>
                <p style={{ margin: '0 0 10px', fontSize: 14, color: '#5b6470' }}>Исправьте в 1С (например, заведите клиента) и отправьте снова.</p>
                <button className="btn p" onClick={() => void run(() => api.retry(cur.guid!)).catch(() => {})}>Отправить в 1С снова</button>
              </div>
            )}
            {(cur.status !== 'error' || cur.decision) && <div className="panel">
              <h3>Решение</h3>
              {cur.decision ? (
                <p style={{ margin: 0 }}><span className={`tag ${DECISIONS[cur.decision.kind].cls}`}>{DECISIONS[cur.decision.kind].done}</span><br />{cur.decision.who}, {cur.decision.time}{cur.decision.comment && <><br />{cur.decision.comment}</>}</p>
              ) : ON_SERVER && cur.status !== 'review' ? (
                <p style={{ margin: 0, fontSize: 15 }}>Нарушения незначительные, спецификация ушла в 1С без проверки.{cur.status === 'sent' ? '' : ' В 1С ещё не записана.'}</p>
              ) : (
                <>
                  <p style={{ margin: '0 0 8px', fontSize: 15 }}>Система: <b>{VERDICT[levelOf(cur)].text.toLowerCase()}</b>.</p>
                  <label htmlFor="cmt" style={{ fontSize: 14, fontWeight: 600, color: '#3d4450' }}>Комментарий (нужен, если не принимаете)</label>
                  <textarea id="cmt" className="inp" style={{ height: 72, padding: 10, marginTop: 6 }} value={comment} onChange={(e) => setComment(e.target.value)} />
                  <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
                    <button className="btn p" onClick={() => decide('accept')}>Принять</button>
                    <button className="btn" disabled={!comment.trim()} onClick={() => decide('redo')}>Вернуть клиенту на переделку</button>
                    <button className="btn" style={{ color: '#b3261e' }} disabled={!comment.trim()} onClick={() => decide('reject')}>Не принимать</button>
                  </div>
                </>
              )}
            </div>}
          </div>
        </main>
      )}
    </div>
  );
}
