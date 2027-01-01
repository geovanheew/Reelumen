// MEMÓRIA DO CANAL: os vídeos já feitos, com título e resumo do roteiro. A IA lê antes de sugerir ideia ou escrever roteiro, para não repetir.
// Fica em canais/<id>/memoria.json, que não vai para o GitHub: [{ id, titulo, descricao, criada }]. O site mostra na página Memória.
import fs from 'node:fs'; import path from 'node:path'; import { randomUUID } from 'node:crypto'; import { exige } from './canal.mjs';
const erro = (m) => Object.assign(new Error(m), { status: 400 }), linha = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n), chave = (t) => t.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '');
const arq = (raiz, id) => path.join(raiz, 'canais', exige(raiz, id).id, 'memoria.json');
export function memorias(raiz, id) {
  const f = arq(raiz, id); if (!fs.existsSync(f)) return []; let l; try { l = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { throw erro(`canais/${id}/memoria.json tem erro de escrita: ${e.message}`); }
  if (!Array.isArray(l)) throw erro(`canais/${id}/memoria.json precisa ser uma lista`); return l.filter((m) => m && typeof m.titulo === 'string');
}
const grava = (raiz, id, l) => { const f = arq(raiz, id); fs.writeFileSync(f + '.novo', JSON.stringify(l, null, 2) + '\n'); fs.renameSync(f + '.novo', f); return l; };
export function poeMemoria(raiz, id, o) {
  const l = memorias(raiz, id), titulo = linha(o.titulo, 150), descricao = linha(o.descricao, 600); if (!titulo) throw erro('Escreva o título do vídeo'); if (!descricao) throw erro('Escreva um resumo curto do roteiro');
  if (l.some((m) => chave(m.titulo) === chave(titulo))) throw erro('Já existe uma memória com esse título'); return grava(raiz, id, [...l, { id: randomUUID().slice(0, 8), titulo, descricao, criada: new Date().toISOString() }]);
}
export function tiraMemoria(raiz, id, qual) { const l = memorias(raiz, id), n = l.filter((m) => m.id !== qual); if (!qual || n.length === l.length) throw erro('Essa memória não existe mais'); return grava(raiz, id, n); }
