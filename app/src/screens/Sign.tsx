import { useEffect, useRef, useState } from 'react';
import type { ScreenProps } from '../App';
import { ACCOUNT, KIND_SHORT, PICKUP_PRICE, SERVICES, fmtKg, fmtRub, num } from '../data';
import { Back, Check as CheckIcon } from '../icons';
import { submit } from '../onec';

export default function Sign({ intake, go, toast }: ScreenProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [signed, setSigned] = useState(false);
  const [fio, setFio] = useState('');
  const [agree, setAgree] = useState(false);

  useEffect(() => {
    const c = canvas.current!;
    c.width = c.offsetWidth * devicePixelRatio;
    c.height = c.offsetHeight * devicePixelRatio;
    const ctx = c.getContext('2d')!;
    ctx.scale(devicePixelRatio, devicePixelRatio);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1a1d23';
  }, []);

  const pos = (e: React.PointerEvent) => {
    // Экран может быть уменьшен (zoom в main.tsx): переводим точку касания в координаты холста.
    const c = canvas.current!;
    const r = c.getBoundingClientRect();
    const k = c.offsetWidth / r.width;
    return [(e.clientX - r.left) * k, (e.clientY - r.top) * k] as const;
  };
  const down = (e: React.PointerEvent) => {
    canvas.current!.setPointerCapture(e.pointerId);
    drawing.current = true;
    const ctx = canvas.current!.getContext('2d')!;
    ctx.beginPath();
    ctx.moveTo(...pos(e));
  };
  const move = (e: React.PointerEvent) => {
    if (!drawing.current) return;
    const ctx = canvas.current!.getContext('2d')!;
    ctx.lineTo(...pos(e));
    ctx.stroke();
    setSigned(true);
  };
  const clear = () => {
    const c = canvas.current!;
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
    setSigned(false);
  };

  const services = SERVICES.filter((s) => intake.services[s.id]);
  const svcTotal = services.reduce((a, s) => a + s.price * intake.services[s.id], 0) + (intake.pickup ? PICKUP_PRICE : 0);
  const totalKg = intake.places.reduce((a, p) => a + num(p.weight), 0);
  const ready = signed && fio.trim().length > 2 && agree;

  return (
    <div className="app client">
      <header className="top">
        <div className="logo"><span><span className="r">RED</span> <span className="e">EXPRESS</span></span><small>Акт приёма груза</small></div>
        <div className="sp" />
        <div className="st">№ {intake.number} · {intake.createdAt}</div>
      </header>
      <div className="act">
        <div>
          <dl className="kv">
            <dt>Отправитель</dt><dd>{intake.sender}</dd>
            <dt>Получатель</dt><dd>{intake.receiver}</dd>
            <dt>Куда</dt><dd>{intake.city}, {intake.point}{intake.point === 'Маркетплейс' && intake.sc && `, СЦ ${intake.sc}`}</dd>
            <dt>Тип груза</dt><dd>{KIND_SHORT[intake.kind]}</dd>
            <dt>Вид расчёта</dt><dd>{intake.rate}</dd>
          </dl>
          <table>
            <thead><tr><th>Номер мешка</th><th>Товар</th><th>Кол-во</th><th>Вес, кг</th></tr></thead>
            <tbody>
              {intake.places.map((p) => <tr key={p.n}><td className="n">{intake.clientCode}/{p.n}</td><td>{p.goods}</td><td>{p.qty}</td><td>{p.weight}</td></tr>)}
              <tr><td colSpan={2}><b>Итого {intake.places.length} мест</b></td><td><b>{intake.places.reduce((a, p) => a + num(p.qty), 0)}</b></td><td><b>{fmtKg(totalKg)}</b></td></tr>
            </tbody>
          </table>
        </div>
        <div className="panel" style={{ alignSelf: 'start' }}>
          <h3>Стоимость</h3>
          {services.map((s) => <div className="sum" key={s.id}><span>{s.name} × {intake.services[s.id]}</span><b>{fmtRub(s.price * intake.services[s.id])}</b></div>)}
          {intake.pickup && <div className="sum"><span>Забор груза</span><b>{fmtRub(PICKUP_PRICE)}</b></div>}
          <div className="sum"><span>Доп. услуги итого</span><b>{fmtRub(svcTotal)}</b></div>
          <div className="f" style={{ margin: '12px 0' }}>
            <label htmlFor="fio">ФИО, кто сдал груз</label>
            <input id="fio" className="inp" value={fio} onChange={(e) => setFio(e.target.value)} placeholder="Фамилия Имя Отчество" />
          </div>
          <div className="pad">
            <canvas ref={canvas} aria-label="Поле для подписи" onPointerDown={down} onPointerMove={move} onPointerUp={() => (drawing.current = false)} onPointerCancel={() => (drawing.current = false)} />
            <div className="line" /><small>Подпись стилусом</small>
          </div>
          <button className="btn s" style={{ marginTop: 8 }} onClick={clear}>Стереть подпись</button>
          <label className="chk" onClick={() => setAgree(!agree)}>
            <span className={`box ${agree ? 'on' : ''}`} role="checkbox" aria-checked={agree}>{agree && <CheckIcon />}</span>
            <span>С количеством мест, весом и стоимостью согласен</span>
          </label>
        </div>
      </div>
      <div className="foot">
        <button className="btn" onClick={() => go('check')}><Back />Вернуть спецификатору</button>
        <div className="sp" />
        <button className="btn p big" disabled={!ready} onClick={async () => {
          try {
            const res = await submit(intake, ACCOUNT);
            if (res.status === 'error') return toast(`1С не приняла: ${res.Ошибка}`);
            toast(res.status === 'review' ? `Подписано. Спецификация ${res.Номер} ушла на проверку заведующему` : res.status === 'sent' ? `Подписано. 1С приняла спецификацию ${res.Номер}` : `Подписано. Спецификация ${res.Номер} уйдёт в 1С, когда появится связь`);
            go('start');
          } catch { toast('Нет связи с 1С. Спецификация сохранена и уйдёт, когда связь появится'); }
        }}><CheckIcon />Подписать</button>
      </div>
    </div>
  );
}
