// Luz e cenário do estúdio. Usa o próprio motor (Reelumen, relevo, campo): o que se vê aqui é o que o vídeo mostra.
import * as THREE from 'three';
import { HORAS, BIOMAS } from '/motor/climas.js';
import { relevo } from '/motor/relevo.js';
import { campo } from '/motor/campo.js';
export const CENARIOS = [['estudio', 'Estúdio'], ['relevo', 'Relevo'], ['campo', 'Campo']], horas = Object.keys(HORAS), biomas = Object.keys(BIOMAS);
const G2 = 180 / Math.PI, az = (v) => (Math.atan2(v.x, v.z) * G2 + 360) % 360, alt = (v) => Math.asin(THREE.MathUtils.clamp(v.y / v.length(), -1, 1)) * G2;
export const dir = (a, h) => new THREE.Vector3(Math.sin(a / G2) * Math.cos(h / G2), Math.sin(h / G2), Math.cos(a / G2) * Math.cos(h / G2));
const hex = (c) => '#' + c.getHexString(), r3 = (x) => +x.toFixed(3);

/** lê a luz que está no motor agora */
export function leLuz(F, expo = 1) { return { solAz: az(F.solDir), solAlt: alt(F.solDir), solCor: hex(F.sol.color), solInt: F.sol.intensity, ceuCor: hex(F.ceu.color), ceuInt: F.ceu.intensity, conAz: az(F.contraDir), conAlt: alt(F.contraDir), conCor: hex(F.contra.color), conInt: F.contra.visible ? F.contra.intensity : 0, amb: F.cena.environmentIntensity, nevoa: F.cena.fog?.density ?? 0, expo }; }
export function aplicaLuz(F, L, SOL) {
  F.solDir.copy(dir(L.solAz, L.solAlt)); SOL?.copy(F.solDir); F.sol.color.set(L.solCor); F.sol.intensity = L.solInt; F.ceu.color.set(L.ceuCor); F.ceu.intensity = L.ceuInt;
  F.contraDir.copy(dir(L.conAz, L.conAlt)); F.contra.color.set(L.conCor); F.contra.intensity = L.conInt; F.contra.visible = L.conInt > 0; F.cena.environmentIntensity = L.amb; if (F.cena.fog?.isFogExp2) F.cena.fog.density = L.nevoa;
}
export function codigoLuz(L, temSol) {
  const d = dir(L.solAz, L.solAlt), c = dir(L.conAz, L.conAlt), v = (x) => [x.x, x.y, x.z].map(r3).join(', ');
  return `// luz testada no estúdio: dentro de atualiza(t)${temSol ? ', logo depois de R.luz()' : ''}\n${temSol ? `R.SOL.set(${v(d)}); ` : ''}F.solDir.set(${v(d)}); F.sol.color.set('${L.solCor}'); F.sol.intensity = ${r3(L.solInt)};\nF.ceu.color.set('${L.ceuCor}'); F.ceu.intensity = ${r3(L.ceuInt)}; F.cena.environmentIntensity = ${r3(L.amb)};\nF.contraDir.set(${v(c)}); F.contra.color.set('${L.conCor}'); F.contra.intensity = ${r3(L.conInt)}; F.contra.visible = ${L.conInt > 0};\n${L.nevoa ? `F.cena.fog.density = ${L.nevoa.toFixed(5)};\n` : ''}// e no objeto que atualiza devolve: exposicao: ${r3(L.expo)}\n`;
}

/** monta um cenário; devolve { base(), chao, SOL, desmonta(), expo } */
export async function cenario(F, padrao, { tipo, bioma, hora, fundo, piso, plantas }, raio) {
  const antes = new Set(F.cena.children), cena = F.cena; let R = null, usa, chao = 0, meus = null;
  const limpaTudo = () => { for (const o of meus ?? cena.children.filter((x) => !antes.has(x))) { o.removeFromParent(); o.traverse((x) => { x.geometry?.dispose(); if (x.isInstancedMesh) x.dispose(); for (const m of [x.material].flat()) if (m) { for (const k in m) if (m[k]?.isTexture) m[k].dispose(); m.dispose(); } }); } cena.fog = null; };
  const luzPadrao = () => { for (const k of ['sol', 'ceu', 'contra']) { F[k].color.copy(padrao[k][0]); F[k].intensity = padrao[k][1]; F[k].visible = true; } F.solDir.copy(padrao.solDir); F.contraDir.copy(padrao.contraDir); cena.environment = padrao.amb; cena.environmentIntensity = 1; };
  try {
    if (tipo === 'estudio') {
      const cf = new THREE.Color(fundo), m = new THREE.Mesh(new THREE.CircleGeometry(raio * 60, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: piso, roughness: .85 })); m.receiveShadow = true; m.name = 'piso do estúdio'; cena.add(m);
      const nv = new THREE.Fog(cf, raio * 8, raio * 45); usa = () => { luzPadrao(); cena.background = cf; cena.fog = nv; };
    } else {
      const plano = Math.max(16, raio * 1.5);
      R = tipo === 'relevo' ? await relevo(F, { bioma, hora, morros: [{ x: 62 + raio, z: -120 - raio, r: 33, lx: 1.3, h: 34 }], planos: [{ x: 0, z: 0, r: plano, b: 34 }], moitas: plantas ? [[0, 0, plano, 95 + raio, 260]] : [], arvores: plantas ? [[0, 0, plano + 12, 170 + raio, bioma === 'deserto' ? 0 : 150]] : [] })
        : await campo(F, [[0, 0, Math.max(7, raio * 1.1), Math.max(3.6, raio * .75)]], { bioma, hora, arvores: plantas && bioma !== 'deserto' ? 90 : 0 });
      chao = R.alt(0, 0) + (tipo === 'relevo' ? .045 : 0); usa = () => { cena.background = padrao.fundo; if (R.luz) R.luz(); else R.usa(plantas ? [0] : [], 0); };
    }
    usa(); meus = cena.children.filter((x) => !antes.has(x));
  } catch (e) { limpaTudo(); throw e; }
  return { base: usa, chao, R, SOL: R?.SOL, desmonta: limpaTudo, expo: R && hora === 'noite' ? 2 : R ? 1.1 : 1 };
}
export const guardaPadrao = (F) => ({ sol: [F.sol.color.clone(), F.sol.intensity], ceu: [F.ceu.color.clone(), F.ceu.intensity], contra: [F.contra.color.clone(), F.contra.intensity], solDir: F.solDir.clone(), contraDir: F.contraDir.clone(), amb: F.cena.environment, fundo: F.cena.background });
