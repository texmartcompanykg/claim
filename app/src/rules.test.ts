import { check, checkModels, countryOf } from './rules';
const base = {
  cz: { brand: 'Frai', country: 'Кыргызстан', importer: 'ООО «Фрай»', size: '46', composition: 'Полиэстер 100%', color: 'Бежевый' },
  tag: { brand: 'FRAI', country: 'Сделано в Кыргызстане', importer: 'ООО Фрай', size: '46', composition: 'ПЭ 100%', color: 'Бежевый' },
  label: { brand: 'FRAI', size: '46', composition: 'Полиэстер 100%', eac: 'ЕАС' },
  collar: { brand: 'Frai' },
};
const lvl = (patch: (b: typeof base) => void) => { const b = structuredClone(base); patch(b); return check(b).level; };
const cases: [string, string, string][] = [
  ['всё совпадает', lvl(() => {}), 'ok'],
  ['сокращения и ЕАС', lvl((b) => { Object.assign(b.cz, { name: 'Куртка женская', gender: 'Женский', eac: 'Есть' }); Object.assign(b.tag, { name: 'Куртка жен.', gender: 'Жен.', eac: 'ЕАС' }); }), 'ok'],
  ['цвет расходится', lvl((b) => { b.tag.color = 'Серый'; }), 'minor'],
  ['бренд на ярлыке другой', lvl((b) => { b.label.brand = 'Zara'; }), 'critical'],
  ['в ЧЗ нет бренда, бирка = ярлык', lvl((b) => { b.cz.brand = ''; b.tag.brand = 'Nova'; b.label.brand = 'Nova'; b.collar.brand = 'NOVA'; }), 'ok'],
  ['в ЧЗ нет бренда, бирка ≠ ярлык', lvl((b) => { b.cz.brand = ''; b.tag.brand = 'Nova'; b.label.brand = 'Zara'; }), 'critical'],
  ['бренд на воротнике другой', lvl((b) => { b.collar.brand = 'Zara'; }), 'critical'],
  ['на ярлыке нет бренда', lvl((b) => { b.label.brand = ''; }), 'ok'],
  ['в ЧЗ Китай', lvl((b) => { b.cz.country = 'Китай'; }), 'critical'],
  ['на бирке нет страны', lvl((b) => { b.tag.country = ''; }), 'critical'],
  ['на бирке «разработано в»', lvl((b) => { b.tag.country = 'Разработано в Кыргызстане'; }), 'critical'],
  ['на ярлыке Турция', lvl((b) => { (b.label as Record<string, string>).country = 'Made in Turkey, Турция'; }), 'critical'],
  ['на ярлыке нет страны', lvl(() => {}), 'ok'],
  ['импортёр другой', lvl((b) => { b.tag.importer = 'ООО Альфа'; }), 'critical'],
  ['на ярлыке нет ЕАС', lvl((b) => { b.label.eac = ''; }), 'critical'],
];
const bad = structuredClone(base); bad.cz.country = 'Китай';
cases.push(['худшая модель решает', checkModels([{ name: 'a', article: '1', bags: [1], sources: base }, { name: 'b', article: '2', bags: [2], sources: bad }]).level, 'critical']);
cases.push(['все модели в норме', checkModels([{ name: 'a', article: '1', bags: [1], sources: base }]).level, 'ok']);
let fail = 0;
for (const [name, got, want] of cases) if (got !== want) { fail++; console.log('FAIL', name, got, '≠', want); }
if (countryOf('Киргизия') !== 'KG') { fail++; console.log('FAIL Киргизия'); }
console.log(fail ? `${fail} ошибок` : `все ${cases.length + 1} проверок прошли`);
process.exit(fail ? 1 : 0);
