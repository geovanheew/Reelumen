// Luz do estúdio. O que desenha mora em motor/lugar.js, o mesmo que o vídeo usa; aqui fica só o texto para copiar.
import { dir } from '/motor/lugar.js';
export * from '/motor/lugar.js';
const r3 = (x) => +x.toFixed(3);
export function codigoLuz(L, temSol) {
  const d = dir(L.solAz, L.solAlt), c = dir(L.conAz, L.conAlt), v = (x) => [x.x, x.y, x.z].map(r3).join(', ');
  return `// luz testada no estúdio: dentro de atualiza(t)${temSol ? ', logo depois de R.luz()' : ''}\n${temSol ? `R.SOL.set(${v(d)}); ` : ''}F.solDir.set(${v(d)}); F.sol.color.set('${L.solCor}'); F.sol.intensity = ${r3(L.solInt)};\nF.ceu.color.set('${L.ceuCor}'); F.ceu.intensity = ${r3(L.ceuInt)}; F.cena.environmentIntensity = ${r3(L.amb)};\nF.contraDir.set(${v(c)}); F.contra.color.set('${L.conCor}'); F.contra.intensity = ${r3(L.conInt)}; F.contra.visible = ${L.conInt > 0};\n${L.nevoa ? `F.cena.fog.density = ${L.nevoa.toFixed(5)};\n` : ''}// e no objeto que atualiza devolve: exposicao: ${r3(L.expo)}\n`;
}

