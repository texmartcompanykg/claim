// Снимает экраны приложения по всем путям (белый на МП, белый импортёру, серый, админка) для досок макета.
// Запуск: VITE_API_URL=http://stub.invalid npm run build (без тестовых кнопок) && npx vite preview --port 4173, затем node tools/capture-boards.js <папка с ph.png>
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2];
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const w = (ms = 250) => p.waitForTimeout(ms);
  const cap = async (name) => { await w(); const html = await p.evaluate(() => { const c = document.getElementById('root').cloneNode(true); c.querySelectorAll('.toast').forEach(e=>e.remove()); return c.innerHTML; }); const sh = await p.evaluate(() => document.documentElement.scrollHeight); fs.writeFileSync(`${OUT}/${name}.h`, String(sh));
    const toast = await p.evaluate(() => document.querySelector('.toast')?.textContent);
    const step = await p.evaluate(() => document.querySelector('.step.on')?.textContent);
    fs.writeFileSync(`${OUT}/${name}.html`, html); await p.screenshot({ path: `${OUT}/${name}.png` }); console.log('cap', name, '| step:', step, '| toast:', toast); };
  const shoot = async (n) => { for (let i = 0; i < n; i++) { await p.setInputFiles('input[type=file] >> nth=0', `${OUT}/ph.png`); await w(150); } };
  const next = async (t) => { await p.click(`text=${t}`); await w(); const tt = await p.evaluate(() => document.querySelector('.toast')?.textContent); if (tt) console.log('  toast after', t, ':', tt); };
  await p.goto('http://localhost:4173/'); await p.fill('#lg', 'toktogulov.a'); await p.fill('#pw', 'secret'); await cap('Login');
  await p.click('text=Войти'); await cap('Start');
  const path = async (tile, suf, white) => {
    await p.click(`.tile >> text=${tile}`); await w();
    if (white) { if (suf === 'A') await cap('Models'); await shoot(3); await w(300);
      if (suf === 'A') { await p.click('.goodsgrid button >> text=Куртка').catch(e=>console.log('no compare', e.message)); await cap('Compare'); await p.click('text=Готово'); await w(); }
      if (suf === 'A') { await p.getByRole('button',{name:/комплект/}).first().click(); await cap('ModelsKit'); await p.getByRole('button',{name:/другая модель/}).first().click().catch(e=>console.log('nokit back',e.message)); await w(); }
      await p.getByRole('button',{name:'Других моделей нет',exact:true}).click(); await w(); await next('Дальше: реквизиты'); }
    if (suf !== 'A') { const who = suf === 'B' ? 'Б2210 ООО «Фрай»' : 'МП0457 ИП Алиев Руслан'; await p.fill('#snd', who); await p.fill('#rcv', who); await p.fill('#point', 'Склад Москва'); await p.click('h2, .head'); await w(); }
    await cap('Main' + suf); await next('Далее: места'); await cap('Places' + suf); await next('Далее: услуги'); await cap('Svc' + suf); await next('Дальше: акт'); await cap('Sign' + suf);
    await p.click('text=Вернуть спецификатору'); await w(); await p.click('.side .new'); await w(); };
  await path('Белый на маркетплейс', 'A', true);
  await path('Белый импортёру', 'B', true);
  await path('Серый', 'C', false);
  await p.goto('http://localhost:4173/#admin'); await p.reload(); await w(500); await cap('AdminQueue');
  await p.click('table tbody tr >> nth=0'); await cap('AdminCard');
  await p.click('text=К списку'); await w(); await p.getByRole('button', { name: /Не ушли в 1С/ }).click(); await cap('AdminError');
  await p.click('table tbody tr >> nth=0'); await cap('AdminErrorCard');
  console.log('errors', errs); await b.close(); })();
