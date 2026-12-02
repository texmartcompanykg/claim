import { useState } from 'react';
import { CLIENTS, type Client } from '../data';
import { norm } from '../rules';

// Отправителя и получателя приложение берёт с фото (бирка, ЧЗ) и ищет в клиентах 1С
// (решение владельца 02.12.2026): не найден — так и пишет; один — «Это он?»; несколько — выбор в окне.
const key = (s: string) => norm(s).replace(/[«»"']/g, '').replace(/(^| )(ип|ооо|оао|зао|осоо)(?= |$)/g, ' ').replace(/\s+/g, ' ').trim();
export function findClients(fromPhoto: string): Client[] {
  const k = key(fromPhoto);
  if (!k) return [];
  const words = k.split(' ').filter((w) => w.length > 1);
  return CLIENTS.filter((c) => {
    const ck = key(c.name);
    return words.length > 0 && words.every((w) => ck.includes(w.replace(/\.$/, '')));
  });
}

export default function PartyMatch({ role, fromPhoto, value, onPick }: {
  role: string; fromPhoto?: string; value: string; onPick: (c: Client) => void;
}) {
  const [dismissed, setDismissed] = useState(false);
  const [open, setOpen] = useState(false);
  if (!fromPhoto || dismissed) return null;
  const found = findClients(fromPhoto);
  const picked = found.find((c) => value === `${c.code} ${c.name}`);
  if (picked) return <div className="match ok">{role} с фото «{fromPhoto}» = {picked.code} {picked.name} из 1С</div>;
  if (!found.length) return <div className="match bad">{role} с фото «{fromPhoto}» не найден в 1С. Найдите вручную в поле выше</div>;
  if (found.length === 1) return (
    <div className="match q">
      <span>С фото: «{fromPhoto}». В 1С: <b>{found[0].code} {found[0].name}</b>. Это он?</span>
      <button className="btn s p" onClick={() => onPick(found[0])}>Да</button>
      <button className="btn s" onClick={() => setDismissed(true)}>Нет</button>
    </div>
  );
  return (
    <div className="match q">
      <span>С фото: «{fromPhoto}». В 1С похожих: {found.length}</span>
      <button className="btn s p" onClick={() => setOpen(true)}>Выбрать</button>
      {open && (
        <div className="modal" role="dialog" aria-modal="true" aria-label={`Выберите: ${role.toLowerCase()}`} onClick={() => setOpen(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h3>Кто {role.toLowerCase()}? С фото: «{fromPhoto}»</h3>
            {found.map((c) => (
              <button key={c.code} className="pick" onClick={() => { onPick(c); setOpen(false); }}><b>{c.code}</b>{c.name}</button>
            ))}
            <button className="btn" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }} onClick={() => { setOpen(false); setDismissed(true); }}>Никто из них, найду вручную</button>
          </div>
        </div>
      )}
    </div>
  );
}
