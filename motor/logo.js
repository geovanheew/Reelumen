// Logo do Reelumen em traços: REE em branco, LUMEN em amarelo. Usada na marca do Free; guias/imagens/logo.svg é a mesma, para o README.
export const LETRAS = [['R', 'M0,100V0H36a27,27 0 0 1 0,54H0M32,54L62,100', 62], ['E', 'M52,0H0V100H52M0,50H44', 52], ['E', 'M52,0H0V100H52M0,50H44', 52], ['L', 'M0,0V100H48', 48], ['U', 'M0,0V69a31,31 0 0 0 62,0V0', 62], ['M', 'M0,100V0L38,58L76,0V100', 76], ['E', 'M52,0H0V100H52M0,50H44', 52], ['N', 'M0,100V0L64,100V0', 64]];
export const BRANCO = '#ffffff', AMARELO = '#ffc23d', TRACO = 19, VAO = 38, LARGURA = LETRAS.reduce((a, l) => a + l[2] + VAO, -VAO);
/** "by REELUMEN" pequeno, no canto direito de baixo */
export function marca(g, W, H, E) {
  const k = .115 * E, x0 = W - 20 * E - LARGURA * k, y0 = H - 20 * E - 100 * k; g.save(); g.globalAlpha = .8; g.lineJoin = g.lineCap = 'round';
  g.font = `600 ${15 * E}px "Segoe UI", Arial`; g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.lineWidth = 3 * E; g.strokeStyle = 'rgba(4,6,8,.7)'; g.strokeText('by', x0 - 6 * E, y0 + 100 * k); g.fillStyle = BRANCO; g.fillText('by', x0 - 6 * E, y0 + 100 * k);
  g.translate(x0, y0); g.scale(k, k); for (const fundo of [true, false]) { g.save(); LETRAS.forEach(([, d, w], i) => { g.lineWidth = fundo ? TRACO + 26 : TRACO; g.strokeStyle = fundo ? 'rgba(4,6,8,.7)' : i < 3 ? BRANCO : AMARELO; g.stroke(new Path2D(d)); g.translate(w + VAO, 0); }); g.restore(); } g.restore();
}
