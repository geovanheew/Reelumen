// Mede na placa deste PC quanto cada configuração muda o tempo de desenho em 1080x1920 e escreve estudio/tempos.json. Leva uns 4 minutos.
//   node ferramentas/video/mede.mjs        Não desenhe vídeo nem deixe filme tocando no estúdio ao mesmo tempo: a placa é uma só.
// Usa cópias temporárias (projetos/mede-*), que apaga no fim.
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), F = path.join(raiz, 'estudio', 'tempos.json');
const CENAS = [['interior', 1], ['mapa', 1]].filter(([c]) => c !== 'mapa' || fs.existsSync(path.join(raiz, 'mapas', 'verde_cor.jpg')) || console.log('Sem mapas: medindo só o interior. Para medir os dois: node reelumen.mjs mapas verde')); // cena de ferramentas/video/cenas-de-teste, instante
const TESTES = [['base', {}], ...[16, 4, 2, 1].map((a) => ['amostras:' + a, { amostras: a }]), ['sombraCeu:false', { sombraCeu: false }], ['plantas:50', { plantas: 50 }], ['plantas:0', { plantas: 0 }]];
const CARGAS = [[{}, TESTES, 'piso:normal'], [{ resolucao: 75 }, [['resolucao:75', {}]]], [{ resolucao: 50 }, [['resolucao:50', {}]]], [{ compressao: 'rapida' }, [], 'piso:rapida']];
const T = { cenas: {} }; let ruim = 0;
for (const [cena, de] of CENAS) {
  const nome = 'mede-' + cena, d = path.join(raiz, 'projetos', nome), o = path.join(raiz, 'ferramentas/video/cenas-de-teste', cena + '.js'); if (fs.existsSync(d)) { console.error(`projetos/${nome} já existe; apague antes`); process.exit(2); } fs.mkdirSync(d);
  try {
    fs.copyFileSync(o, path.join(d, 'filme.js'));
    for (const [carga, testes, piso] of CARGAS) {
      const r = spawnSync('node', ['ferramentas/video/render.mjs', nome, '--escala', '2', '--n', '8', '--de', String(de), '--mede', JSON.stringify(testes), ...(piso ? ['--piso', piso] : []), '--cfg', JSON.stringify({ resolucao: 100, compressao: 'normal', sombras: 'normal', sombraCeu: true, plantas: 100, borrao: true, foco: true, brilho: true, vinheta: true, granulado: true, legenda: true, rotulos: true, ...carga })], { cwd: raiz, encoding: 'utf8', windowsHide: true }), m = r.stdout.match(/MEDIDA (.+)/);
      if (!m) { console.error(`${cena} ${JSON.stringify(carga)}: não mediu\n${(r.stderr + r.stdout).slice(-600)}`); ruim = 1; continue; }
      for (const [k, l] of Object.entries(JSON.parse(m[1]))) { (T.cenas[cena] ??= {})[k] = +l.sort((a, b) => a - b)[l.length >> 1].toFixed(4); console.log(cena.padEnd(9), k.padEnd(16), l.map((x) => x.toFixed(3)).join(' ')); }
    }
  } finally { fs.rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
}
if (ruim) process.exit(1); T.quando = Date.now(); fs.writeFileSync(F, JSON.stringify(T, null, 1));
