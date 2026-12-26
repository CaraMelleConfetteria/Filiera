// ═══════════════════════════════════════════════════════════════
// 30 ore di confetti — IL COLLEGAMENTO COL FOGLIO
//
// Tutto quello che va al server passa da una coda salvata nel browser
// (localStorage). Se la rete cade il gioco va avanti come se niente fosse:
// la coda riprova da sola, con attese via via più lunghe, e appena torna
// la rete (o si torna sulla pagina) riparte. Nessuno perde 30 ore per un
// buco di connessione.
//
// - Ogni evento porta un identificativo suo (eid): se la risposta si perde
//   e lo rimandiamo, il server lo riconosce e non lo conta due volte.
// - Ogni evento dice da quanto aspetta in coda (ritardo): così il server
//   rimette l'evento all'ora giusta. Il server non si fida ciecamente:
//   accetta il ritardo solo dove non può servire a barare.
// - Il lotto ha qui un nome provvisorio (L); l'identificativo vero lo dà
//   il server alla prima bagnata ("nuovo"). Gli eventi dopo aspettano
//   in coda finché non c'è.
// - I dati per la spedizione restano in coda solo finché non sono arrivati,
//   poi spariscono dal browser.
//
// I POST partono come text/plain (il default di fetch con un testo):
// così GitHub Pages non fa la richiesta preliminare CORS che Apps Script
// non sa gestire.
// ═══════════════════════════════════════════════════════════════

const CODA = 'caramelle-coda', IDS = 'caramelle-lotti';
const leggi = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const scrivi = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
export const rnd = () => (crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''));

export function creaServer(url) {
  let coda = leggi(CODA, []), ids = leggi(IDS, {}), lavora = false, sveglia = null, pausa = 5000;
  const attese = new Map(); // eid -> risposta per chi la aspetta in questa pagina

  const salva = () => scrivi(CODA, coda);
  const chiudi = (it, r) => { coda = coda.filter(x => x.eid !== it.eid); salva(); attese.get(it.eid)?.(r); attese.delete(it.eid); };

  async function manda(corpo) {
    try {
      const res = await fetch(url, { method: 'POST', body: JSON.stringify(corpo) });
      return await res.json();
    } catch { return null; }
  }

  async function svuota() {
    if (lavora || !url) return;
    lavora = true; clearTimeout(sveglia);
    try {
      while (coda.length) {
        const it = coda[0];
        const lotto = ids[it.L];
        if (it.tipo !== 'nuovo' && !lotto) {
          // il lotto non è mai nato sul server (rifiutato): l'evento non ha dove andare
          if (!coda.some(x => x.tipo === 'nuovo' && x.L === it.L)) { chiudi(it, { ok: false, errore: 'lotto sconosciuto' }); continue; }
        }
        const corpo = { ...it.dati, azione: it.tipo, eid: it.eid, lotto: lotto || null, ritardo: Math.max(0, Date.now() - it.creato) };
        if (it.tipo === 'nuovo') corpo.precedente = ids[it.dati.precedente] || null;
        const r = await manda(corpo);
        if (!r || r.riprova) { // niente rete, o server occupato: si riprova più tardi, l'evento resta in coda
          // senza rete si riprova all'infinito; un evento che il server rimanda indietro 30 volte di fila
          // invece è guasto lui, e non deve bloccare per sempre quelli dopo
          if (r && (it.no = (it.no || 0) + 1) > 30) { chiudi(it, { ok: false, errore: 'scartato' }); continue; }
          salva(); pausa = Math.min(pausa * 2, 300000); sveglia = setTimeout(svuota, pausa); return;
        }
        pausa = 5000;
        if (it.tipo === 'nuovo' && r.ok && r.lotto) { ids[it.L] = r.lotto; scrivi(IDS, ids); }
        chiudi(it, r);
      }
    } finally { lavora = false; }
  }

  addEventListener('online', svuota);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) svuota(); });
  svuota();

  return {
    // mette in coda un evento del lotto L; la promessa si risolve con la risposta del server
    // (solo se arriva mentre la pagina è aperta: altrimenti l'evento parte lo stesso, dopo)
    evento(L, tipo, dati = {}, creato = Date.now()) {
      const eid = rnd();
      coda.push({ eid, L, tipo, dati, creato }); salva();
      const p = new Promise(r => attese.set(eid, r));
      svuota();
      return p;
    },
    // l'elenco pubblico: solo nomi approvati, con tempo e data
    async nomi() {
      if (!url) return [];
      try {
        const r = await (await fetch(url + '?azione=nomi')).json();
        return Array.isArray(r?.nomi) ? r.nomi : [];
      } catch { return []; }
    }
  };
}
