// PLANO: grátis ou Pro. A chave do Pro é conferida aqui mesmo, sem internet e sem servidor.
// Cada chave traz [id, nome, data] e uma assinatura Ed25519. Só a chave privada do autor assina; a pública, abaixo, só confere. Por isso ela pode ficar à vista.
// Os limites de cada plano estão em planos.json (0 = sem limite). A chave ativada fica em ~/.reelumen/licenca.txt, fora do projeto.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createPublicKey, verify } from 'node:crypto'; import { fileURLToPath } from 'node:url';
export const PUBLICA = 'MCowBQYDK2VwAyEATN7EC0ebM/qvFKK/mfoi+8auUSZ2cOrAuraIqtXaI/I=';
const CANCELADAS = new Set([]); // ids de chaves que vazaram ou foram devolvidas; vale para quem atualizar
const aqui = path.dirname(fileURLToPath(import.meta.url)), PLANOS = JSON.parse(fs.readFileSync(path.join(aqui, 'planos.json'), 'utf8')), ARQ = path.join(os.homedir(), '.reelumen', 'licenca.txt');
/** devolve { id, nome, data } ou explica por que a chave não vale */
export function confere(texto) {
  const m = /^REELUMEN-([\w-]{8,400})\.([\w-]{86})$/.exec(String(texto ?? '').replace(/\s+/g, '')); if (!m) throw new Error('Essa chave está incompleta. Copie tudo, de REELUMEN- até o final.');
  const corpo = Buffer.from(m[1], 'base64url'); if (!verify(null, Buffer.concat([Buffer.from('reelumen-pro:'), corpo]), createPublicKey({ key: Buffer.from(PUBLICA, 'base64'), type: 'spki', format: 'der' }), Buffer.from(m[2], 'base64url'))) throw new Error('Essa chave não é válida. Confira se copiou tudo.');
  const [id, nome, data] = JSON.parse(corpo.toString('utf8')); if (CANCELADAS.has(id)) throw new Error('Essa chave foi cancelada.'); return { id, nome, data };
}
/** o plano em uso, com os limites. REELUMEN_PLANO=gratis mostra o grátis num PC que tem o Pro */
export function plano() {
  const gratis = { pro: false, ...PLANOS.gratis }; if (process.env.REELUMEN_PLANO === 'gratis' || !fs.existsSync(ARQ)) return gratis;
  try { return { pro: true, ...PLANOS.pro, dono: confere(fs.readFileSync(ARQ, 'utf8')) }; } catch (e) { return { ...gratis, aviso: e.message }; }
}
export function ativa(texto) { confere(texto); fs.mkdirSync(path.dirname(ARQ), { recursive: true }); fs.writeFileSync(ARQ, String(texto).replace(/\s+/g, '') + '\n', { mode: 0o600 }); return plano(); }
export function desativa() { fs.rmSync(ARQ, { force: true }); return plano(); }
/** link de apoio: o campo "funding" do package.json; vazio = não aparece em lugar nenhum */
export const apoie = () => { try { const f = JSON.parse(fs.readFileSync(path.join(aqui, '..', '..', 'package.json'), 'utf8')).funding, u = typeof f === 'string' ? f : f?.url; return /^https:\/\//.test(u ?? '') ? u : null; } catch { return null; } };
/** amostras por quadro (suavização) que o plano deixa usar */
export const cabe = (p, n) => (p.amostras && !(+n <= p.amostras) ? p.amostras : n);
export const limites = (p) => [p.resolucao >= 2160 ? 'até 4K' : `até ${p.resolucao}p`, p.amostras ? `suavização de até ${p.amostras}x` : 'suavização de até 16x', p.marca ? "com marca d'água pequena" : "sem marca d'água", p.segundos ? `vídeos de até ${p.segundos} s` : 'sem limite de duração'].join(', ');
/** o nome do app com o plano: Free em verde, Pro em vermelho (a cor só sai num terminal) */
export const nomeApp = (p) => `Reelumen ${process.stdout.isTTY ? `\x1b[1;${p.pro ? 91 : 92}m${p.nome}\x1b[0m` : p.nome}`;
export const resumo = (p) => `${nomeApp(p)}${p.dono ? `, de ${p.dono.nome}` : ''}: ${limites(p)}`;
