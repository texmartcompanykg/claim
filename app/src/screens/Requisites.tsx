import type { ScreenProps } from '../App';
import { RATES_BY_KIND } from '../data';
import { Next, Search } from '../icons';
import Saved from './Saved';
import PartyMatch from './PartyMatch';

export default function Requisites({ intake, update, go, toast }: ScreenProps) {
  // С фото: отправитель — изготовитель (поставщик), получатель — импортёр. У кода РВБ импортёр из ЧЗ
  // нужен только для сверки: получатель = отправитель (решение владельца 02.12.2026).
  // Серый груз без фото: подсказок с фото нет.
  const src = intake.kind === 'grey' ? undefined : intake.models[0]?.sources;
  const photoSender = src?.cz?.manufacturer || src?.tag?.manufacturer;
  const isRvb = intake.clientCode.trim().toUpperCase().startsWith('РВБ');
  const photoReceiver = isRvb ? undefined : src?.cz?.importer || src?.tag?.importer;
  const isMarketplace = intake.point === 'Маркетплейс';
  const missing = [intake.sender, intake.receiver, intake.city, intake.point, intake.rate, ...(isMarketplace ? [intake.sc, intake.wbSupply] : [])].some((v) => !v.trim());

  return (
    <>
      <div className="content">
        <div className="grid">
          <Field label="Отправитель" id="snd" value={intake.sender} onChange={(v) => update({ sender: v })} search />
          <Field label="Получатель" id="rcv" value={intake.receiver} onChange={(v) => update({ receiver: v })} search />
          <PartyMatch role="Отправитель" fromPhoto={photoSender} value={intake.sender} onPick={(c) => update(isRvb ? { sender: `${c.code} ${c.name}`, receiver: `${c.code} ${c.name}` } : { sender: `${c.code} ${c.name}` })} />
          <PartyMatch role="Получатель" fromPhoto={photoReceiver} value={intake.receiver} onPick={(c) => update({ receiver: `${c.code} ${c.name}` })} />
          <Field label="Город назначения" id="city" value={intake.city} onChange={(v) => update({ city: v })} />
          <Field label="Пункт назначения" id="point" value={intake.point} onChange={(v) => update({ point: v })} hint={`склад ${intake.warehouse}`} />
          {isMarketplace && <>
            <Field label="СЦ Wildberries" id="sc" value={intake.sc} onChange={(v) => update({ sc: v })} search hint="из справочника 1С" />
            <Field label="Номер поставки WB" id="wb" value={intake.wbSupply} onChange={(v) => update({ wbSupply: v.replace(/\D/g, '') })} numeric />
          </>}
          <div className="f full"><label>Вид расчёта</label>
            <div className="rates" role="group" aria-label="Вид расчёта">
              {RATES_BY_KIND[intake.kind].map((r) => (
                <button key={r} className={`rate${intake.rate === r ? ' on' : ''}`} aria-pressed={intake.rate === r} onClick={() => update({ rate: r })}>{r}</button>
              ))}
            </div>
          </div>
          <div className="f"><label>Кто оплачивает</label>
            <div className="seg" role="group" aria-label="Кто оплачивает">
              <button className={intake.payer === 'sender' ? 'on' : ''} aria-pressed={intake.payer === 'sender'} onClick={() => update({ payer: 'sender' })}>Отправитель</button>
              <button className={intake.payer === 'receiver' ? 'on' : ''} aria-pressed={intake.payer === 'receiver'} onClick={() => update({ payer: 'receiver' })}>Получатель</button>
            </div>
          </div>
          <div className="f"><label htmlFor="cm">Комментарий <span style={{ fontWeight: 400, color: '#5b6470' }}>(необязательно)</span></label>
            <input id="cm" className="inp" value={intake.comment} onChange={(e) => update({ comment: e.target.value })} />
          </div>
        </div>
      </div>
      <div className="foot">
        <Saved />
        <div className="sp" />
        <button className="btn p big" onClick={() => (missing ? toast('Заполните все поля, кроме комментария') : go('places'))}>Далее: места <Next /></button>
      </div>
    </>
  );
}

function Field({ label, id, value, onChange, search, hint, numeric }: {
  label: string; id: string; value: string; onChange: (v: string) => void; search?: boolean; hint?: string; numeric?: boolean;
}) {
  return (
    <div className="f">
      <label htmlFor={id}>{label}</label>
      <div className="inp">
        {search && <Search />}
        <input id={id} value={value} onChange={(e) => onChange(e.target.value)} inputMode={numeric ? 'numeric' : undefined} />
        {hint && <span className="hint" style={{ whiteSpace: 'nowrap' }}>{hint}</span>}
      </div>
    </div>
  );
}
