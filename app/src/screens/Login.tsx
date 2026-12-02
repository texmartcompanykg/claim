import { useState } from 'react';

// Вход: логин и пароль как в 1С. Пока заглушка: пускает с любым непустым логином и паролем.
export default function Login({ onLogin }: { onLogin: (login: string) => void }) {
  const [login, setLogin] = useState('');
  const [pass, setPass] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!login.trim() || !pass) return setErr('Введите логин и пароль');
    onLogin(login.trim());
  };
  return (
    <div className="loginwrap">
      <form className="logincard" onSubmit={submit}>
        <div className="logo" style={{ justifyContent: 'center' }}><span><span className="r">RED</span> <span className="e">EXPRESS</span></span><small>Спецификатор</small></div>
        <h1>Вход</h1>
        <p className="meta" style={{ textAlign: 'center', margin: '0 0 18px' }}>Логин и пароль — как в 1С</p>
        <div className="f"><label htmlFor="lg">Логин</label><input id="lg" className={`inp${err && !login ? ' bad' : ''}`} value={login} onChange={(e) => { setLogin(e.target.value); setErr(''); }} autoComplete="username" autoCapitalize="none" /></div>
        <div className="f" style={{ marginTop: 12 }}><label htmlFor="pw">Пароль</label>
          <div className={`inp${err && !pass ? ' bad' : ''}`}><input id="pw" type={show ? 'text' : 'password'} value={pass} onChange={(e) => { setPass(e.target.value); setErr(''); }} autoComplete="current-password" />
            <button type="button" className="hint" style={{ border: 0, background: 'none', cursor: 'pointer' }} onClick={() => setShow(!show)}>{show ? 'Скрыть' : 'Показать'}</button></div>
        </div>
        {err && <p className="loginerr" role="alert">{err}</p>}
        <button className="btn p big" style={{ width: '100%', justifyContent: 'center', marginTop: 18 }}>Войти</button>
        <p className="meta" style={{ textAlign: 'center', margin: '12px 0 0' }}>Тестовый режим: подойдут любой логин и пароль</p>
      </form>
    </div>
  );
}
