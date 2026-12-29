// ═══════════════════════════════════════════════════════════════
// La musica della pausetta: i brani stanno nella cartella musica/ e si
// chiamano 1.mp3, 2.mp3, 3.mp3… Per aggiungerne basta caricare il numero
// dopo: non c'è nessun elenco da aggiornare. Senza brani resta il silenzio.
//
// Ogni volta ne esce uno a caso tra quelli non ancora sentiti; finiti
// tutti si ricomincia, mai con lo stesso due volte di fila. Il browser
// ricorda i brani già sentiti anche tra una visita e l'altra.
//
// Il brano si scarica appena si preme Pausetta, mentre Simona si mette la
// cuffietta, e il silenzio in testa al file si salta: la musica attacca subito.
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
  // dove comincia il suono: si legge solo il primo pezzo del file (al massimo si saltano 5 secondi)
  const attacco = async blob => {
    try {
      const C = window.OfflineAudioContext || window.webkitOfflineAudioContext, b = await blob.slice(0, 250000).arrayBuffer();
      const s = await new Promise((si, no) => { new C(1, 1, 44100).decodeAudioData(b, si, no)?.catch?.(no); });
      const d = s.getChannelData(0), i = d.findIndex(v => Math.abs(v) > .01);
      return i < 0 ? 0 : Math.min(5, Math.max(0, i / s.sampleRate - .03));
    } catch { return 0; }
  };
  let pronto = null; // il prossimo brano: { n, url, da }. url c'è solo quando è scaricato tutto
  const carica = async () => {
    if (pronto) return; const tutti = await cerca(); if (pronto || !tutti.length) return;
    const p = pronto = { n: scegli(tutti), url: '', da: 0, stop: new AbortController() };
    try { const f = await fetch(new URL(p.n + '.mp3', CARTELLA), { signal: p.stop.signal }); if (!f.ok) return; const b = await f.blob(); p.da = await attacco(b); p.url = URL.createObjectURL(b); } catch {}
  };
  // chi torna sul sito trova la cuffietta già messa, ma il browser può negare il suono finché non si tocca la pagina: allora parte al primo tocco
  const GESTI = ['click', 'touchend', 'keydown'], zitti = () => GESTI.forEach(g => removeEventListener(g, tocco, true));
  const tocco = e => { if (!vuole) return zitti(); if (e.composedPath().some(n => n.id === 'pausa')) return; parte(); }; // chi preme Riprendi non deve sentirla attaccare
  const parte = () => { if (ora) a.play().then(zitti, e => { if (e.name === 'NotAllowedError') GESTI.forEach(g => addEventListener(g, tocco, true)); }); };
  let usato = '';
  const avanti = async () => {
    if (!pronto) carica(); await cerca(); if (!vuole || !pronto) return;
    const p = pronto; pronto = null; ora = p.n; 
    if (!p.url) p.stop.abort(); // rete lenta, non è ancora arrivato tutto: si ascolta mentre si scarica
    a.src = p.url || new URL(p.n + '.mp3', CARTELLA).href; if (usato) URL.revokeObjectURL(usato); usato = p.url;
    a.volume = 1; if (p.da) a.currentTime = p.da; parte();
  };
  a.addEventListener('timeupdate', () => { if (vuole && a.duration - a.currentTime < 20) carica(); }); // verso la fine si prepara il brano dopo
  a.addEventListener('ended', () => { if (vuole) avanti(); }); // finito un brano ne parte un altro
  a.addEventListener('error', async () => { // un file rovinato si salta
    if (!vuole || !ora) return; const tutti = await cerca(), i = tutti.indexOf(ora); if (i >= 0) tutti.splice(i, 1); avanti();
  });
  return {
    // da chiamare dentro un clic: il telefono lascia suonare solo ciò che nasce da un tocco
    prepara() { if (vuole) return; clearInterval(sfuma); ora = 0; a.src = MUTO; a.play().catch(() => {}); cerca(); },
    carica, // scarica il prossimo brano, così parte senza attesa
    suona(si) {
      if (si === vuole) return; vuole = si; clearInterval(sfuma);
      if (si) return avanti();
      // svanisce in mezzo secondo. Si contano i passi, non il volume: sull'iPhone il volume non si può cambiare
      let k = 12; sfuma = setInterval(() => { if (--k > 0) a.volume = k / 12; else { clearInterval(sfuma); a.pause(); } }, 40);
    },
  };
};
