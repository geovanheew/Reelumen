// Toca projetos/<nome>/filme.js ao vivo, com voz, efeitos e legenda, sem gerar vídeo.
const json = (u) => fetch(u).then((r) => (r.ok ? r.json() : [])).catch(() => []);
/** muda o tamanho da imagem do motor sem tocar em motor/reelumen.js */
export function resolucao(F, w, h) { w = Math.max(16, Math.round(w)); h = Math.max(16, Math.round(h)); if (F.W === w && F.H === h) return; F.W = w; F.H = h; F.r.setSize(w, h, false); F.rtA.setSize(w, h); F.rtS.setSize(w, h); F.rtB.forEach((p, i) => p.forEach((r) => r.setSize(Math.ceil(w / 2 ** (i + 1)), Math.ceil(h / 2 ** (i + 1))))); F.mFim.uniforms.res.value.set(w, h); F.cam.aspect = w / h; }
export async function abreFilme(F, nome) {
  globalThis.REELUMEN_COR = (await json('/api/sons')).cor; const pasta = `/projetos/${nome}`, { criar } = await import(`${pasta}/filme.js`), [palavras, frases] = await Promise.all([json(`${pasta}/palavras.json`), json(`${pasta}/frases.json`)]);
  const filme = await criar(F, pasta), planos = [];
  for (let t = 0; t < filme.duracao - 1e-6 && planos.length < 400;) { const z = Math.min(filme.atualiza(t).fimPlano ?? Infinity, filme.duracao); planos.push([t, z]); t = Math.max(z, t) + 2e-4; } // mesma divisão do palco.js
  return { nome, filme, planos, frases, duracao: filme.duracao, sons: filme.sons ?? [], legenda: legendas(palavras, frases, filme.duracao), som: new Som(filme.sons ?? [], pasta) };
}
// Mesma legenda de motor/palco.js (lá ela não é exportada; se mudar lá, mude aqui).
function legendas(palavras, frases, duracao) {
  const fins = frases.map((f) => f.inicio), curtas = frases.filter((f) => f.frase.length <= 21), curta = (x) => curtas.some((f) => x >= f.inicio - .05 && x < f.fim), blocos = [];
  for (const p of palavras) { const b = blocos.at(-1), x = p.palavra; if (!b || fins.some((f) => f > b.p[0].inicio + .05 && p.inicio > f - .05) || b.fim || b.p.length >= (curta(b.p[0].inicio) ? 4 : 3) || (b.p.map((k) => k.palavra).join(' ') + x).length > 21) blocos.push({ p: [p] }); else b.p.push(p); if (/[.,:;?!]$/.test(x)) blocos.at(-1).fim = true; }
  blocos.forEach((b, i) => { b.a = b.p[0].inicio; b.z = Math.min(b.p.at(-1).fim + .25, blocos[i + 1]?.p[0].inicio ?? 1e9); if (i === blocos.length - 1) b.z = duracao; });
  return (g, t, W, H) => {
    const b = blocos.find((k) => t >= k.a && t < k.z); if (!b) return; const E = Math.min(W, H) / 540; let tam = 37 * E; g.textBaseline = 'alphabetic'; g.lineJoin = 'round';
    const ps = b.p.map((k) => k.palavra.replace(/[.,:;]$/, '').toUpperCase()), mede = () => { g.font = `800 ${tam}px "Segoe UI", Arial`; return ps.map((x) => g.measureText(x).width); }; let l = mede(); const esp = () => tam * .28, tot = () => l.reduce((a, c) => a + c, 0) + esp() * (ps.length - 1); while (tot() > W * .86) { tam *= .95; l = mede(); }
    const k = Math.min(1, (t - b.a) / .1), y = H * .775 + (1 - k) * 8 * E; let x = (W - tot()) / 2; g.globalAlpha = Math.max(0, k); g.textAlign = 'left';
    ps.forEach((s, i) => { const viva = t >= b.p[i].inicio && t < (b.p[i + 1]?.inicio ?? b.z); g.strokeStyle = 'rgba(4,6,8,.85)'; g.lineWidth = tam * .2; g.strokeText(s, x, y); g.fillStyle = viva ? globalThis.REELUMEN_COR ?? '#ffc23d' : '#f7f5ef'; g.fillText(s, x, y); x += l[i] + esp(); }); g.globalAlpha = 1;
  };
}
// Mistura aproximada de ferramentas/audio/som.py: voz na frente, efeitos e trilha sempre abaixo dela.
const db = (g) => 10 ** (g / 20);
export class Som {
  constructor(eventos, pasta) { this.ev = eventos; this.pasta = pasta; this.projeto = pasta.split('/').pop(); this.vivos = []; this.volume = 1; }
  async prepara() {
    return (this.pronto ??= (async () => {
      this.ctx = new AudioContext(); this.saida = this.ctx.createGain(); const lim = this.ctx.createDynamicsCompressor(); lim.threshold.value = -6; lim.ratio.value = 12; this.saida.connect(lim).connect(this.ctx.destination);
      const le = async (u) => { try { const r = await fetch(u); return r.ok ? await this.ctx.decodeAudioData(await r.arrayBuffer()) : null; } catch { return null; } }, nomes = [...new Set(this.ev.map((e) => e[0]))];
      const nivel = (b, topo) => { const d = b.getChannelData(0), j = Math.round(b.sampleRate * .05), v = []; for (let i = 0; i + j <= d.length; i += j) { let s = 0; for (let k = i; k < i + j; k++) s += d[k] * d[k]; v.push(Math.sqrt(s / j)); } v.sort((x, y) => x - y); return Math.max(1e-5, topo ? v.at(-1) ?? 1e-5 : v[Math.floor(v.length * .7)] ?? 1e-5); };
      const S = await json('/api/sons?projeto=' + encodeURIComponent(this.projeto)), [voz, trilha, ...fx] = await Promise.all([le(`${this.pasta}/narracao.mp3`), S.trilha ? le(S.trilha) : null, ...nomes.map((n) => (S.efeitos?.[n] ? le(S.efeitos[n]) : null))]);
      this.voz = voz && [voz, db(-15) / nivel(voz)]; this.trilha = trilha && [trilha, db(-37) / nivel(trilha)]; this.fx = Object.fromEntries(nomes.map((n, i) => [n, fx[i] && [fx[i], db(-29) / nivel(fx[i], 1)]])); this.faltam = nomes.filter((_, i) => !fx[i]);
    })());
  }
  poe([buf, ganho], quando, de, vol = 1, repete = false) { const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = buf; s.loop = repete; g.gain.value = ganho * vol; s.connect(g).connect(this.saida); s.start(quando, repete ? de % buf.duration : de); this.vivos.push(s); }
  async toca(t) { await this.ctx.resume(); this.para(); this.saida.gain.value = this.volume; const c = this.ctx.currentTime + .03; if (this.voz && t < this.voz[0].duration) this.poe(this.voz, c, t); if (this.trilha && this.voz) this.poe(this.trilha, c, t, 1, true); for (const [n, a, v] of this.ev) { const b = this.fx[n]; if (b && a + b[0].duration > t) this.poe(b, c + Math.max(0, a - t), Math.max(0, t - a), Math.min(v, 1.25)); } }
  para() { for (const s of this.vivos) try { s.stop(); } catch {} this.vivos.length = 0; }
  poeVolume(v) { this.volume = v; if (this.saida) this.saida.gain.value = v; }
}
