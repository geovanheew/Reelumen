// Tipografia presa às peças: poucas palavras, sempre legíveis.
import { lim, mix, sai } from 'reelumen';
const COR = () => globalThis.REELUMEN_COR ?? '#ffc23d'; // cor de destaque do canal (canal.json)
const F1 = (p, E) => `800 ${p * E}px "Segoe UI",Arial`;
const txt = (g, s, x, y, cor, E, l = 5) => { g.lineJoin = 'round'; g.lineWidth = l * E; g.strokeStyle = 'rgba(4,6,8,.85)'; g.strokeText(s, x, y); g.fillStyle = cor; g.fillText(s, x, y); };
export function rotulo(g, S, t, a, z, titulo, sub, ponto, lado = 1, y = null) {
  if (t < a || t > z) return; const k = Math.min(sai((t - a) / .35), sai((z - t) / .2)), { E, W, H, cam } = S, v = ponto.clone().project(cam), px = (v.x * .5 + .5) * W, py = (-v.y * .5 + .5) * H; if (k <= 0) return;
  g.save(); g.globalAlpha = k; g.font = F1(25, E); const l1 = g.measureText(titulo).width; g.font = F1(15, E); const l = Math.max(l1, sub ? g.measureText(sub).width : 0); let x = px + lado * 62 * E; x = lado > 0 ? Math.max(26 * E, Math.min(x, W - l - 26 * E)) : Math.max(x, l + 26 * E); const yy = y !== null ? y * H : py - 58 * E;
  for (const [c, w] of [['rgba(4,6,8,.7)', 5], [COR(), 2]]) { g.strokeStyle = c; g.lineWidth = w * E; g.beginPath(); g.moveTo(px, py); g.lineTo(mix(px, x, k), mix(py, yy + 8 * E, k)); g.lineTo(x + lado * l * k, yy + 8 * E); g.stroke(); } g.fillStyle = COR(); g.beginPath(); g.arc(px, py, 4.5 * E, 0, 7); g.fill();
  g.textAlign = lado > 0 ? 'left' : 'right'; g.font = F1(25, E); txt(g, titulo, x, yy, '#fff', E); if (sub) { g.font = F1(15, E); txt(g, sub, x, yy + 29 * E, '#e6e9ea', E, 4); } g.restore();
}
export function numero(g, S, t, a, z, s, sub) { if (t < a || t > z) return; const k = Math.min(sai((t - a) / .3), sai((z - t) / .2)), { E, W, H } = S; g.save(); g.globalAlpha = k; g.textAlign = 'center'; g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 14 * E; g.fillStyle = '#fff'; g.font = `900 ${88 * E}px "Segoe UI",Arial`; g.shadowBlur = 0; txt(g, s, W / 2, H * .205, '#fff', E, 9); g.font = F1(19, E); txt(g, sub, W / 2, H * .205 + 32 * E, COR(), E); g.restore(); }
export function mira(g, S, t, a, z, ponto, trava, texto = '') { // quatro cantos que se fecham num ponto
  if (t < a || t > z) return; const { E, W, H, cam } = S, v = ponto.clone().project(cam), x = (v.x * .5 + .5) * W, y = (-v.y * .5 + .5) * H, k = sai((t - a) / (trava - a)), r = mix(250, 158, k) * E, q = r * .62, ok = t >= trava, c = 34 * E; g.save(); g.strokeStyle = ok ? COR() : '#fff'; g.lineWidth = 4 * E;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) { g.beginPath(); g.moveTo(x + sx * r, y + sy * (q - c)); g.lineTo(x + sx * r, y + sy * q); g.lineTo(x + sx * (r - c), y + sy * q); g.stroke(); }
  g.lineWidth = 1.5 * E; g.globalAlpha = .7; g.beginPath(); g.moveTo(0, y); g.lineTo(x - r - 14 * E, y); g.moveTo(x + r + 14 * E, y); g.lineTo(W, y); g.moveTo(x, y - q - 14 * E); g.lineTo(x, y - q - 120 * E); g.moveTo(x, y + q + 14 * E); g.lineTo(x, y + q + 120 * E); g.stroke(); g.globalAlpha = 1;
  if (ok && (t - trava > .3 || Math.floor((t - trava) / .075) % 2 === 0)) { g.textAlign = 'center'; g.font = F1(27, E); txt(g, texto, x, y - q - 26 * E, COR(), E); } g.restore(); }
