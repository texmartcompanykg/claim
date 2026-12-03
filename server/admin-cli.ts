// Добавить проверяющего: npx tsx admin-cli.ts "Жанара Келдибекова"  — пароль спросит со скрытым вводом.
import { addAdmin } from './auth.ts';
import { createInterface } from 'node:readline';

const name = process.argv[2];
if (!name) { console.log('Укажите имя: npx tsx admin-cli.ts "Имя Фамилия"'); process.exit(1); }
const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
const prompt = `Пароль для ${name} (не меньше 8 символов, при вводе не виден): `;
// Показываем только вопрос, набираемые символы скрыты.
(rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s) => { if (s.includes(prompt)) process.stdout.write(prompt); };
rl.question(prompt, (pw) => { rl.close(); process.stdout.write('\n'); if (pw.length < 8) { console.log('Пароль короче 8 символов'); process.exit(1); } addAdmin(name, pw); console.log('Готово'); });
