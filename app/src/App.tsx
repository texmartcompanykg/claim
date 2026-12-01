import { useState } from 'react';
import { type Intake, newIntake, SHIFT } from './data';
import { Check as CheckIcon, Plus } from './icons';
import Requisites from './screens/Requisites';
import Places from './screens/Places';
import Check from './screens/Check';
import Compare from './screens/Compare';
import Sign from './screens/Sign';

export type Screen = 'requisites' | 'places' | 'check' | 'compare' | 'sign';
export type ScreenProps = {
  intake: Intake;
  update: (patch: Partial<Intake>) => void;
  go: (s: Screen) => void;
  toast: (text: string) => void;
};

const STEPS: { id: Screen; title: string }[] = [
  { id: 'requisites', title: 'Реквизиты' },
  { id: 'places', title: 'Места' },
  { id: 'check', title: 'Услуги и проверка' },
];

const STATUS = {
  draft: { cls: 'q', text: 'Черновик' },
  sent: { cls: 'ok', text: 'Отправлено' },
  queued: { cls: 'dr', text: 'В очереди' },
  review: { cls: 'bad', text: 'Ждёт решения' },
} as const;

export default function App() {
  const [intake, setIntake] = useState<Intake>(newIntake);
  const [screen, setScreen] = useState<Screen>('requisites');
  const [message, setMessage] = useState<string | null>(null);

  const update = (patch: Partial<Intake>) => setIntake((i) => ({ ...i, ...patch }));
  const toast = (text: string) => {
    setMessage(text);
    window.setTimeout(() => setMessage(null), 2500);
  };
  const props: ScreenProps = { intake, update, go: setScreen, toast };

  if (screen === 'compare') return <><Compare {...props} />{message && <div className="toast" role="status">{message}</div>}</>;
  if (screen === 'sign') return <><Sign {...props} />{message && <div className="toast" role="status">{message}</div>}</>;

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
        <div className="user"><div className="ava">АТ</div><div className="who"><b style={{ fontWeight: 600 }}>Айбек Токтогулов</b><small>смена с 08:00</small></div></div>
      </header>
      <div className="body">
        <aside className="side" aria-label="Приёмки за смену">
          <button className="new" onClick={() => { setIntake(newIntake()); setScreen('requisites'); toast('Новая приёмка создана'); }}><Plus />Новая приёмка</button>
          <h2>За смену: {SHIFT.length + 1} приёмок</h2>
          <ul className="list">
            <li><button className="it on"><b>{intake.number}</b><span>{intake.clientCode} · {intake.places.length} места<em className={`tag ${STATUS.draft.cls}`} style={{ fontStyle: 'normal' }}>{STATUS.draft.text}</em></span></button></li>
            {SHIFT.map((s) => (
              <li key={s.number}><button className="it"><b>{s.number}</b><span>{s.client} · {s.places} мест<em className={`tag ${STATUS[s.status].cls}`} style={{ fontStyle: 'normal' }}>{STATUS[s.status].text}</em></span></button></li>
            ))}
          </ul>
        </aside>
        <main className="main">
          <div className="head"><div>
            <div className="num">{prefix}.<em>{stamp.slice(0, 10)}</em>{stamp.slice(10)}</div>
            <div className="meta">Спецификация от {intake.createdAt} · номер создан на планшете</div>
          </div></div>
          <nav className="steps" aria-label="Шаги приёмки">
            {STEPS.map((s, i) => (
              <button key={s.id} className={`step ${i === stepIndex ? 'on' : i < stepIndex ? 'done' : ''}`} aria-current={i === stepIndex ? 'step' : undefined} onClick={() => setScreen(s.id)}>
                <i>{i < stepIndex ? <CheckIcon size={14} /> : i + 1}</i>{s.title}
              </button>
            ))}
          </nav>
          {screen === 'requisites' && <Requisites {...props} />}
          {screen === 'places' && <Places {...props} />}
          {screen === 'check' && <Check {...props} />}
        </main>
      </div>
      {message && <div className="toast" role="status">{message}</div>}
    </div>
  );
}
