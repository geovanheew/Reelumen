// TEMA DO SITE: cores de fundo e de destaque, guardadas neste navegador. Script comum, no <head>, para a página já abrir na cor certa.
(() => {
  const CHAVE = 'reelumen:tema', PADRAO = { fundo: 'grafite', cor: '#ffc23d' };
  const FUNDOS = { // [nome, escuro?, fundo, painel, campo, linha, texto, texto fraco]
    grafite: ['Grafite', true, '#17181a', '#202224', '#2b2d30', '#35383b', '#e9e7e1', '#a3a29c'],
    preto: ['Preto', true, '#000000', '#0e0f10', '#1c1e20', '#2b2e31', '#eeeeec', '#a0a09c'],
    azul: ['Azul-noite', true, '#0f1622', '#172132', '#223048', '#2f3f5a', '#e6ebf3', '#9fadc2'],
    vinho: ['Vinho', true, '#1c1115', '#291a20', '#3a262e', '#4b333d', '#f2e7ea', '#bba3ab'],
    claro: ['Claro', false, '#eceef0', '#ffffff', '#e4e7ea', '#cdd2d7', '#1d2126', '#59616a'],
  };
  const CORES = [['Âmbar', '#ffc23d'], ['Laranja', '#ff8a3d'], ['Rosa', '#ff7eb6'], ['Roxo', '#b79cff'], ['Azul', '#6cb6ff'], ['Turquesa', '#3fd0c9'], ['Verde', '#7ed957']];
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), luz = (c) => { const [r, g, b] = c.map((x) => ((x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; }, contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  /** clareia ou escurece a cor escolhida só o bastante para dar para ler */
  const legivel = (cor, painel, escuro) => { const c = rgb(cor), alvo = escuro ? 255 : 0; for (let k = 0; k <= 1; k += .04) { const m = c.map((x) => Math.round(x + (alvo - x) * k)); if (contraste(m, rgb(painel)) >= 4.5) return m; } return [alvo, alvo, alvo]; };
  const le = () => { try { const t = { ...PADRAO, ...JSON.parse(localStorage.getItem(CHAVE)) }; return { fundo: Object.hasOwn(FUNDOS, t.fundo) ? t.fundo : PADRAO.fundo, cor: /^#[0-9a-f]{6}$/i.test(t.cor) ? t.cor : PADRAO.cor }; } catch { return { ...PADRAO }; } };
  const aplica = () => {
    const t = le(), [, escuro, fundo, painel, campo, linha, texto, fraco] = FUNDOS[t.fundo], d = legivel(t.cor, painel, escuro), s = document.documentElement.style, preto = [23, 24, 26];
    for (const [k, v] of Object.entries({ fundo, painel, campo, linha, texto, fraco, ambar: `rgb(${d})`, sobre: contraste(d, preto) >= 4.5 ? '#17181a' : '#ffffff', ...(escuro ? { erro: '#ff8b78', bom: '#8fd19a', verde: '#4fd07a', vermelho: '#ff6a5a', ciano: '#4fd3d6' } : { erro: '#b3261e', bom: '#1d6b34', verde: '#17803d', vermelho: '#c62828', ciano: '#0b6e73' }) })) s.setProperty('--' + k, v);
    s.colorScheme = escuro ? 'dark' : 'light';
  };
  window.tema = { FUNDOS, CORES, PADRAO, le, poe(v) { try { localStorage.setItem(CHAVE, JSON.stringify({ ...le(), ...v })); } catch {} aplica(); } };
  aplica(); addEventListener('storage', (e) => { if (e.key === CHAVE || e.key === null) aplica(); });
})();
