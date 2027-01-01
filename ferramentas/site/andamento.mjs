// ANDAMENTO: reelumen.mjs e render.mjs anotam em projetos/<nome>/trabalho/andamento.json o que estão fazendo; a página Produção do estúdio lê dali.
// Regra: nada aqui pode parar um vídeo. Toda falha é engolida.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import http from 'node:http'; import { spawn } from 'node:child_process';
export const PORTA = path.join(os.tmpdir(), 'reelumen-estudio.json');
export const vivo = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const dorme = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
export const leJson = (f, d = null) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
export class Andamento {
  constructor(raiz, projeto) { this.f = path.join(raiz, 'projetos', projeto, 'trabalho', 'andamento.json'); this.ult = 0; }
  escreve(o, insiste = true) { o.atual = Date.now(); for (let i = 0; i < (insiste ? 8 : 1); i++) try { fs.writeFileSync(this.f + '.tmp', JSON.stringify(o)); fs.renameSync(this.f + '.tmp', this.f); return; } catch { if (insiste) dorme(40); } } // quem lê pode segurar o arquivo por um instante
  muda(f, insiste) { const o = leJson(this.f); if (!o) return; f(o); this.escreve(o, insiste); }
  comeca(cmd, etapas) { this.escreve({ cmd, pid: process.pid, inicio: Date.now(), estado: 'rodando', etapas: etapas.map((nome) => ({ nome })) }); }
  etapa(nome) { this.muda((o) => { delete o.detalhe; const t = Date.now(); for (const e of o.etapas) if (e.ini && !e.fim) e.fim = t; const e = o.etapas.find((x) => x.nome === nome); if (e) { e.ini = t; delete e.fim; } }); }
  nota(texto) { this.muda((o) => { const e = o.etapas.findLast((x) => x.ini && !x.fim); if (e) e.nota = texto; }); } // resultado da etapa, em uma frase, para a página Produção
  termina(codigo, erro) { this.muda((o) => { o.fim = Date.now(); o.estado = codigo ? 'erro' : 'pronto'; if (codigo) o.erro = [...new Set([erro, o.erro])].filter(Boolean).join('\n') || 'parou com erro'; else delete o.erro; for (const e of o.etapas) if (e.ini && !e.fim) { e.fim = o.fim; if (codigo) e.falhou = true; } }); }
  desenho(d, agora = false) { const t = Date.now(); if (!agora && t - this.ult < 700) return; this.ult = t; this.muda((o) => { Object.assign(o, d); }, agora); }
}
const pede = (porta, rota) => new Promise((r) => { const q = http.get({ host: '127.0.0.1', port: porta, path: rota, agent: false, timeout: 1500 }, (s) => { let b = ''; s.on('data', (x) => { b += x; }).on('end', () => { try { r(JSON.parse(b)); } catch { r(null); } }); }); q.on('error', () => r(null)).on('timeout', () => q.destroy()); });
/** abre a página Produção se nenhuma aba do estúdio estiver aberta; liga o servidor, sem janela, se preciso */
export async function mostra(raiz, projeto) {
  try {
    if (process.env.REELUMEN_SEM_ESTUDIO || leJson(path.join(raiz, 'estudio', 'config.json'), {}).abrirSozinho === false) return;
    const p = leJson(PORTA); if (p && vivo(p.pid) && (await pede(p.porta, '/api/ping'))?.reelumen === raiz) { await pede(p.porta, `/api/mostra?projeto=${projeto}`); return; }
    spawn(process.execPath, [path.join(raiz, 'ferramentas/site/estudio.mjs'), '--sozinho', projeto], { cwd: raiz, detached: true, stdio: 'ignore', windowsHide: true }).on('error', () => {}).unref();
  } catch {}
}
