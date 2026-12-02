// Правила сверки товара: Честный знак, бирка с DataMatrix, вшитый ярлык.
// Красное — критично, рекомендуем не принимать. Жёлтое — незначительное нарушение, принять можно.

export type Source = 'cz' | 'tag' | 'label' | 'collar';
export const SOURCES: { id: Source; title: string }[] = [
  { id: 'cz', title: 'Честный знак' },
  { id: 'tag', title: 'Бирка' },
  { id: 'label', title: 'Вшитый ярлык' },
  { id: 'collar', title: 'Ярлык на воротнике' },
];
export type Level = 'ok' | 'minor' | 'critical';
export type Item = Partial<Record<FieldId, string>>;
export type FieldId =
  | 'brand' | 'name' | 'gender' | 'size' | 'color' | 'composition'
  | 'manufacturer' | 'importer' | 'country' | 'article' | 'eac';

export const FIELDS: { id: FieldId; title: string }[] = [
  { id: 'brand', title: 'Бренд' },
  { id: 'name', title: 'Наименование' },
  { id: 'gender', title: 'Пол' },
  { id: 'size', title: 'Размер' },
  { id: 'color', title: 'Цвет' },
  { id: 'composition', title: 'Состав' },
  { id: 'manufacturer', title: 'Производитель' },
  { id: 'importer', title: 'Импортёр' },
  { id: 'country', title: 'Страна производства' },
  { id: 'article', title: 'Артикул' },
  { id: 'eac', title: 'Знак ЕАС' },
];

export const VERDICT: Record<Level, { cls: string; text: string }> = {
  ok: { cls: 'ok', text: 'Соответствует' },
  minor: { cls: 'dr', text: 'Принят с незначительными нарушениями' },
  critical: { cls: 'bad', text: 'Критично, рекомендуем не принимать' },
};

export type Row = { id: FieldId; title: string; values: Item[FieldId][]; level: Level; note: string };

const empty = (v?: string) => !v || !v.trim() || v.trim() === '—';

const SYNONYMS: [RegExp, string][] = [
  [/(?<![а-яa-z])пэ(?![а-яa-z])/g, 'полиэстер'],
  [/ё/g, 'е'],
];
export function norm(v?: string): string {
  let s = (v ?? '').toLowerCase().replace(/[«»"'.,]/g, ' ');
  for (const [re, to] of SYNONYMS) s = s.replace(re, to);
  return s.replace(/\s+/g, ' ').trim();
}
// Сокращения считаем совпадением: «Куртка жен.» = «Куртка женская».
const same = (a?: string, b?: string) => {
  const x = norm(a).split(' '), y = norm(b).split(' ');
  return x.length === y.length && x.every((w, i) => w === y[i] || (Math.min(w.length, y[i].length) >= 3 && (w.startsWith(y[i]) || y[i].startsWith(w))));
};

// Страна: «сделано в» и «произведено в» считаются, «разработано в» — нет.
export function countryOf(v?: string): string | null {
  if (empty(v)) return null;
  const s = norm(v);
  if (/разработан/.test(s) && !/(сделано|произведено|изготовлено) в/.test(s)) return null;
  if (/кыргыз|киргиз|kyrgyz/.test(s)) return 'KG';
  if (/кита|china|кнр/.test(s)) return 'CN';
  if (/турц|turkey|türk/.test(s)) return 'TR';
  if (/узбек/.test(s)) return 'UZ';
  if (/росси/.test(s)) return 'RU';
  return s;
}
const madeIn = (v?: string) => /(сделано|произведено|изготовлено) в/.test(norm(v));

// Производитель и импортёр: ФИО сравниваем по фамилии и инициалам.
const person = (v?: string) => norm(v).replace(/^(ип|ооо|оао|зао|осоо)\s+/, '').split(' ').map((w, i) => (i ? w[0] : w)).join(' ');

export function check(src: Partial<Record<Source, Item>>): { rows: Row[]; level: Level } {
  const rows = FIELDS.map(({ id, title }) => {
    const [cz, tag, label, collar] = SOURCES.map((x) => src[x.id]?.[id]);
    const r: Row = { id, title, values: [cz, tag, label, collar], level: 'ok', note: '' };
    const set = (level: Level, note: string) => {
      if (level === 'critical' || r.level === 'ok') Object.assign(r, { level, note });
    };

    switch (id) {
      case 'brand':
        if (!empty(cz)) {
          if (!empty(tag) && !same(cz, tag)) set('critical', 'Бренд на бирке не как в Честном знаке');
          if (!empty(label) && !same(cz, label)) set('critical', 'Бренд на вшитом ярлыке не как в Честном знаке');
          if (!empty(collar) && !same(cz, collar)) set('critical', 'Бренд на воротнике не как в Честном знаке');
        } else {
          const b = [tag, label, collar].filter((v) => !empty(v));
          if (b.some((v) => !same(v, b[0]))) set('critical', 'В Честном знаке бренда нет, а на бирке и ярлыках разные');
        }
        break;
      case 'country': {
        const c = countryOf(cz), t = countryOf(tag), l = countryOf(label);
        if (c !== 'KG') set('critical', c ? 'В Честном знаке не Кыргызстан' : 'В Честном знаке нет страны');
        if (t !== 'KG' || !madeIn(tag)) set('critical', t && t !== 'KG' ? 'На бирке не Кыргызстан' : 'На бирке нет «Сделано в Кыргызстане»');
        if (l && l !== 'KG') set('critical', 'На вшитом ярлыке другая страна');
        break;
      }
      case 'importer':
        if (!empty(cz) || !empty(tag)) {
          if (empty(cz) || empty(tag)) set('critical', 'Импортёр есть только в одном месте: в Честном знаке или на бирке');
          else if (person(cz) !== person(tag) && !same(cz, tag)) set('critical', 'Импортёр на бирке не как в Честном знаке');
        }
        break;
      default: {
        if (id === 'size' || id === 'composition' || id === 'eac') {
          if (empty(label)) set('critical', 'На вшитом ярлыке обязателен: размер, состав и знак ЕАС');
        }
        if (id === 'eac') break; // знак ЕАС: важно только, что он есть
        const filled = [cz, tag, label, collar].filter((v) => !empty(v));
        const eq = id === 'manufacturer' ? (a?: string, b?: string) => person(a) === person(b) || same(a, b) : same;
        if (filled.some((v) => !eq(v, filled[0]))) set('minor', 'Расходится');
      }
    }
    return r;
  });
  const level: Level = rows.some((r) => r.level === 'critical') ? 'critical' : rows.some((r) => r.level === 'minor') ? 'minor' : 'ok';
  return { rows, level };
}

// Модель — товар с одним артикулом. Размеры одной модели сверяются один раз.
// Комплект: каждое изделие — отдельная модель со своими фото и сверкой, kit — номер комплекта.
export type Model = { name: string; article: string; bags: number[]; sources: Partial<Record<Source, Item>>; kit?: number };
export const modelKey = (article: string) => norm(article).replace(/\s/g, '');

const RANK: Record<Level, number> = { ok: 0, minor: 1, critical: 2 };
// Итог спецификации — по худшей модели.
export function checkModels(models: Model[]) {
  const results = models.map((m) => ({ model: m, ...check(m.sources) }));
  const level = results.reduce<Level>((a, r) => (RANK[r.level] > RANK[a] ? r.level : a), 'ok');
  return { results, level };
}
