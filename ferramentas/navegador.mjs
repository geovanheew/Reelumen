// Acha um navegador da família do Chrome para desenhar os quadros. CHROME_PATH vence os outros.
import fs from 'node:fs'; import path from 'node:path';
export const navegador3d = () => { const { CHROME_PATH, LOCALAPPDATA: L } = process.env, a = 'C:/Program Files', b = 'C:/Program Files (x86)';
  return [CHROME_PATH, `${a}/Google/Chrome/Application/chrome.exe`, `${b}/Google/Chrome/Application/chrome.exe`, `${L}/Google/Chrome/Application/chrome.exe`, `${b}/Microsoft/Edge/Application/msedge.exe`, `${a}/Microsoft/Edge/Application/msedge.exe`, `${a}/BraveSoftware/Brave-Browser/Application/brave.exe`].find((p) => p && fs.existsSync(p)); };
/** os servidores locais só entregam arquivo de dentro da pasta, e nunca .env, .git ou outro nome que comece com ponto. realpath desfaz os apelidos do Windows (ENV~1) */
export function podeEntregar(raiz, f) { try { const r = path.relative(fs.realpathSync.native(raiz), fs.realpathSync.native(f)); return !!r && !path.isAbsolute(r) && !r.split(/[\\/]/).some((x) => x.startsWith('.')) && !f.slice(2).includes(':') && fs.statSync(f).isFile(); } catch { return false; } }
