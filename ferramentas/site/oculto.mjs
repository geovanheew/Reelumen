// Roda um programa sem abrir janela nenhuma, nem dele nem dos programas que ele chamar: node ferramentas/site/oculto.mjs <programa> [argumentos]
// Quem chama este arquivo com "detached" fica sem console, e no Windows cada filho de um processo sem console abre uma janela preta própria.
// Aqui o programa recebe um console invisível, que os filhos herdam.
import { spawn } from 'node:child_process';
const [prog, ...a] = process.argv.slice(2), p = spawn(prog, a, { stdio: 'inherit', windowsHide: true });
p.on('error', (e) => { console.error(e.message); process.exit(1); }).on('exit', (c) => process.exit(c ?? 1));
