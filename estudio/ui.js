// Peças da interface: cada função devolve um elemento pronto.
export const $ = (s) => document.querySelector(s);
export function el(tag, props = {}, ...filhos) { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v); e.append(...filhos.flat().filter((x) => x != null)); return e; }
export const bloco = (titulo, ...f) => el('div', { className: 'bloco' }, titulo ? el('h2', {}, titulo) : null, ...f);
export const botao = (txt, onclick, p = {}) => el('button', { type: 'button', onclick, ...p }, txt);
export const dica = (t) => el('p', { className: 'dica' }, t);
const casas = (p) => (String(p).split('.')[1] ?? '').length;
/** barra + número digitável; le() dá o valor atual e poe(v) aplica. e.atualiza() relê. */
export function desliza(rot, min, max, passo, le, poe) {
  const f = (v) => (+v).toFixed(casas(passo)), r = el('input', { type: 'range', min, max, step: passo, 'aria-label': rot }), n = el('input', { type: 'number', step: passo, 'aria-label': rot + ' (valor)' });
  const e = el('div', { className: 'aj' }, el('span', {}, rot), r, n); e.atualiza = () => { const v = le(); r.value = v; if (document.activeElement !== n) n.value = f(v); };
  r.oninput = () => { poe(+r.value); n.value = f(r.value); }; n.oninput = () => { if (n.value !== '' && Number.isFinite(+n.value)) { poe(+n.value); r.value = n.value; } }; r.ondblclick = null; e.atualiza(); return e;
}
export function cor(rot, le, poe) { const c = el('input', { type: 'color', 'aria-label': rot }), e = el('div', { className: 'aj dois' }, el('span', {}, rot), c); e.atualiza = () => { c.value = le(); }; c.oninput = () => poe(c.value); e.atualiza(); return e; }
export function marca(rot, le, poe) { const c = el('input', { type: 'checkbox' }), e = el('label', { className: 'marca' }, c, rot); e.atualiza = () => { c.checked = le(); }; c.onchange = () => poe(c.checked); e.atualiza(); return e; }
export function escolhe(rot, ops, le, poe) { const s = el('select', { 'aria-label': rot }, ops.map(([v, t]) => el('option', { value: v }, t))), e = rot ? el('div', { className: 'aj dois' }, el('span', {}, rot), s) : s; e.atualiza = () => { s.value = le(); }; s.onchange = () => poe(s.value); e.atualiza(); return e; }
export function grupo(ops, le, poe) { const bs = ops.map(([v, t, title]) => botao(t, () => { poe(v); e.atualiza(); }, { title: title ?? '' })), e = el('div', { className: 'grupo' }, bs); e.atualiza = () => bs.forEach((b, i) => b.setAttribute('aria-pressed', String(ops[i][0]) === String(le()))); e.atualiza(); return e; }
/** plano no nome do app: as etiquetas .selo mostram Free (verde) ou Pro (vermelho) pelo que está em <html data-plano> */
export const poePlano = (pro) => { if (pro !== undefined) document.documentElement.dataset.plano = pro ? 'pro' : 'free'; }, nomeApp = () => 'Reelumen' + ({ pro: ' Pro', free: ' Free' }[document.documentElement.dataset.plano] ?? ''), selo = () => el('span', { className: 'selo' });
let some; export function recado(t) { const r = $('#recado'); r.textContent = t; r.classList.add('on'); clearTimeout(some); some = setTimeout(() => r.classList.remove('on'), 2600); }
export async function copia(texto, oque) { try { await navigator.clipboard.writeText(texto); recado(`${oque}: copiado`); } catch { const a = el('textarea', { value: texto }); document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); recado(ok ? `${oque}: copiado` : 'O navegador não deixou copiar'); } }
export function aviso(t, erro = false) { const a = $('#aviso'); a.hidden = !t; a.textContent = t ?? ''; a.classList.toggle('erro', erro); }
/** cúpula do céu vista de cima e alinhada com a câmera: embaixo = luz vindo de trás da câmera; centro = luz a pino */
export function cupula(nome, le, poe, azCam, corDe) {
  const c = el('canvas', { width: 256, height: 256, tabIndex: 0, role: 'img', 'aria-label': `Direção: ${nome}. Setas movem.` }), g = c.getContext('2d'), e = el('figure', {}, c, el('figcaption', {}, nome)), R = 116;
  e.atualiza = () => { const { az, alt } = le(), th = (az - azCam()) * Math.PI / 180, ro = (90 - Math.max(0, alt)) / 90 * R; g.clearRect(0, 0, 256, 256); const f = g.createRadialGradient(128, 128, 0, 128, 128, 124); f.addColorStop(0, '#4b4f53'); f.addColorStop(1, '#26282a'); g.fillStyle = f; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill();
    g.strokeStyle = '#5c6064'; g.lineWidth = 2; for (const k of [1 / 3, 2 / 3, 1]) { g.beginPath(); g.arc(128, 128, R * k, 0, 7); g.stroke(); }
    const n = -azCam() * Math.PI / 180; g.save(); g.translate(128, 128); g.rotate(-n); g.fillStyle = '#c9c8c2'; g.beginPath(); g.moveTo(0, 34); g.lineTo(-10, 14); g.lineTo(-10, -24); g.lineTo(10, -24); g.lineTo(10, 14); g.fill(); g.restore(); // seta = frente do modelo (+z)
    const x = 128 + Math.sin(th) * ro, y = 128 + Math.cos(th) * ro; g.strokeStyle = corDe(); g.globalAlpha = .5; g.beginPath(); g.moveTo(128, 128); g.lineTo(x, y); g.stroke(); g.globalAlpha = 1; g.fillStyle = corDe(); g.strokeStyle = '#17181a'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); g.stroke(); };
  const vai = (ev) => { const b = c.getBoundingClientRect(), x = (ev.clientX - b.left) / b.width * 256 - 128, y = (ev.clientY - b.top) / b.height * 256 - 128; poe(((Math.atan2(x, y) * 180 / Math.PI + azCam()) % 360 + 360) % 360, 90 - Math.min(1, Math.hypot(x, y) / R) * 88); };
  c.onpointerdown = (ev) => { c.setPointerCapture(ev.pointerId); vai(ev); c.onpointermove = vai; }; c.onpointerup = c.onpointercancel = () => { c.onpointermove = null; };
  c.onkeydown = (ev) => { const d = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 4], ArrowDown: [0, -4] }[ev.key]; if (!d) return; ev.preventDefault(); ev.stopPropagation(); const { az, alt } = le(); poe((az + d[0] + 360) % 360, Math.min(90, Math.max(2, alt + d[1]))); };
  e.atualiza(); return e;
}
