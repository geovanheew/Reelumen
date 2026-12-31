// Tempos tirados da voz. Regravou a narração? As cenas acompanham, sem acertar segundo na mão.
//   const T = await tempos(pasta);  T.palavra('foguete')  T.palavra('motor', 2)  T.frase(3).inicio  T.duracao
const limpo = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
export async function tempos(pasta) {
  const le = async (n) => { const r = await fetch(`${pasta}/${n}.json`); if (!r.ok) throw new Error(`Falta ${n}.json: rode "node reelumen.mjs voz" primeiro`); return r.json(); }, [P, F] = await Promise.all([le('palavras'), le('frases')]);
  return { duracao: Math.ceil((F.at(-1).fim + .35) * 30) / 30, frases: F,
    /** instante em que a palavra começa a ser falada (vez = 1ª, 2ª...) */
    palavra(p, vez = 1) { const a = P.filter((x) => limpo(x.palavra) === limpo(p)); if (!a[vez - 1]) throw new Error(`A palavra "${p}" (${vez}ª vez) não está na narração`); return a[vez - 1].inicio; },
    /** frase n, contando de 1: { inicio, fim, frase } */
    frase(n) { if (!F[n - 1]) throw new Error(`Não existe a frase ${n}; são ${F.length}`); return F[n - 1]; },
    /** um plano por frase; o corte cai um pouco antes da fala. planos([{ m: 'abre' }, { m: 'voo', frases: 2 }]) */
    planos(L) { let k = 0; const D = this.duracao, r = L.map((p) => { const a = k ? F[k]?.inicio - .08 : 0; if (Number.isNaN(a)) throw new Error('Há mais planos do que frases'); k += p.frases ?? 1; return { ...p, a }; }); if (k !== F.length) throw new Error(`Os planos cobrem ${k} frases e a narração tem ${F.length}`); r.forEach((p, i) => { p.z = r[i + 1]?.a ?? D + .01; }); return r; } };
}
