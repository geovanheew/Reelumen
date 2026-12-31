// Worker: transforma o quadro em JPG e entrega ao servidor enquanto a placa de vídeo já desenha o próximo.
// Não usar canvas.toBlob na página: ele espera "tempo ocioso" e chegava a parar 1 segundo por quadro.
let cv, g;
onmessage = async ({ data: { img, url } }) => {
  try {
    if (cv?.width !== img.width || cv?.height !== img.height) { cv = new OffscreenCanvas(img.width, img.height); g = cv.getContext('2d', { alpha: false, willReadFrequently: true }); }
    g.drawImage(img, 0, 0); img.close(); const r = await fetch(url, { method: 'POST', body: await cv.convertToBlob({ type: 'image/jpeg', quality: .95 }) }); postMessage(r.ok ? null : `servidor recusou ${url}`);
  } catch (e) { postMessage(String(e)); }
};
