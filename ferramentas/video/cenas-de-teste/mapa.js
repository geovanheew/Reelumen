// Cena de teste de ferramentas/video/mede.mjs: ar livre, com morros, moitas e árvores. Precisa do mapa verde.
import { relevo } from '/motor/relevo.js';
export async function criar(F) {
  const R = await relevo(F, { bioma: 'verde', hora: 'dia', planos: [{ x: 0, z: 0, r: 10, b: 30 }], moitas: [[0, 0, 8, 95, 260]], arvores: [[0, 0, 24, 170, 150]] }), y = R.alt(0, 0); F.foco.set(0, y + 1, 0); F.raio = 12;
  return { duracao: 4, sons: [], atualiza(t) { R.luz(); const pos = [6 - t * .3, y + 2.6, 9]; R.ceu.position.set(...pos); return { pos, olha: [0, y + 2, -6], fov: 45, abertura: .008, exposicao: 1.1, fimPlano: 4, perto: .1, longe: 3400 }; } };
}
