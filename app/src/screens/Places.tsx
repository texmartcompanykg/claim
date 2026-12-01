import { useState } from 'react';
import type { ScreenProps } from '../App';
import { type Place, fmtKg, num } from '../data';
import { Back, Bars, Copy, Next, Plus, Radio, Trash } from '../icons';
import Saved from './Saved';

export default function Places({ intake, update, go, toast }: ScreenProps) {
  const [manualTag, setManualTag] = useState('');
  const places = intake.places;
  const waiting = places.find((p) => !p.tag);
  const setPlaces = (next: Place[]) => update({ places: next.map((p, i) => ({ ...p, n: i + 1 })) });
  const edit = (n: number, patch: Partial<Place>) => setPlaces(places.map((p) => (p.n === n ? { ...p, ...patch } : p)));
  const addPlace = (from?: Place) => setPlaces([...places, { n: 0, goods: from?.goods ?? '', qty: from?.qty ?? '', weight: from?.weight ?? '' }]);
  const last = places[places.length - 1];
  const done = places.filter((p) => p.tag);
  const totalQty = done.reduce((a, p) => a + num(p.qty), 0);
  const totalKg = done.reduce((a, p) => a + num(p.weight), 0);

  const setTag = (kind: 'rfid' | 'barcode', code: string) => {
    if (!waiting) return;
    if (kind === 'rfid' && places.some((p) => p.tag?.code === code)) return toast('Эта метка уже привязана к другому месту');
    edit(waiting.n, { tag: { kind, code } });
    setManualTag('');
  };

  const incomplete = places.some((p) => !p.goods.trim() || num(p.qty) <= 0 || num(p.weight) <= 0 || !p.tag);

  return (
    <>
      <div className="content">
        <div className="places">
          <div style={{ minWidth: 0 }}>
            <div className="tw"><table>
              <thead><tr><th>Номер мешка</th><th style={{ minWidth: 170 }}>Товар</th><th>Кол-во</th><th>Вес, кг</th><th>Метка или штрихкод</th><th><span className="sr">Действия</span></th></tr></thead>
              <tbody>
                {places.map((p) => (
                  <tr key={p.n}>
                    <td className="n">{intake.clientCode}/{p.n}</td>
                    <td><input className="cellin" aria-label={`Товар, место ${p.n}`} placeholder="Товар" value={p.goods} onChange={(e) => edit(p.n, { goods: e.target.value })} /></td>
                    <td><input className="cellin" style={{ width: 64 }} aria-label={`Количество, место ${p.n}`} placeholder="шт" inputMode="numeric" value={p.qty} onChange={(e) => edit(p.n, { qty: e.target.value.replace(/\D/g, '') })} /></td>
                    <td><input className="cellin" style={{ width: 72 }} aria-label={`Вес, место ${p.n}`} placeholder="кг" inputMode="decimal" value={p.weight} onChange={(e) => edit(p.n, { weight: e.target.value.replace(/[^\d,.]/g, '') })} /></td>
                    <td>{p.tag
                      ? <>{p.tag.kind === 'rfid' ? <span className="uhf"><Radio />Метка</span> : <span className="gen"><Bars />Штрихкод</span>}<div className="code">{p.tag.code}</div></>
                      : <span className="code" style={{ color: '#005baf', fontWeight: 600 }}>Ждём метку</span>}</td>
                    <td style={{ whiteSpace: 'nowrap', width: 112 }}>
                      <button className="ico" aria-label={`Скопировать место ${p.n}`} onClick={() => addPlace(p)}><Copy /></button>{' '}
                      <button className="ico" aria-label={`Удалить место ${p.n}`} onClick={() => setPlaces(places.filter((x) => x.n !== p.n))}><Trash /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 14 }}>
              <button className="btn" onClick={() => addPlace()}><Plus />Добавить место</button>
              {last && <button className="btn" onClick={() => addPlace(last)}><Copy />Скопировать место {last.n}</button>}
              <div className="sp" />
              <div style={{ alignSelf: 'center', fontSize: 15, color: '#3d4450', whiteSpace: 'nowrap' }}>Итого<br /><b>{done.length} мест, {totalQty} шт, {fmtKg(totalKg)} кг</b></div>
            </div>
          </div>
          {waiting ? (
            <div className="panel tagp" style={{ borderTop: '4px solid #005baf', alignSelf: 'start' }}>
              <h3>Метка места {waiting.n}</h3>
              <div className="st" style={{ marginBottom: 12, color: '#005baf' }}><Radio />Ждём RFID-ридер: поднесите его к мешку</div>
              <label htmlFor="tagm" style={{ display: 'block', fontSize: 14, fontWeight: 600, color: '#3d4450', marginBottom: 6 }}>Ридер не прочитал? Введите номер с метки</label>
              <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                <input id="tagm" className="inp" placeholder="Номер метки" style={{ flex: 1 }} value={manualTag} onChange={(e) => setManualTag(e.target.value.toUpperCase())} />
                <button className="btn s p" style={{ height: 52 }} disabled={!manualTag.trim()} onClick={() => setTag('rfid', manualTag.trim())}>ОК</button>
              </div>
              <button className="btn" style={{ width: '100%', justifyContent: 'center' }} onClick={() => setTag('barcode', `${intake.number}.${waiting.n}`)}><Bars />Создать штрихкод</button>
              <p style={{ margin: '8px 0 0', fontSize: 13, color: '#5b6470' }}>Если метки нет. Штрихкод будет {intake.number}.{waiting.n}, его печатают на наклейке.</p>
            </div>
          ) : (
            <div className="panel tagp" style={{ alignSelf: 'start' }}>
              <h3>Все места с метками</h3>
              <p style={{ margin: 0, color: '#3d4450', fontSize: 15 }}>Новое место добавьте кнопкой «Добавить место» или «Скопировать».</p>
            </div>
          )}
        </div>
      </div>
      <div className="foot">
        <button className="btn" onClick={() => go('requisites')}><Back />Реквизиты</button>
        <Saved />
        <div className="sp" />
        <button className="btn p big" onClick={() => (incomplete ? toast('У каждого места нужны товар, количество, вес и метка') : go('check'))}>Далее: услуги и проверка <Next /></button>
      </div>
    </>
  );
}
