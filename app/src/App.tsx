import { useState } from 'react';
import { type Intake, newIntake, SHIFT, KIND_SHORT } from './data';
import { Check as CheckIcon, Plus } from './icons';
import Requisites from './screens/Requisites';
import Places from './screens/Places';
import Check from './screens/Check';
import Compare from './screens/Compare';
import Sign from './screens/Sign';
import Goods from './screens/Goods';
import Start from './screens/Start';
import Login from './screens/Login';

export type Screen = 'start' | 'goods' | 'requisites' | 'places' | 'check' | 'compare' | 'sign';
export type ScreenProps = {
  intake: Intake;
  update: (patch: Partial<Intake>) => void;
  go: (s: Screen) => void;
  toast: (text: string) => void;
};

// Шаги по макету: белый груз начинается с проверки товара, серый — сразу с реквизитов.
const stepsOf = (kind: Intake['kind']): { id: Screen; title: string }[] => [
  ...(kind === 'grey' ? [] : [{ id: 'goods' as Screen, title: 'Проверка товара' }]),
  { id: 'requisites', title: 'Реквизиты' },
  { id: 'places', title: 'Места' },
  { id: 'check', title: 'Услуги' },
];

const STATUS = {
  draft: { cls: 'q', text: 'Черновик' },
  sent: { cls: 'ok', text: 'Отправлено' },
  queued: { cls: 'dr', text: 'В очереди' },
  review: { cls: 'bad', text: 'Ждёт решения' },
} as const;

export default function App() {
  const [intake, setIntake] = useState<Intake>(newIntake);
  const [screen, setScreen] = useState<Screen>('start');
  const [user, setUser] = useState<string | null>(null);
  // Вперёд по вкладкам шагов — только на уже пройденные шаги; новый шаг открывает кнопка «Дальше» после проверок.
  const [reached, setReached] = useState<Screen[]>([]);
  const go = (s: Screen) => { setReached((r) => (r.includes(s) ? r : [...r, s])); setScreen(s); };
  const [message, setMessage] = useState<string | null>(null);

  const update = (patch: Partial<Intake>) => setIntake((i) => ({ ...i, ...patch }));
  const toast = (text: string) => {
    setMessage(text);
    window.setTimeout(() => setMessage(null), 2500);
  };
  const props: ScreenProps = { intake, update, go, toast };

  if (!user) return <Login onLogin={setUser} />;
  if (screen === 'compare') return <><Compare {...props} />{message && <div className="toast" role="status">{message}</div>}</>;
  if (screen === 'sign') return <><Sign {...props} />{message && <div className="toast" role="status">{message}</div>}</>;

  const STEPS = stepsOf(intake.kind);
  const stepIndex = STEPS.findIndex((s) => s.id === screen);
  const [prefix, ...rest] = intake.number.split('.');
  const stamp = rest.join('.');

  return (
    <div className="app">
      <header className="top">
        <div className="logo"><span><span className="r">RED</span> <span className="e">EXPRESS</span></span><small>Спецификатор</small></div>
        <div className="st wh" style={{ marginLeft: 12 }}>Склад Бишкек, ул. Горького</div>
        <div className="sp" />
        <div className="st"><span className="dot" />RFID-ридер подключён</div>
        <div className="st"><span className="dot" />1С на связи</div>
        <div className="user"><div className="ava">{user.slice(0, 2).toUpperCase()}</div><div className="who"><b style={{ fontWeight: 600 }}>{user}</b><small>учётная запись 1С</small></div></div>
      </header>
      <div className="body">
        <aside className="side" aria-label="Приёмки за смену">
          <button className="new" onClick={() => { setIntake(newIntake()); setReached([]); setScreen('start'); toast('Новая приёмка создана'); }}><Plus />Новая приёмка</button>
          <h2>За смену: {SHIFT.length + 1} приёмок</h2>
          <ul className="list">
            <li><button className="it on"><b>{intake.number}</b><i className={`kindtag ${intake.kind}`}>{screen === 'start' ? 'Тип не выбран' : KIND_SHORT[intake.kind]}</i><span>{intake.clientCode} · {intake.places.length} места<em className={`tag ${STATUS.draft.cls}`} style={{ fontStyle: 'normal' }}>{STATUS.draft.text}</em></span></button></li>
            {SHIFT.map((s) => (
              <li key={s.number}><button className="it"><b>{s.number}</b><i className={`kindtag ${s.kind}`}>{KIND_SHORT[s.kind]}</i><span>{s.client} · {s.places} мест<em className={`tag ${STATUS[s.status].cls}`} style={{ fontStyle: 'normal' }}>{STATUS[s.status].text}</em></span></button></li>
            ))}
          </ul>
        </aside>
        <main className="main" style={screen === 'start' ? { gridTemplateRows: 'auto 1fr' } : undefined}>
          <div className="head"><div>
            <div className="num">{prefix}.<em>{stamp.slice(0, 10)}</em>{stamp.slice(10)}</div>
            {screen !== 'start' && <span className={`kindbadge ${intake.kind}`}>{KIND_SHORT[intake.kind]}<small>{intake.rate}</small></span>}
            <div className="meta">Спецификация от {intake.createdAt} · номер создан на планшете</div>
          </div></div>
          {screen !== 'start' && <nav className="steps" aria-label="Шаги приёмки">
            {STEPS.map((s, i) => (
              <button key={s.id} className={`step ${i === stepIndex ? 'on' : i < stepIndex ? 'done' : ''}`} aria-current={i === stepIndex ? 'step' : undefined} disabled={i > stepIndex && !reached.includes(s.id)} onClick={() => setScreen(s.id)}>
                <i>{i < stepIndex ? <CheckIcon size={14} /> : i + 1}</i>{s.title}
              </button>
            ))}
          </nav>}
          {screen === 'start' && <Start {...props} />}
          {screen === 'goods' && <Goods {...props} />}
          {screen === 'requisites' && <Requisites {...props} />}
          {screen === 'places' && <Places {...props} />}
          {screen === 'check' && <Check {...props} />}
        </main>
      </div>
      {message && <div className="toast" role="status">{message}</div>}
    </div>
  );
}
