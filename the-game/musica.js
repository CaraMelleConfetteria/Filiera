// ═══════════════════════════════════════════════════════════════
// La musica della pausetta: i brani stanno nella cartella musica/ e si
// chiamano 1.mp3, 2.mp3, 3.mp3… Per aggiungerne basta caricare il numero
// dopo: non c'è nessun elenco da aggiornare. Senza brani resta il silenzio.
//
// Ogni volta ne esce uno a caso tra quelli non ancora sentiti; finiti
// tutti si ricomincia, mai con lo stesso due volte di fila. Il browser
// ricorda i brani già sentiti anche tra una visita e l'altra.
// ═══════════════════════════════════════════════════════════════
const CARTELLA = new URL('musica/', import.meta.url), SENTITI = 'caramelle-musica';
const MUTO = 'data:audio/wav;base64,UklGRjQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YRAAAACAgICAgICAgICAgICAgICA';

export const creaMusica = () => {
  const a = new Audio(); a.preload = 'none';
  let brani = null, vuole = false, sfuma = 0, ora = 0;
  // cerca i brani a gruppi di dieci, finché un gruppo è tutto vuoto: un numero saltato non fa perdere quelli dopo.
  // Se cade la rete non si ricorda niente, e si riprova alla pausetta dopo
  const cerca = () => brani ??= (async () => {
    const trovati = [];
    for (let da = 1; ; da += 10) {
      const g = await Promise.all(Array.from({ length: 10 }, (_, i) => fetch(new URL(da + i + '.mp3', CARTELLA), { method: 'HEAD' }).then(r => r.ok && da + i)));
      const si = g.filter(Boolean); trovati.push(...si); if (!si.length) return trovati;
    }
  })().catch(() => { brani = null; return []; });
  const sentiti = () => { try { const s = JSON.parse(localStorage.getItem(SENTITI)); return Array.isArray(s) ? s : []; } catch { return []; } };
  const scegli = tutti => {
    let s = sentiti(), liberi = tutti.filter(n => !s.includes(n));
    if (!liberi.length) { const ultimo = s.at(-1); s = []; liberi = tutti.length > 1 ? tutti.filter(n => n !== ultimo) : tutti; }
    const n = liberi[Math.floor(Math.random() * liberi.length)];
    try { localStorage.setItem(SENTITI, JSON.stringify([...s, n])); } catch {}
    return n;
  };
  const avanti = async () => {
    const tutti = await cerca(); if (!vuole || !tutti.length) return;
    ora = scegli(tutti); a.src = new URL(ora + '.mp3', CARTELLA).href; a.volume = 1; a.play().catch(() => {});
  };
  a.addEventListener('ended', () => { if (vuole) avanti(); }); // finito un brano ne parte un altro
  a.addEventListener('error', async () => { // un file rovinato si salta
    if (!vuole || !ora) return; const tutti = await cerca(), i = tutti.indexOf(ora); if (i >= 0) tutti.splice(i, 1); avanti();
  });
  return {
    // da chiamare dentro un clic: il telefono lascia suonare solo ciò che nasce da un tocco
    prepara() { if (vuole) return; clearInterval(sfuma); ora = 0; a.src = MUTO; a.play().catch(() => {}); cerca(); },
    suona(si) {
      if (si === vuole) return; vuole = si; clearInterval(sfuma);
      if (si) return avanti();
      // svanisce in mezzo secondo. Si contano i passi, non il volume: sull'iPhone il volume non si può cambiare
      let k = 12; sfuma = setInterval(() => { if (--k > 0) a.volume = k / 12; else { clearInterval(sfuma); a.pause(); } }, 40);
    },
  };
};
