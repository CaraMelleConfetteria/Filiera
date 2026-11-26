/* Gestionale CaraMelle — copia verbatim dello script che girava dentro
   Apps Script. Rispetto a quella versione cambiano DUE righe soltanto,
   segnate qui sotto: la configurazione e il logo non li inietta piu'
   Google mentre costruisce la pagina, li ha gia' chiesti il guscio.
   Tutto il resto — carrello, prezzi, IVA, coda offline, scontrini,
   fatture, stampa termica — e' identico riga per riga. */

// Config unica iniettata dal server (prezzi + commissioni). Fonte: getConfigVendite() in Code.gs.
var CONFIG = window.__CONFIG__;      // <-- prima: iniettata da Apps Script

// Logo: lo stesso PNG che va sulla fattura, da fattura_logo.gs. Lo si applica
// da qui invece di scriverlo dentro l'attributo src nell'HTML, perché lì
// HtmlService non lo lasciava passare e restava il testo alternativo.
/* ═══════════════════════════════════════════════════════════
   BANDIERINA SCONTRINO

   Verde: i documenti fiscali si emettono come sempre — scontrino Datacash
   per i Privati, fattura elettronica per i Negozi.

   Rosso: la vendita si registra sul foglio e basta, in ENTRAMBI i rami.
   Niente scontrino, niente fattura, nessun numero bruciato. Sui Negozi
   sparisce anche il campo del numero fattura: chiederlo per un documento
   che non verrà emesso serve solo a far sbagliare.

   Lo stato sta in localStorage, come la coda delle vendite e le fatture in
   attesa: le altre due bandierine non persistono niente — Online rispecchia
   la connessione, Backup è un pulsante senza stato — quindi non c'era un
   meccanismo da imitare, e si usa quello di casa.

   Il verde è il valore di partenza: una chiave assente vale "acceso", mai
   "spento". Vale anche se localStorage è inaccessibile.
   ═══════════════════════════════════════════════════════════ */

var FISCALITA_CHIAVE = 'caramelle_fiscalita_attiva';

function fiscalitaAttiva() {
  try { return localStorage.getItem(FISCALITA_CHIAVE) !== 'no'; }
  catch (e) { return true; }
}

function disegnaFiscalitaToggle() {
  var el = document.getElementById('fiscalitaToggle');
  if (!el) return;
  var acceso = fiscalitaAttiva();
  el.className = 'fiscalita-toggle ' + (acceso ? 'attivo' : 'spento');
  // La scritta non cambia: lo stato lo dice il colore. «Fiscalità OFF» sul
  // rosso era una ripetizione, e su una pillola larga un pollice rubava
  // spazio a una parola che si legge già benissimo da sola.
  el.querySelector('.status-text').textContent = 'Fiscalità';
  el.title = acceso
    ? 'Scontrini e fatture vengono emessi. Tocca per sospenderli.'
    : 'FISCALITÀ SOSPESA: le vendite si registrano soltanto. Nessuno scontrino ai privati, nessuna fattura ai negozi. Tocca per riattivarla.';
  el.setAttribute('aria-pressed', acceso ? 'false' : 'true');
  aggiornaCampiFattura();
}

/* Numero e scadenza si chiedono solo se una fattura verrà davvero emessa.
   A fiscalità spenta spariscono entrambi: lasciarli lì, col numero già
   compilato e una scadenza selezionata, è un invito a credere che la fattura
   sia partita.
   La spedizione invece RESTA: quella non è un dato della fattura, entra nei
   totali del registro e va battuta comunque. */
/* Sui Negozi la colonna «Metodo Pagamento» del registro non la decidono i tre
   tasti della cassa — quelli sono nascosti — ma la fattura. Tenerle allineate
   e' tutto il punto: se il documento dice «pagata in contanti alla consegna» e
   il registro dice «Bonifico», fra sei mesi nessuno sa quale delle due e'
   vera. Nessuno dei due valori paga commissioni. */
function metodoRegistroNegozio() {
  var m = typeof metodoFatturaScelto === 'function' ? metodoFatturaScelto() : '';
  return m === 'contanti' ? 'Contanti' : m === 'assegno' ? 'Assegno' : 'Bonifico';
}

function aggiornaCampiFattura() {
  var acceso = fiscalitaAttiva();
  var riga = document.getElementById('rigaNumeroFattura');
  if (riga) riga.style.display = acceso ? 'flex' : 'none';
  // La scadenza serve solo se un bonifico ci sara' davvero: senza fattura
  // (fiscalita' spenta) o con la merce gia' saldata alla consegna (contanti
  // o assegno), lasciarla li' selezionata fa credere che qualcuno debba
  // ancora pagare.
  var pagata = typeof metodoFatturaScelto === 'function' &&
               metodoFatturaScelto() !== 'bonifico';
  var scad = document.getElementById('bloccoScadenza');
  if (scad) scad.style.display = (acceso && !pagata) ? 'block' : 'none';
}

function commutaFiscalita() {
  var nuovo = !fiscalitaAttiva();
  try { localStorage.setItem(FISCALITA_CHIAVE, nuovo ? 'si' : 'no'); } catch (e) {}
  disegnaFiscalitaToggle();
  // I due pagamenti elettronici seguono la bandierina: spenta, il gestionale
  // non guida più né il lettore né il QR e la vendita non aspetta nessuna
  // conferma; riaccesa, riparte da solo se un metodo è già scelto.
  if (window.satispay && window.satispay.fiscalitaCambiata) window.satispay.fiscalitaCambiata();
  if (window.sumup && window.sumup.fiscalitaCambiata) window.sumup.fiscalitaCambiata();
  if (typeof aggiornaPulsanteDinamico === 'function') aggiornaPulsanteDinamico();
  // Nessuna notifica: la pillola cambia colore e scritta sotto il dito, dirlo
  // una seconda volta in una pillola gemella è solo rumore.
}

(function () {
  var avvia = function () {
    var el = document.getElementById('fiscalitaToggle');
    if (!el) return;
    el.addEventListener('click', commutaFiscalita);
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); commutaFiscalita(); }
    });
    disegnaFiscalitaToggle();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avvia);
  else avvia();
})();

var LOGO_B64 = window.__LOGO__ || ""; // <-- prima: iniettata da Apps Script
(function () {
  var metti = function () {
    var img = document.getElementById('logoCaraMelle');
    if (img && LOGO_B64) img.src = 'data:image/png;base64,' + LOGO_B64;
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', metti);
  else metti();
})();
var tipoVendita = "";
var catalogoConfezionati = {};
var metodoPagamentoSelezionato = null;
var modalitaInput = "peso";

var prodottiSelezionati = {
confezionati: [],
sfusi: []
};

var prezziConfezionati = CONFIG.confezionati;   // { Privati:[{nome,prezzo},...], Negozi:[...] }
var prezziKgPrivati    = CONFIG.kg.Privati;
var prezziKgNegozi     = CONFIG.kg.Negozi;
var prezziEttoPrivati  = CONFIG.etto.Privati;
var prezziEttoNegozi   = CONFIG.etto.Negozi;
var COMMISSIONI        = CONFIG.commissioni;
var IVA_PRODOTTO       = CONFIG.iva || {};   // aliquote dal Foglio, per prodotto

// Aliquota di un prodotto. 0 se il Foglio non l'ha data: il totale esce
// visibilmente basso e il server rifiuta la vendita, invece di far passare
// un 10% inventato.
function aliquotaDi(nome) {
  var a = IVA_PRODOTTO[nome];
  return typeof a === 'number' ? a : 0;
}

/* ═══ SPESE DI SPEDIZIONE (solo Negozi) ═══
   Quello che si digita è già l'imponibile della riga in fattura: è il costo
   vero della spedizione, IVA di Packlink compresa, perché quella non si
   detrae. Qui non si scorpora niente, si aggiunge solo l'IVA della merce.
   Il conto lo rifà il server: questo serve al totale sul tablet e alla nota. */
var IVA_SPEDIZIONE = (typeof CONFIG.ivaSpedizione === 'number') ? CONFIG.ivaSpedizione : null;

function spedizioneScelta(aliquotaMerce) {
  var el = document.getElementById('speseSpedizione');
  if (!el || tipoVendita !== 'Negozi') return { imponibile: 0, aliquota: 0, lordo: 0 };
  var v = parseFloat(String(el.value).replace(',', '.'));
  if (isNaN(v) || v <= 0) return { imponibile: 0, aliquota: 0, lordo: 0 };
  var a = IVA_SPEDIZIONE !== null ? IVA_SPEDIZIONE
        : (typeof aliquotaMerce === 'number' ? aliquotaMerce : 10);
  var imp = Math.round(v * 100) / 100;
  return { imponibile: imp, aliquota: a, lordo: Math.round(imp * (1 + a / 100) * 100) / 100 };
}

/* L'aliquota su cui pesa di più il carrello: le spese accessorie seguono
   quella, come l'art. 12 vuole. */
function aliquotaPrevalente(perAliquota) {
  var vinc = null, max = -1;
  Object.keys(perAliquota || {}).forEach(function (a) {
    if (perAliquota[a] > max) { max = perAliquota[a]; vinc = Number(a); }
  });
  return vinc;
}

/* La riga sotto il campo: fa vedere il conto già fatto, così non serve
   moltiplicare a mente né chiedersi se il numero era lordo o netto. */
function aggiornaNotaSpedizione(sped) {
  var nota = document.getElementById('speseSpedizioneNota');
  if (!nota) return;
  // A campo vuoto la nota resta vuota: prima c'era un "quello che hai pagato
  // al corriere" fisso, che occupava una riga per non dire niente. Il conto
  // compare quando c'è un conto da fare.
  if (!sped || sped.imponibile <= 0) {
    nota.textContent = '';
    return;
  }
  var e = function (n) { return n.toFixed(2).replace('.', ','); };
  nota.textContent = 'in fattura: ' + e(sped.imponibile) + ' + IVA ' + sped.aliquota +
                     '% = ' + e(sped.lordo) + ' €';
  nota.style.color = '#b26a00';
}
// Gli sfusi disponibili dipendono dalla fascia, come i confezionati: un
// prodotto senza prezzo al kg per quella fascia non si può battere.
// Prima era una lista sola, presa dai Privati, e in Horeca sarebbe comparso
// anche un prodotto con il solo prezzo al pubblico.
function sfusiDisponibili() {
  var mappa = tipoVendita === "Privati" ? prezziKgPrivati : prezziKgNegozi;
  return Object.keys(mappa || {});
}

function toggleInputMode() {
var toggle = document.getElementById("togglePesoImporto");
modalitaInput = toggle.checked ? "importo" : "peso";
renderSfusoConModalita();
aggiornaTotali();
}

var SistemaOffline = (function() {
/* ═════ DUE DOMANDE CHE SI FANNO A OGNI INVIO ══════════════════════ */

/**
 * La data in cui la vendita e' stata fatta DAVVERO, non quella in cui
 * riesce a partire.
 *
 * Il motore la accetta gia' da sempre (`data.dataOriginale`), ma nessuno
 * gliela mandava: una vendita rimasta in coda e sincronizzata il giorno
 * dopo finiva nel registro col giorno sbagliato, e il report di quella
 * serata non la trovava piu'. La coda porta il timestamp di ogni vendita
 * dal momento in cui e' stata battuta: basta tradurlo.
 *
 * Si usa l'ora locale del tablet, che e' quella del banco: una vendita
 * delle 23:27 resta del suo giorno e non scivola a quello dopo.
 */
function dataItalianaDaTimestamp(iso) {
  if (!iso) return null;
  var d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  var due = function (n) { return (n < 10 ? '0' : '') + n; };
  return due(d.getDate()) + '/' + due(d.getMonth() + 1) + '/' + d.getFullYear();
}

/**
 * Il motore ha detto "non l'ho registrata": si puo' riprovare o e' inutile?
 *
 * Sono due mondi opposti e per mesi il gestionale li ha confusi, buttando
 * via le vendite di tutti e due. Il rifiuto per LUCCHETTO ("sistema
 * occupato") e' temporaneo: il motore non ha nemmeno guardato la vendita,
 * e fra un attimo passa. Il rifiuto per IVA o PREZZO mancante nel Foglio
 * e' definitivo: il motore l'ha archiviato nell'idempotenza, e riprovare
 * restituira' per sempre lo stesso no finche' non si rifa' la vendita da
 * capo con un id nuovo.
 *
 * Il 5 settembre 2026 tre vendite sono sparite proprio cosi': il motore
 * ha risposto "sistema occupato, riprova", il tablet ha letto una risposta
 * riuscita e le ha cancellate dalla coda. Ventiquattro euro e cinquanta
 * spariti senza un errore da nessuna parte.
 */
function rispostaRiprovabile(risposta) {
  if (!risposta || risposta.registrata !== false) return false;
  if (risposta.riprovabile === true) return true;
  // Ripiego per un motore non ancora aggiornato: il rifiuto per lucchetto
  // si riconosce da com'e' fatto.
  var motivo = (risposta.scontrino && risposta.scontrino.errore) || '';
  return String(motivo).indexOf('lock non ottenuto') >= 0;
}

function SistemaOffline() {
this.coda = [];
this.intervalloCoda = null;
this.tentativiInvio = {};
this.venditeNonBackuppate = 0;
this.backupInCorso = false;
this.ultimoBackup = null;
// Quando si e' avvisato l'ultima volta che ci sono vendite non registrate.
// Serve a ripetere l'avviso finche' il problema c'e', invece di dirlo una
// volta sola e lasciare che passi inosservato per cinque ore.
this.ultimoAllarme = 0;

var self = this;
setInterval(function() { self.verificaConnessione(); }, 10000);
setInterval(function() { self.sincronizzaCoda(); }, 30000);
setInterval(function() { self.backupAutomatico(); }, 20 * 60 * 1000);

this.aggiornaIndicatoreConnessione(navigator.onLine);
this.aggiungiPulsanteBackup();

this.caricaCodaLocale();          // recupera eventuali vendite non sincronizzate
this.aggiornaBadgeCoda();
if (navigator.onLine) { this.sincronizzaCoda(); }
}

SistemaOffline.prototype.aggiungiVendita = function(dati) {
var vendita = Object.assign({}, dati, {
id: Date.now() + '_' + Math.random().toString(36).substr(2, 9),
timestamp: new Date().toISOString(),
stato: 'in_attesa',
tentativi: 0
});

this.coda.push(vendita);
this.venditeNonBackuppate++;
this.aggiornaBadgeCoda();

if (this.venditeNonBackuppate >= 2 && !navigator.onLine) {
this.backupSuDrive();
}

if (navigator.onLine) {
this.inviaVendita(vendita);
} else {
this.mostraNotifica('Vendita salvata - sarà inviata quando torna la connessione', 3000, 'warning');
}

return vendita.id;
};

SistemaOffline.prototype.inviaVendita = function(vendita) {
if (vendita.stato === 'inviando') return;

vendita.stato = 'inviando';
vendita.tentativi = (vendita.tentativi || 0) + 1;
this.aggiornaBadgeCoda();

var self = this;
return new Promise(function(resolve, reject) {
var timeout = setTimeout(function() {
vendita.stato = 'errore';
self.aggiornaBadgeCoda();
reject(new Error('Timeout'));
}, 120000);

google.script.run
.withSuccessHandler(function(risposta) {
clearTimeout(timeout);

// RIFIUTO TEMPORANEO: la vendita RESTA in coda e si riprova.
// Il motore risponde educatamente anche quando non ha potuto fare niente
// ("sistema occupato"), e quella per il tablet e' una risposta riuscita:
// senza questo controllo la vendita verrebbe cancellata qui sotto e non
// esisterebbe piu' da nessuna parte. E' il difetto che il 5 settembre 2026
// ha fatto sparire tre vendite durante la fiera.
if (rispostaRiprovabile(risposta)) {
vendita.stato = 'in_attesa';
vendita.fallita = true;
vendita.errore = risposta.messaggio || 'Sistema occupato';
self.aggiornaBadgeCoda();
var attesa = Math.min(5000 * Math.pow(2, Math.max(0, vendita.tentativi - 1)), 60000);
setTimeout(function() { self.inviaVendita(vendita); }, attesa);
self.mostraNotifica('Motore occupato, riprovo tra ' + (attesa/1000) + 's', 2500, 'warning');
resolve(risposta);
return;
}

self.coda = self.coda.filter(function(v) { return v.id !== vendita.id; });
self.aggiornaBadgeCoda();

// VENDITA RIFIUTATA: il motore si e' fermato prima di scrivere qualsiasi cosa —
// manca l'IVA o il prezzo nel Foglio, oppure non ha ottenuto il lock. Niente riga
// nel registro, niente scontrino, niente carta: la vendita non esiste.
//
// Va detto con parole diverse dall'altro avviso, perche' sono due situazioni
// opposte e confonderle e' pericoloso: li' l'incasso e' registrato e manca il
// documento, qui non c'e' proprio niente e i soldi in mano sono senza vendita.
if (risposta && risposta.registrata === false) {
  console.error('Vendita rifiutata:', risposta.messaggio);
  // Il pulsante deve dirlo anche col colore: chi sta al banco guarda quello,
  // non legge il log. Se nel frattempo si e' gia' passati alla vendita dopo,
  // segnalaEsitoVendita se ne accorge dall'id e non fa niente.
  try { segnalaEsitoVendita(vendita.id, false); } catch (eSeg) {}
  try { alert('VENDITA NON REGISTRATA\n\n' + (risposta.messaggio || 'La vendita non e\' stata registrata.') +
              '\n\nNon e\' stato scritto niente nel registro e non e\' stato emesso nessuno scontrino.\n\n' +
              'Sistema il dato mancante nel Foglio e RIFAI la vendita da capo.'); } catch (e) {}
}

// AVVISO FISCALE: vendita salvata ma scontrino non emesso -> l'operatrice deve saperlo.
else if (risposta && risposta.scontrino && risposta.scontrino.success === false && !risposta.scontrino.nonApplicabile) {
console.error('Scontrino NON emesso:', risposta.scontrino.errore);
try { alert('ATTENZIONE — SCONTRINO FISCALE NON EMESSO\n\nLa vendita è stata REGISTRATA ma lo SCONTRINO FISCALE NON è stato emesso.\n\nMotivo: ' + (risposta.scontrino.errore || 'errore') + '\n\nEmetti lo scontrino manualmente / verifica prima di continuare.'); } catch (e) {}
}

// STAMPA SU CARTA: il server manda `stampa` solo per i Privati e solo se lo
// scontrino fiscale è stato davvero emesso. Da qui in poi è tutto in più:
// se la stampantina non c'è, è spenta o si pianta, la vendita è registrata e
// lo scontrino è emesso lo stesso — esce solo un avviso che se ne va da solo.
if (risposta && risposta.stampa && window.stampante) {
  try { window.stampante.stampa(risposta.stampa); } catch (e) { console.error('Stampa scontrino:', e); }
}

// LA CODA DI LAVORO DELLO SCONTRINO: archiviare il PDF su Drive e posare nel
// registro il numero e il link. Roba utile, ma DOPO — e infatti parte qui,
// quando la carta è già uscita e il cliente se n'è andato. Aspettarla
// costava al banco un giro completo a Datacash e sei giri sul Foglio.
//
// Non si aspetta la risposta e non si avvisa nessuno se va storta: lo
// scontrino fiscale è già emesso e all'Agenzia è già arrivato. Quello che si
// perde, nel caso, sono due celle di comodità che si riprendono da Datacash.
if (risposta && risposta.daCompletare && typeof window.__CHIAMA__ === 'function') {
  try {
    window.__CHIAMA__('scontrinoCompleta', [risposta.daCompletare])
      .then(function () {}, function (e) { console.error('Coda scontrino:', e); });
  } catch (e) { console.error('Coda scontrino:', e); }
}

// AVVISO PREZZI: il totale mostrato non coincide con quello registrato dal server.
if (risposta && risposta.avvisoPrezzi) {
console.error('Divergenza prezzi:', risposta.avvisoPrezzi);
try { alert('ATTENZIONE PREZZI\n\nIl totale mostrato (EUR ' + risposta.avvisoPrezzi.mostrato.toFixed(2) + ') NON coincide con quello registrato (EUR ' + risposta.avvisoPrezzi.certificato.toFixed(2) + ').\n\nProbabile listino disallineato tra tablet e server, o prodotto fuori catalogo. Verifica i prezzi.'); } catch (e) {}
}

// FATTURA: l'XML lo salva il server su Drive, nella cartella Fatture, insieme
// al PDF — e il link finisce nella colonna XML del registro. Dal tablet non si
// scarica più niente: la fattura si carica su Aruba dal computer, prendendola
// da Drive, che è dove serve.
//
// La pillola «Scarica» resta, ma solo come rete: compare SE Drive non ha preso
// il file (xmlUrl assente). In quel caso il numero di fattura è già bruciato e
// l'XML esiste solo nella risposta, quindi va messo in salvo subito — è l'unico
// punto del gestionale che potrebbe perdere dati in silenzio, e non lo lasciamo
// scoperto. Nel caso normale il tablet non custodisce nulla.
if (risposta && risposta.fattura) {
  if (risposta.fattura.success) {
    if (!risposta.fattura.xmlUrl) {
      console.error('XML non su Drive:', risposta.fattura.xmlErrore || 'motivo non riportato');
      fatturaInAttesa(risposta.fattura);
      try {
        alert('ATTENZIONE — XML NON SALVATO SU DRIVE\n\n' +
              'La fattura ' + risposta.fattura.numero + ' è stata emessa e il numero è bruciato, ' +
              'ma il file XML non è arrivato nella cartella Fatture.\n\n' +
              'A destra è comparsa la pillola «Scarica»: premila per salvarlo sul tablet, ' +
              'altrimenti quel file non esiste da nessuna parte.');
      } catch (e) {}
    }
    if (typeof caricaNumeroSuggerito === 'function') caricaNumeroSuggerito();
  } else {
    console.error('Fattura non generata:', risposta.fattura.errore);
    try { alert('FATTURA NON GENERATA\n\nLa vendita è registrata, ma il file XML non è stato prodotto.\n\nMotivo: ' + risposta.fattura.errore + '\n\nSi può rigenerare dopo aver sistemato i dati.'); } catch (e) {}
  }
}

self.mostraNotifica(risposta && risposta.registrata === false ? 'Vendita NON registrata' : 'Vendita sincronizzata',
                    risposta && risposta.registrata === false ? 4000 : 2000,
                    risposta && risposta.registrata === false ? 'error' : 'success');
resolve(risposta);
})
.withFailureHandler(function(errore) {
clearTimeout(timeout);
vendita.stato = 'errore';
vendita.errore = errore.toString();
// Marchiata: da qui in poi conta nell'allarme delle vendite non registrate,
// e ci resta finche' non entra davvero nel registro.
vendita.fallita = true;

if (vendita.tentativi < 5) {
var delay = Math.min(5000 * Math.pow(2, vendita.tentativi - 1), 60000);
setTimeout(function() {
vendita.stato = 'in_attesa';
self.inviaVendita(vendita);
}, delay);
self.mostraNotifica('Riprovo tra ' + (delay/1000) + 's...', 2000, 'warning');
} else {
self.mostraNotifica('Errore invio - riproverò più tardi', 3000, 'error');
}
// L'avviso qui sopra dura tre secondi e poi non c'e' piu'. Quello che
// resta a schermo finche' la coda non si svuota e' la pillola rossa.
self.aggiornaAllarme();

self.aggiornaBadgeCoda();
reject(errore);
})
.salvaDati(_venditaDaInviare(vendita));
});
};

/* La copia che parte davvero: come la vendita in coda, piu' il giorno in
   cui e' stata battuta. Si compone al momento dell'invio e non alla
   creazione, cosi' vale anche per le vendite rimaste in coda da prima di
   questa modifica — hanno gia' il timestamp, gli mancava solo la traduzione. */
function _venditaDaInviare(vendita) {
var copia = Object.assign({}, vendita);
if (!copia.dataOriginale) {
var giorno = dataItalianaDaTimestamp(vendita.timestamp);
if (giorno) copia.dataOriginale = giorno;
}
return copia;
}

SistemaOffline.prototype.sincronizzaCoda = function() {
if (!navigator.onLine || this.coda.length === 0) return;

var daInviare = this.coda.filter(function(v) { return v.stato !== 'inviando'; });
var self = this;

daInviare.forEach(function(vendita) {
self.inviaVendita(vendita).catch(function(errore) {
console.error('Errore invio vendita:', errore);
});
});
};

SistemaOffline.prototype.verificaConnessione = function() {
var online = navigator.onLine;
this.aggiornaIndicatoreConnessione(online);

if (online && this.coda.length > 0) {
this.sincronizzaCoda();
}
};

SistemaOffline.prototype.aggiornaIndicatoreConnessione = function(online) {
var indicator = document.getElementById('connectionIndicator');
if (online) {
indicator.className = 'connection-indicator online';
indicator.querySelector('.status-text').textContent = 'Online';
} else {
indicator.className = 'connection-indicator offline';
indicator.querySelector('.status-text').textContent = 'Offline';
}
};

SistemaOffline.prototype.aggiornaBadgeCoda = function() {
this.salvaCodaLocale();   // ogni variazione della coda viene persistita subito
this.aggiornaAllarme();
var backupBtn = document.getElementById('backupButton');
if (backupBtn) {
var testo = this.coda.length > 0 ? 'Backup (' + this.coda.length + ')' : 'Backup';
backupBtn.querySelector('span:first-child').textContent = testo;
}
};

/* ═════ ALLARME: VENDITE NON REGISTRATE ════════════════════════════
   Il 5 settembre 2026 diciotto vendite sono rimaste fuori dal registro per
   cinque ore, e al banco l'unico segnale e' stato un avviso rosso che
   compare dopo il quinto tentativo e sparisce in tre secondi. Simona non
   poteva accorgersene, e infatti non se n'e' accorta.

   Questa pillola non sparisce da sola. Resta finche' l'ultima vendita non
   e' entrata nel registro, e ogni dieci minuti si fa risentire con un
   avviso che va chiuso a mano. Non blocca la vendita — al banco non si
   ferma la fila per un guasto del gestionale — ma diventa impossibile
   lavorare un'ora senza vederla.

   Conta solo le vendite che hanno gia' fallito almeno una volta: una
   vendita appena battuta e' in coda per un istante, e non e' un guasto. */

var ALLARME_RIPETI_MS = 10 * 60 * 1000;

SistemaOffline.prototype.venditeNonRegistrate = function() {
return this.coda.filter(function(v) { return v.fallita; });
};

SistemaOffline.prototype.aggiornaAllarme = function() {
var fallite = this.venditeNonRegistrate();
var contenitore = document.getElementById('venditeNonRegistrate');

if (fallite.length === 0) {
if (contenitore) contenitore.remove();
this.ultimoAllarme = 0;
return;
}

if (!contenitore) {
contenitore = document.createElement('div');
contenitore.id = 'venditeNonRegistrate';
var self = this;
contenitore.addEventListener('click', function() { self.dettaglioAllarme(); });
document.body.appendChild(contenitore);
}

contenitore.textContent = fallite.length === 1
? '1 VENDITA NON REGISTRATA'
: fallite.length + ' VENDITE NON REGISTRATE';

// Il primo avviso e' immediato; poi si ripete finche' il problema c'e'.
var ora = Date.now();
if (ora - this.ultimoAllarme > ALLARME_RIPETI_MS) {
this.ultimoAllarme = ora;
var self2 = this;
setTimeout(function() { self2.dettaglioAllarme(); }, 400);
}
};

SistemaOffline.prototype.dettaglioAllarme = function() {
var fallite = this.venditeNonRegistrate();
if (fallite.length === 0) return;

var totale = 0;
var righe = fallite.map(function(v) {
var importo = Number(v.totaleMostrato) || 0;
totale += importo;
var ora = v.timestamp ? new Date(v.timestamp) : null;
var quando = ora && !isNaN(ora.getTime())
? ('0' + ora.getHours()).slice(-2) + ':' + ('0' + ora.getMinutes()).slice(-2)
: '--:--';
return '  ' + quando + '   EUR ' + importo.toFixed(2) + '   ' + (v.metodoPagamento || '');
});

var motivo = fallite[0].errore || 'motivo non riportato';

try {
alert('VENDITE NON REGISTRATE: ' + fallite.length + '\n\n' +
righe.join('\n') + '\n\n' +
'Totale non registrato: EUR ' + totale.toFixed(2) + '\n\n' +
'Motivo: ' + motivo + '\n\n' +
'Le vendite sono salve sul tablet e il gestionale continua a riprovare da solo. ' +
'NON ribatterle: entrerebbero due volte.\n\n' +
'Premi la pillola blu Backup per metterne subito una copia su Drive.');
} catch (e) {}
};

// Persistenza locale della coda: sopravvive a chiusura/reload della scheda.
SistemaOffline.prototype.salvaCodaLocale = function() {
try { localStorage.setItem('caramelle_coda', JSON.stringify(this.coda)); } catch (e) {}
};

SistemaOffline.prototype.caricaCodaLocale = function() {
try {
var s = localStorage.getItem('caramelle_coda');
this.coda = s ? (JSON.parse(s) || []) : [];
// una vendita rimasta 'inviando' da una sessione interrotta va ri-tentata
this.coda.forEach(function(v) { if (v.stato === 'inviando') v.stato = 'in_attesa'; });
} catch (e) { this.coda = []; }
};

SistemaOffline.prototype.mostraNotifica = function(messaggio, durata, tipo) {
durata = durata || 3000;
tipo = tipo || 'info';
  
var notificheEsistenti = document.querySelectorAll('.offline-notification');
notificheEsistenti.forEach(function(n) { n.remove(); });

var notifica = document.createElement('div');
notifica.className = 'offline-notification ' + tipo;
notifica.textContent = messaggio;

if (messaggio.length > 50) {
notifica.textContent = messaggio.substring(0, 47) + '...';
notifica.title = messaggio;
}

document.body.appendChild(notifica);
notifica.offsetHeight;

setTimeout(function() { notifica.classList.add('show'); }, 10);

setTimeout(function() {
notifica.classList.remove('show');
setTimeout(function() { notifica.remove(); }, 300);
}, durata);
};

SistemaOffline.prototype.backupSuDrive = function() {
if (this.backupInCorso || this.coda.length === 0) return;

this.backupInCorso = true;
this.mostraNotifica('Backup in corso...', 2000, 'info');

var self = this;
google.script.run
.withSuccessHandler(function(risultato) {
if (risultato.success) {
self.venditeNonBackuppate = 0;
self.ultimoBackup = new Date();
self.mostraNotifica('Backup completato', 2000, 'success');
self.aggiornaInfoBackup();
} else {
self.mostraNotifica('Errore backup', 3000, 'error');
}
self.backupInCorso = false;
})
.withFailureHandler(function(errore) {
console.error('Errore backup:', errore);
self.mostraNotifica('Errore backup', 3000, 'error');
self.backupInCorso = false;
})
.salvaBackupDrive({
timestamp: new Date().toISOString(),
dispositivo: navigator.userAgent,
vendite: self.coda
});
};

SistemaOffline.prototype.backupAutomatico = function() {
if (this.coda.length > 0) {
this.backupSuDrive();
}
};

SistemaOffline.prototype.aggiungiPulsanteBackup = function() {
var backupBtn = document.createElement('div');
backupBtn.id = 'backupButton';
backupBtn.className = 'backup-button';
backupBtn.innerHTML = '<span>Backup</span><span id="backupInfo" class="backup-info"></span>';
  
var self = this;
backupBtn.onclick = function() { self.menuBackup(); };

document.body.appendChild(backupBtn);
this.aggiornaInfoBackup();
};

SistemaOffline.prototype.aggiornaInfoBackup = function() {
var info = document.getElementById('backupInfo');
if (info && this.ultimoBackup) {
var minuti = Math.floor((new Date() - this.ultimoBackup) / 60000);
info.textContent = minuti > 0 ? '(' + minuti + 'm fa)' : '(ora)';
}
};

SistemaOffline.prototype.menuBackup = function() {
var menu = document.createElement('div');
menu.className = 'backup-menu';

var content = document.createElement('div');
content.className = 'backup-menu-content';

var h3 = document.createElement('h3');
h3.textContent = 'Gestione Backup';
content.appendChild(h3);

var p1 = document.createElement('p');
p1.textContent = 'Vendite in coda: ' + this.coda.length;
content.appendChild(p1);

if (this.ultimoBackup) {
var p2 = document.createElement('p');
p2.textContent = 'Ultimo backup: ' + this.ultimoBackup.toLocaleTimeString();
content.appendChild(p2);
}

var buttonsDiv = document.createElement('div');
buttonsDiv.className = 'backup-menu-buttons';

var btn1 = document.createElement('button');
btn1.textContent = 'Backup Ora';
btn1.onclick = function() {
sistemaOffline.backupSuDrive();
menu.remove();
};
buttonsDiv.appendChild(btn1);

var btn2 = document.createElement('button');
btn2.textContent = 'Recupera Backup';
btn2.onclick = function() {
sistemaOffline.recuperaBackup();
menu.remove();
};
buttonsDiv.appendChild(btn2);

var btn3 = document.createElement('button');
btn3.textContent = 'Emergenza CSV';
btn3.style.background = '#f44336';
btn3.style.color = 'white';
btn3.onclick = function() {
sistemaOffline.exportEmergenzaCSV();
menu.remove();
};
buttonsDiv.appendChild(btn3);

var btn4 = document.createElement('button');
btn4.textContent = 'Chiudi';
btn4.onclick = function() { menu.remove(); };
buttonsDiv.appendChild(btn4);

content.appendChild(buttonsDiv);
menu.appendChild(content);
document.body.appendChild(menu);
};

SistemaOffline.prototype.recuperaBackup = function() {
if (confirm('Vuoi recuperare l\'ultimo backup? Le vendite recuperate verranno aggiunte alla coda attuale.')) {
this.mostraNotifica('Recupero backup...', 2000, 'info');

var self = this;
google.script.run
.withSuccessHandler(function(risultato) {
if (risultato.success && risultato.data) {
var venditeRecuperate = risultato.data.vendite || [];
venditeRecuperate.forEach(function(v) {
if (!self.coda.find(function(esistente) { return esistente.id === v.id; })) {
self.coda.push(v);
}
});
self.aggiornaBadgeCoda();
self.mostraNotifica('Recuperate ' + venditeRecuperate.length + ' vendite', 3000, 'success');
} else {
self.mostraNotifica('Nessun backup trovato', 3000, 'warning');
}
})
.withFailureHandler(function(errore) {
console.error('Errore recupero:', errore);
self.mostraNotifica('Errore recupero backup', 3000, 'error');
})
.recuperaUltimoBackup();
}
};

SistemaOffline.prototype.exportEmergenzaCSV = function() {
if (this.coda.length === 0) {
this.mostraNotifica('Nessuna vendita da esportare', 2000, 'warning');
return;
}

var csv = "Data,Ora,Evento,Cliente,Confezionati,Sfuso,Pagamento,Stato\n";

this.coda.forEach(function(v) {
  var data = new Date(v.timestamp).toLocaleDateString('it-IT');
  var ora = new Date(v.timestamp).toLocaleTimeString('it-IT');
  var evento = v.nomeEvento || '';
  var confezionati = v.confezionati ? v.confezionati.join(' | ') : '';
  var sfusi = v.sfuso ? v.sfuso.map(function(s) { return s.nome + ' ' + s.grammi + 'g'; }).join(' | ') : '';
  csv += data + ',' + ora + ',"' + evento + '","' + v.cliente + '","' + confezionati + '","' + sfusi + '","' + (v.metodoPagamento || '') + '","' + v.stato + '"\n';
});

var ora = new Date().toISOString()
.replace('T', '_')
.replace(/:/g, '-')
.slice(0, 16);

var blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
var link = document.createElement('a');
link.href = URL.createObjectURL(blob);
link.download = 'vendite_emergenza_' + ora + '.csv';
link.click();

this.mostraNotifica('Esportate ' + this.coda.length + ' vendite in CSV', 3000, 'success');
};

return SistemaOffline;
})();

var sistemaOffline;

function iniziaVendita(tipo) {
if (tipo === "Privati") {
iniziaSelezioneProdotti(tipo);
} else {
tipoVendita = tipo;
document.getElementById("sceltaTipoVendita").classList.add("hidden");
document.getElementById("paginaGestionale").classList.remove("hidden");

preparaSchermataVendita();
catalogoConfezionati = prezziConfezionati[tipo];
renderConfezionati();
renderSfuso();
}
}

/* Prepara la schermata di vendita. Serve una funzione sola perché ci si
   arriva da due strade: i Privati passano dalla selezione prodotti, i
   Negozi ci vanno dritti da iniziaVendita. Tenere le due copie allineate
   a mano non ha funzionato: il blocco fattura non compariva sui Negozi. */
function preparaSchermataVendita() {
  // L'etichetta a schermo è "Horeca", il valore interno resta "Negozi":
  // quella stringa è anche il nome del foglio su cui si scrivono le vendite.
  var etichetta = tipoVendita === "Negozi" ? "Horeca" : tipoVendita;
  document.getElementById("titoloVendita").innerText = "Registrazione Vendite (" + etichetta + ")";
  document.getElementById("opzioniCondivisione").style.display = tipoVendita === "Negozi" ? "none" : "block";
  document.getElementById("datiNegozio").style.display = tipoVendita === "Negozi" ? "block" : "none";
  document.getElementById("cliente").placeholder = tipoVendita === "Negozi"
    ? "Nome del negozio" : "Nome / Cognome (opzionale)";
  // Sui Negozi il metodo non si sceglie coi tasti della cassa: lo si prende
  // dalla fattura (bonifico, oppure contanti alla consegna). Lo si fissa
  // invece di nasconderlo e basta, così la colonna "Metodo Pagamento" del
  // registro resta vera invece di restare vuota. Né Bonifico né Contanti
  // sono nella tabella commissioni, quindi la commissione è 0.
  var gruppo = document.getElementById("gruppoPagamento");
  if (gruppo) gruppo.style.display = tipoVendita === "Negozi" ? "none" : "block";
  if (tipoVendita === "Negozi") {
    metodoPagamentoSelezionato = metodoRegistroNegozio();
    document.getElementById("sezioneContanti").style.display = "none";
  } else {
    /* Sui Privati il metodo lo deve scegliere chi sta in cassa, e si parte da
       niente. Prima qui non si azzerava: tornando da una vendita Horeca il
       metodo restava "Bonifico" e il tasto era verde senza che nessuno avesse
       toccato un pagamento. Con la scelta nuova sarebbe potuto restare
       "Contanti", che e' peggio — si apriva anche il calcolo del resto, su un
       metodo che nessuno aveva scelto. */
    metodoPagamentoSelezionato = null;
  }

  if (tipoVendita === "Negozi") { caricaElencoNegozi(); caricaNumeroSuggerito(); }
  // Il campo del numero segue la bandierina anche all'apertura, non solo al tocco.
  if (typeof aggiornaCampiFattura === 'function') aggiornaCampiFattura();
}

function iniziaSelezioneProdotti(tipo) {
tipoVendita = tipo;

document.getElementById("sceltaTipoVendita").classList.add("hidden");
document.getElementById("selezioneProdotti").classList.remove("hidden");

document.getElementById("campoNomeEvento").style.display = "block";

var nomeEventoSalvato = sessionStorage.getItem('nomeEvento');
if (nomeEventoSalvato) {
document.getElementById("nomeEvento").value = nomeEventoSalvato;
}

var prodottiSalvati = sessionStorage.getItem('prodottiSelezionati');
if (prodottiSalvati) {
prodottiSelezionati = JSON.parse(prodottiSalvati);
}

document.getElementById("titoloSelezione").innerHTML = "Seleziona Prodotti Disponibili Oggi";

catalogoConfezionati = prezziConfezionati[tipo];
renderSelezioneProdotti();
}

function renderSelezioneProdotti() {
var contenitoreConf = document.getElementById("selezione-confezionati");
var contenitoreSfusi = document.getElementById("selezione-sfusi");

contenitoreConf.innerHTML = "";
catalogoConfezionati.forEach(function(p, i) {
var item = document.createElement("div");
item.className = "product-selector";
if (prodottiSelezionati.confezionati.includes(p.nome)) {
item.classList.add('selected');
}
item.onclick = function() { toggleProdottoConfezionato(i, p.nome); };

var prezzoText = tipoVendita === "Privati" ?
'€' + p.prezzo.toFixed(2) :
'€' + p.prezzo.toFixed(2) + ' (+IVA)';

item.innerHTML = '<div class="product-selector-name">' + p.nome + '</div><div class="product-selector-price">' + prezzoText + '</div>';

contenitoreConf.appendChild(item);
});

contenitoreSfusi.innerHTML = "";
sfusiDisponibili().forEach(function(nome, i) {
var prezzoKg = tipoVendita === "Privati" ? prezziKgPrivati[nome] : prezziKgNegozi[nome];
var item = document.createElement("div");
item.className = "sfuso-selector";
if (prodottiSelezionati.sfusi.includes(nome)) {
item.classList.add('selected');
}
item.onclick = function() { toggleProdottoSfuso(i, nome); };

var prezzoText = tipoVendita === "Privati" ?
'€' + prezzoKg + '/kg' :
'€' + prezzoKg + '/kg (+IVA)';

item.innerHTML = '<div class="sfuso-selector-name">' + nome + '</div><div class="sfuso-selector-price">' + prezzoText + '</div>';

contenitoreSfusi.appendChild(item);
});

aggiornaContatoreProdotti();
}

function toggleProdottoConfezionato(index, nome) {
var items = document.querySelectorAll('#selezione-confezionati .product-selector');
var item = items[index];

if (prodottiSelezionati.confezionati.includes(nome)) {
prodottiSelezionati.confezionati = prodottiSelezionati.confezionati.filter(function(p) { return p !== nome; });
item.classList.remove('selected');
} else {
prodottiSelezionati.confezionati.push(nome);
item.classList.add('selected');
}

aggiornaContatoreProdotti();
}

function toggleProdottoSfuso(index, nome) {
var items = document.querySelectorAll('#selezione-sfusi .sfuso-selector');
var item = items[index];

if (prodottiSelezionati.sfusi.includes(nome)) {
prodottiSelezionati.sfusi = prodottiSelezionati.sfusi.filter(function(p) { return p !== nome; });
item.classList.remove('selected');
} else {
prodottiSelezionati.sfusi.push(nome);
item.classList.add('selected');
}

aggiornaContatoreProdotti();
}

function aggiornaContatoreProdotti() {
var totale = prodottiSelezionati.confezionati.length + prodottiSelezionati.sfusi.length;
var contatore = document.getElementById("contatoreProdotti");
var btnConferma = document.getElementById("btnConfermaSelez");

if (totale === 0) {
contatore.textContent = "Nessun prodotto selezionato";
btnConferma.disabled = true;
btnConferma.style.background = "#999";
} else {
contatore.textContent = totale + ' prodott' + (totale === 1 ? 'o' : 'i') + ' selezionat' + (totale === 1 ? 'o' : 'i');
btnConferma.disabled = false;
btnConferma.style.background = "#1a1a1a";
}
}

function tornaATipoVendita() {
document.getElementById("selezioneProdotti").classList.add("hidden");
document.getElementById("sceltaTipoVendita").classList.remove("hidden");

prodottiSelezionati = { confezionati: [], sfusi: [] };
document.getElementById("nomeEvento").value = "";
sessionStorage.removeItem('nomeEvento');
sessionStorage.removeItem('prodottiSelezionati');
}

function confermaSelezioneProdotti() {
if (prodottiSelezionati.confezionati.length === 0 && prodottiSelezionati.sfusi.length === 0) {
return;
}

var nomeEvento = document.getElementById("nomeEvento").value.trim();
if (nomeEvento) {
sessionStorage.setItem('nomeEvento', nomeEvento);
} else {
sessionStorage.removeItem('nomeEvento');
}

sessionStorage.setItem('prodottiSelezionati', JSON.stringify(prodottiSelezionati));

document.getElementById("selezioneProdotti").classList.add("hidden");
document.getElementById("paginaGestionale").classList.remove("hidden");

preparaSchermataVendita();

catalogoConfezionati = prezziConfezionati[tipoVendita].filter(function(p) {
return prodottiSelezionati.confezionati.includes(p.nome);
});

renderConfezionati();

var sezioneSfusi = document.querySelector('#paginaGestionale .product-section:has(.accordion)');
if (prodottiSelezionati.sfusi.length > 0) {
sezioneSfusi.style.display = "block";
renderSfusoFiltrato();
} else {
sezioneSfusi.style.display = "none";
}

setTimeout(function() {
window.scrollTo({ top: 0, behavior: 'smooth' });
}, 100);
}

function renderSfusoFiltrato() {
var contenitore = document.getElementById("prodotti-sfuso");
contenitore.innerHTML = "";

var sfusiFiltrati = sfusiDisponibili().filter(function(nome) {
return prodottiSelezionati.sfusi.includes(nome);
});

sfusiFiltrati.forEach(function(nome, i) {
var item = document.createElement("div");
item.className = "sfuso-item";

item.onclick = function(e) {
if (e.target.classList.contains('sfuso-input')) return;
var input = item.querySelector('.sfuso-input');
input.focus();
};

var placeholder = modalitaInput === "peso" ? "grammi" : "€";
var inputId = "sfuso_" + i;

item.innerHTML = '<div class="sfuso-name-price"><div class="sfuso-name">' + nome + '</div></div><div class="sfuso-input-container"><div class="sfuso-calculated" id="' + inputId + '_calc"></div><input type="text" inputmode="decimal" pattern="[0-9]*" enterkeyhint="done" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" class="sfuso-input" id="' + inputId + '" value="" data-nome="' + nome + '" data-sfuso="true" placeholder="' + placeholder + '"></div>';

contenitore.appendChild(item);
  
var inputElement = document.getElementById(inputId);
inputElement.addEventListener('input', function() { validaNumeroEAggiorna(this); });
inputElement.addEventListener('keydown', function(e) {
if (e.key === 'Enter') {
e.preventDefault();
this.blur();
}
});
});
}

function renderSfusoConModalita() {
var inputs = document.querySelectorAll("[id^='sfuso_']");

inputs.forEach(function(input) {
if (input.id.endsWith('_calc')) return;
if (!input.classList || !input.classList.contains('sfuso-input')) return;

var placeholder = modalitaInput === "peso" ? "grammi" : "€";
input.placeholder = placeholder;
input.value = "";
var parent = input.closest('.sfuso-item');
if (parent) {
parent.classList.remove('selected');
}

var calcDisplay = document.getElementById(input.id + '_calc');
if (calcDisplay) {
calcDisplay.textContent = '';
}
});
}

function tornaIndietro() {
if (tipoVendita === "Privati") {
document.getElementById("paginaGestionale").classList.add("hidden");
document.getElementById("selezioneProdotti").classList.remove("hidden");

document.getElementById("campoNomeEvento").style.display = "none";

setTimeout(function() {
window.scrollTo({ top: 0, behavior: 'smooth' });
}, 100);
} else {
document.getElementById("paginaGestionale").classList.add("hidden");
document.getElementById("sceltaTipoVendita").classList.remove("hidden");
// Niente da riaccendere: il vecchio titolo "Confetteria di Valle / Sistema di
// Gestione Vendite" è nascosto via CSS da quando c'è il logo. Qui c'era un
// display:block che vinceva sul CSS e lo faceva ricomparire sopra al logo,
// ma solo tornando da Horeca — dai Privati si passa da un'altra funzione.
}

resetForm();
}

function resetForm() {
document.querySelectorAll("input").forEach(function(input) {
if (input.type === "checkbox") {
input.checked = false;
} else {
input.value = "";
}
});
document.querySelectorAll(".quantity-display").forEach(function(display) {
display.textContent = "0";
display.classList.remove("selected");
});
document.querySelectorAll(".quantity-minus").forEach(function(btn) {
btn.classList.remove("visible");
});
document.querySelectorAll(".product-clickable").forEach(function(btn) {
btn.classList.remove("selected");
});
document.querySelectorAll(".sfuso-item").forEach(function(item) {
item.classList.remove("selected");
});
aggiornaTotali();
calcolaResto();

// Pagamento della fattura di nuovo su Bonifico, scadenza Immediata. Restava
// l'ultimo scelto: dopo una fattura con assegno, quella dopo — a un negozio
// che paga col bonifico — sarebbe uscita «gia' pagata con assegno», senza
// IBAN, se nessuno ripremeva il tasto. Va fatto PRIMA della riga sotto, che
// dal metodo della fattura ricava quello del registro.
if (typeof window.azzeraPagamentoNegozio === 'function') window.azzeraPagamentoNegozio();
metodoPagamentoSelezionato = tipoVendita === "Negozi" ? metodoRegistroNegozio() : null;
document.getElementById("btnContanti").classList.remove('selected');
document.getElementById("btnSatispay").classList.remove('selected');
document.getElementById("btnSumUp").classList.remove('selected');
toggleCalcoloResto();

// Blocco negozio: i campi li ha gia' svuotati il ciclo sugli input qui sopra,
// ma la riga verde e il modulo del negozio nuovo restano a schermo, e —
// soprattutto — l'anagrafica resta in memoria. Va azzerata anche quella, se no
// la vendita successiva parte col negozio precedente gia' agganciato.
if (typeof window.azzeraNegozio === 'function') window.azzeraNegozio();
// Il ciclo sugli input ha svuotato anche la data di consegna: torna a oggi.
// Una data di ieri che resta appiccicata alla vendita dopo e' una fattura
// con la data sbagliata.
if (typeof window.preparaDataConsegna === 'function') window.preparaDataConsegna();

// Satispay torna a riposo e lo schermo del cliente al marchio: se resta
// acceso il "PAGATO" della vendita precedente, il cliente dopo lo legge
// come suo.
if (window.satispay) window.satispay.aRiposo();
if (window.sumup) window.sumup.aRiposo();
}

function renderConfezionati() {
var contenitore = document.getElementById("prodotti-confezionati");
contenitore.innerHTML = "";

catalogoConfezionati.forEach(function(p, i) {
var item = document.createElement("div");
item.className = "product-item";

item.innerHTML = '<button class="product-clickable" id="conf_' + i + '_btn"><div class="product-name">' + p.nome + '</div></button><div class="quantity-section"><div class="quantity-display" id="conf_' + i + '_display">0</div><div class="quantity-minus" id="conf_' + i + '_minus">−</div></div><input type="hidden" id="conf_' + i + '" data-nome="' + p.nome + '" data-prezzo="' + p.prezzo + '" value="0">';

contenitore.appendChild(item);
  
var btnConf = document.getElementById('conf_' + i + '_btn');
btnConf.addEventListener('click', function() {
if (clickDaSaltare(this)) return;
aggiungiProdotto('conf_' + i);
});
abilitaTenutoPremuto(btnConf, function () { aggiungiProdotto('conf_' + i); });

var minusConf = document.getElementById('conf_' + i + '_minus');
minusConf.addEventListener('click', function() {
if (clickDaSaltare(this)) return;
rimuoviProdotto('conf_' + i);
});
abilitaTenutoPremuto(minusConf, function () { rimuoviProdotto('conf_' + i); });
});
}

function renderSfuso() {
var contenitore = document.getElementById("prodotti-sfuso");
contenitore.innerHTML = "";

sfusiDisponibili().forEach(function(nome, i) {
var item = document.createElement("div");
item.className = "sfuso-item";

item.onclick = function(e) {
if (e.target.classList.contains('sfuso-input')) return;
var input = item.querySelector('.sfuso-input');
input.focus();
};

var placeholder = modalitaInput === "peso" ? "grammi" : "€";

item.innerHTML = '<div class="sfuso-name-price"><div class="sfuso-name">' + nome + '</div></div><div class="sfuso-input-container"><div class="sfuso-calculated" id="sfuso_' + i + '_calc"></div><input type="text" inputmode="decimal" pattern="[0-9]*" enterkeyhint="done" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" class="sfuso-input" id="sfuso_' + i + '" value="" data-nome="' + nome + '" data-sfuso="true" placeholder="' + placeholder + '"></div>';

contenitore.appendChild(item);
  
var inputElement = document.getElementById('sfuso_' + i);
inputElement.addEventListener('input', function() { validaNumeroEAggiorna(this); });
inputElement.addEventListener('keydown', function(e) {
if (e.key === 'Enter') {
e.preventDefault();
this.blur();
}
});
});
}

/* ═══════════════════════════════════════════════════════════
   TENUTO PREMUTO — solo sui NEGOZI

   Ai mercati si vende un pezzo per volta e il tocco singolo basta. Ai negozi
   invece si caricano venti confezioni dello stesso prodotto, e venti tocchi
   sono venti occasioni di sbagliare il conto. Tenendo premuto il numero sale
   da solo.

   Attivo SOLO con tipoVendita === "Negozi": ai mercati un dito appoggiato un
   attimo di troppo aggiungerebbe merce che nessuno ha comprato, e lì lo
   scontrino è fiscale.

   La partenza è ritardata di 450ms: sotto quella soglia resta un tocco
   normale. Poi accelera — prima lento, per fermarsi sui numeri piccoli, poi
   più svelto quando è chiaro che se ne vogliono tanti.
   ═══════════════════════════════════════════════════════════ */
function abilitaTenutoPremuto(bottone, azione) {
  if (!bottone) return;

  var timerAvvio = null, timerRipeti = null, ripetizioni = 0;

  function passo() {
    ripetizioni++;
    azione();
    // 250ms per i primi quattro, poi 120, poi 60: si può ancora fermarsi
    // sul numero giusto, ma arrivare a venti non è una penitenza.
    var attesa = ripetizioni < 4 ? 250 : (ripetizioni < 12 ? 120 : 60);
    timerRipeti = setTimeout(passo, attesa);
  }

  function avvia(e) {
    if (tipoVendita !== "Negozi") return;
    if (e.button !== undefined && e.button !== 0) return;   // solo tasto sinistro
    ferma();
    timerAvvio = setTimeout(function () { passo(); }, 450);
  }

  function ferma() {
    if (timerAvvio)  { clearTimeout(timerAvvio);  timerAvvio  = null; }
    if (timerRipeti) { clearTimeout(timerRipeti); timerRipeti = null; }
  }

  function rilascia() {
    var haRipetuto = ripetizioni > 0;
    ferma();
    ripetizioni = 0;
    // Dopo il rilascio il browser manda comunque un click: se il numero è già
    // salito da solo, quel click aggiungerebbe un pezzo di troppo. Si segna il
    // bottone e il gestore del click lo salta una volta.
    if (haRipetuto) bottone.dataset.saltaClick = '1';
  }

  if (window.PointerEvent) {
    bottone.addEventListener('pointerdown', avvia);
    bottone.addEventListener('pointerup', rilascia);
    bottone.addEventListener('pointerleave', rilascia);
    bottone.addEventListener('pointercancel', rilascia);
  } else {
    bottone.addEventListener('touchstart', avvia, { passive: true });
    bottone.addEventListener('touchend', rilascia);
    bottone.addEventListener('touchcancel', rilascia);
    bottone.addEventListener('mousedown', avvia);
    bottone.addEventListener('mouseup', rilascia);
    bottone.addEventListener('mouseleave', rilascia);
  }
  // Su iPad il dito fermo apre la lente di ingrandimento e il menù di copia:
  // qui darebbe fastidio e basta.
  bottone.addEventListener('contextmenu', function (e) { e.preventDefault(); });
}

/* true se questo click va ignorato perché è la coda di un tenuto premuto. */
function clickDaSaltare(bottone) {
  if (bottone && bottone.dataset.saltaClick === '1') {
    delete bottone.dataset.saltaClick;
    return true;
  }
  return false;
}

function aggiungiProdotto(id) {
var input = document.getElementById(id);
var display = document.getElementById(id + "_display");
var minusBtn = document.getElementById(id + "_minus");
var productBtn = document.getElementById(id + "_btn");

var currentValue = parseInt(input.value) || 0;
var newValue = currentValue + 1;

input.value = newValue;
display.textContent = newValue;

productBtn.classList.add('selected');
display.classList.add('selected');

productBtn.blur();

if (newValue > 0) {
minusBtn.classList.add('visible');
}

aggiornaTotali();
}

function rimuoviProdotto(id) {
var input = document.getElementById(id);
var display = document.getElementById(id + "_display");
var minusBtn = document.getElementById(id + "_minus");
var productBtn = document.getElementById(id + "_btn");

var currentValue = parseInt(input.value) || 0;
var newValue = Math.max(0, currentValue - 1);

input.value = newValue;
display.textContent = newValue;

if (newValue === 0) {
minusBtn.classList.remove('visible');
productBtn.classList.remove('selected');
display.classList.remove('selected');
}

aggiornaTotali();
}

function aggiornaTotali() {
// Prima di ogni conto: un importo personalizzato senza prodotti non deve
// sopravvivere al carrello per cui era stato scritto.
svuotaImportoSeCarrelloVuoto();

var totaleCalcolato = 0;
var perAliquota = {};                      // stesso conteggio che fa il server
function sommaAliq(nome, importo) {
  var a = aliquotaDi(nome);
  perAliquota[a] = (perAliquota[a] || 0) + importo;
}

document.querySelectorAll("[id^='conf_']").forEach(function(input) {
if (input.type === "hidden") {
var qty = parseInt(input.value) || 0;
var prezzo = parseFloat(input.dataset.prezzo);
totaleCalcolato += qty * prezzo;
if (qty > 0) sommaAliq(input.dataset.nome, qty * prezzo);
}
});

document.querySelectorAll("[id^='sfuso_']").forEach(function(input) {
if (input.id.endsWith('_calc')) return;
if (!input.classList || !input.classList.contains('sfuso-input')) return;

var valore = parseFloat(input.value);
var sfusoItem = input.closest('.sfuso-item');
var calcDisplay = document.getElementById(input.id + '_calc');

if (!isNaN(valore) && valore > 0) {
sfusoItem.classList.add('selected');

var nome = input.dataset.nome;
var prezzoKg = tipoVendita === "Privati" ? prezziKgPrivati[nome] : prezziKgNegozi[nome];

var prezzo = 0;
var grammiEffettivi = 0;

// Il prezzo all'etto della fascia in corso. Se la cella del Foglio è vuota
// non c'è nessun ripiego: prima il server ne inventava uno (7 o 4,30) e il
// tablet no, così i due totali divergevano. Ora nessuno dei due inventa e la
// vendita si ferma, con scritto quale cella riempire.
var prezzoEtto = (tipoVendita === "Privati" ? prezziEttoPrivati : prezziEttoNegozi)[nome];
var ettoBuono  = typeof prezzoEtto === 'number' && isFinite(prezzoEtto) && prezzoEtto > 0;
var kgBuono    = typeof prezzoKg   === 'number' && isFinite(prezzoKg)   && prezzoKg   > 0;

if (modalitaInput === "peso") {
grammiEffettivi = valore;

if (grammiEffettivi >= 1000) {
prezzo = kgBuono ? (grammiEffettivi / 1000) * prezzoKg : 0;
} else {
prezzo = ettoBuono ? (grammiEffettivi / 100) * prezzoEtto : 0;
}

if (calcDisplay) {
calcDisplay.textContent = (grammiEffettivi >= 1000 ? kgBuono : ettoBuono)
  ? '' : 'prezzo mancante nel Foglio';
}

} else {
prezzo = valore;

if (kgBuono && prezzo >= prezzoKg) {
grammiEffettivi = (prezzo / prezzoKg) * 1000;
} else if (ettoBuono) {
grammiEffettivi = (prezzo / prezzoEtto) * 100;
} else {
grammiEffettivi = 0;
}

if (calcDisplay) {
if (!kgBuono && !ettoBuono) {
calcDisplay.textContent = 'prezzo mancante nel Foglio';
} else if (grammiEffettivi >= 1000) {
calcDisplay.textContent = (grammiEffettivi / 1000).toFixed(2) + 'kg';
} else {
calcDisplay.textContent = Math.round(grammiEffettivi) + 'g';
}
}
}

totaleCalcolato += prezzo;
sommaAliq(nome, prezzo);
} else {
sfusoItem.classList.remove('selected');
if (calcDisplay) {
calcDisplay.textContent = '';
}
}
});

var importoPersonalizzato = parseFloat(document.getElementById("personalizzato").value);
var totaleCalcolatoElement = document.getElementById("totaleCalcolato");
var totaleCustomLabelElement = document.getElementById("totaleCustomLabel");
var totaleElement = document.getElementById("totale");

var totaleFinale;

// Lordo sommando ogni aliquota per conto suo: per i Negozi il listino è
// al netto, per i Privati è già IVA inclusa.
var lordoCalcolato = 0;
Object.keys(perAliquota).forEach(function (a) {
  lordoCalcolato += tipoVendita === "Privati"
    ? perAliquota[a]
    : perAliquota[a] * (1 + Number(a) / 100);
});

// La spedizione si somma DOPO l'importo personalizzato, non dentro: lo
// sconto lo si fa sui confetti, non sul corriere.
var sped = spedizioneScelta(aliquotaPrevalente(perAliquota));
aggiornaNotaSpedizione(sped);

if (!isNaN(importoPersonalizzato) && importoPersonalizzato > 0) {
var calcolatoConIva = lordoCalcolato + sped.lordo;

totaleCalcolatoElement.textContent = '€' + calcolatoConIva.toFixed(2).replace('.', ',');
totaleCalcolatoElement.classList.remove('hidden');
totaleCustomLabelElement.classList.remove('hidden');

totaleFinale = importoPersonalizzato + sped.lordo;
} else {
totaleCalcolatoElement.classList.add('hidden');
totaleCustomLabelElement.classList.add('hidden');

totaleFinale = lordoCalcolato + sped.lordo;
}

totaleElement.textContent = '€' + totaleFinale.toFixed(2).replace('.', ',');

calcolaResto();
aggiornaPulsanteDinamico();
aggiornaPagamentoDisponibile();

// Satispay: il totale e' cambiato, e il QR sullo schermo del cliente deve
// inseguirlo. Aspetta un attimo prima di rifarlo — mentre si battono tre
// prodotti questo punto passa tre volte.
if (window.satispay) window.satispay.totaleCambiato();
if (window.sumup) window.sumup.totaleCambiato();
}

function validaNumeroEAggiorna(input) {
var value = input.value;
value = value.replace(/[^0-9.]/g, '');

var parts = value.split('.');
if (parts.length > 2) {
value = parts[0] + '.' + parts.slice(1).join('');
}

input.value = value;
aggiornaTotali();
}

function validaNumeroPersonalizzato(input) {
var value = input.value;
value = value.replace(/[^0-9.]/g, '');

var parts = value.split('.');
if (parts.length > 2) {
value = parts[0] + '.' + parts.slice(1).join('');
}

input.value = value;
aggiornaTotali();
}

function validaNumeroBanconota(input) {
var value = input.value;
value = value.replace(/[^0-9.]/g, '');

var parts = value.split('.');
if (parts.length > 2) {
value = parts[0] + '.' + parts.slice(1).join('');
}

input.value = value;
calcolaResto();
}

function validaTelefono(input) {
var value = input.value;
value = value.replace(/[^0-9+() -]/g, '');
input.value = value;
  
var soloNumeri = value.replace(/[^0-9]/g, '');
var whatsappCheckbox = document.getElementById("whatsapp");
  
if (soloNumeri.length >= 9) {
whatsappCheckbox.checked = true;
} else {
whatsappCheckbox.checked = false;
}
  
aggiornaPulsanteDinamico();
}

/**
 * C'e' qualcosa nel carrello?
 *
 * La stessa domanda la facevano in tre punti diversi, ognuno con la sua
 * copia del controllo: il pulsante dinamico, l'invio della vendita e ora
 * anche i pulsanti di pagamento. Tre copie della stessa regola sono tre
 * occasioni perche' una prenda una strada sua — e questa e' la regola che
 * decide se una vendita esiste. Adesso e' scritta una volta.
 */
function ciSonoProdotti() {
var trovato = false;

document.querySelectorAll("[id^='conf_']").forEach(function(input) {
if (input.type === "hidden" && (parseInt(input.value) || 0) > 0) trovato = true;
});

document.querySelectorAll("[id^='sfuso_']").forEach(function(input) {
if (input.id.endsWith('_calc')) return;
if (!input.classList || !input.classList.contains('sfuso-input')) return;
var valore = parseFloat(input.value);
if (!isNaN(valore) && valore > 0) trovato = true;
});

return trovato;
}

/**
 * Accende o spegne i pulsanti di pagamento secondo il carrello.
 *
 * E se il carrello si svuota con un metodo gia' scelto, quel metodo si
 * toglie: se no resterebbe selezionato un pagamento per una vendita che
 * non esiste piu', e sarebbe l'unica cosa a schermo a dire il falso.
 */
/** La pillola rossa che dice cosa manca. Una sola frase, un solo posto. */
function avvisaProdottiMancanti() {
if (window.sistemaOffline) sistemaOffline.mostraNotifica('Seleziona i prodotti', 2500, 'error');
}

/**
 * Il carrello si e' svuotato con un importo personalizzato gia' scritto:
 * quell'importo si cancella.
 *
 * Un importo senza prodotti non e' un dato incompleto, e' un dato falso:
 * resterebbe a schermo come totale di una vendita che non esiste, e al
 * primo prodotto battuto lo scavalcherebbe senza che nessuno se ne accorga.
 * Sta in cima ad aggiornaTotali perche' il conto va rifatto DOPO averlo
 * tolto, non prima.
 */
function svuotaImportoSeCarrelloVuoto() {
var campo = document.getElementById("personalizzato");
if (!campo || campo.value === '') return;
if (ciSonoProdotti()) return;
campo.value = '';
avvisaProdottiMancanti();
}

/**
 * Accende o spegne quello che non ha senso senza prodotti: i tre pulsanti
 * del pagamento e il campo dell'importo personalizzato.
 *
 * E se il carrello si svuota con un metodo gia' scelto, quel metodo si
 * toglie: se no resterebbe selezionato un pagamento per una vendita che
 * non esiste piu', e sarebbe l'unica cosa a schermo a dire il falso.
 */
function aggiornaPagamentoDisponibile() {
var ok = ciSonoProdotti();

var gruppo = document.getElementById("gruppoPagamento");
if (gruppo) {
if (ok) gruppo.classList.remove('spento');
else gruppo.classList.add('spento');
}

// Il campo resta toccabile apposta: cosi' si puo' rispondere con la
// pillola invece di lasciare un campo morto che non dice perche'.
var campo = document.getElementById("personalizzato");
if (campo) {
campo.readOnly = !ok;
if (ok) campo.classList.remove('spento');
else campo.classList.add('spento');
}

if (!ok && metodoPagamentoSelezionato && tipoVendita !== "Negozi") {
togglePagamento(metodoPagamentoSelezionato);
}
}

function togglePagamento(metodo) {
// Senza prodotti non si sceglie un pagamento. Togliere quello gia' scelto
// invece si puo' sempre: quella e' una correzione, non una scelta nuova.
if (metodoPagamentoSelezionato !== metodo && !ciSonoProdotti()) {
avvisaProdottiMancanti();
return;
}

// Cambiare metodo con un incasso gia' ricevuto vuol dire dichiarare che ha
// pagato in un altro modo, e i soldi arrivati restano senza vendita. Si
// chiede. Non vale per il metodo che ha appena incassato: rideselezionarlo
// e' il gesto normale per annullare, e lo gestisce il modulo.
if (metodoPagamentoSelezionato !== metodo &&
    !confermaPerditaIncasso('Stai scegliendo un altro metodo di pagamento')) {
  return;
}

var btnId = 'btn' + metodo.replace(' ', '');
var button = document.getElementById(btnId);

document.getElementById("btnContanti").classList.remove('selected');
document.getElementById("btnSatispay").classList.remove('selected');
document.getElementById("btnSumUp").classList.remove('selected');

if (metodoPagamentoSelezionato === metodo) {
metodoPagamentoSelezionato = null;
} else {
metodoPagamentoSelezionato = metodo;
button.classList.add('selected');
}

toggleCalcoloResto();
// Satispay: scegliendolo il QR parte da solo, lasciandolo si spegne.
if (window.satispay) window.satispay.cambiaMetodo();
if (window.sumup) window.sumup.cambiaMetodo();
// Il metodo di pagamento e' uno dei passaggi obbligatori: il semaforo deve
// saperlo. Ci arriverebbe anche di rimbalzo dai due moduli qui sopra, ma
// dipendere da quel rimbalzo vorrebbe dire che togliendo Satispay un giorno
// si spegne anche il pulsante, senza capire perche'.
aggiornaPulsanteDinamico();
button.blur();
}

function toggleCalcoloResto() {
var sezioneContanti = document.getElementById("sezioneContanti");
var banconotaInput = document.getElementById("banconota");

// Sui Negozi "Contanti" vuol dire «la fattura e' gia' saldata», non «c'e'
// un cliente al banco che aspetta il resto»: il riquadro resta chiuso,
// come e' sempre stato quando il metodo era fisso a Bonifico.
if (metodoPagamentoSelezionato === 'Contanti' && tipoVendita !== "Negozi") {
sezioneContanti.style.display = "block";
} else {
sezioneContanti.style.display = "none";
banconotaInput.value = "";
calcolaResto();
}
}

function calcolaResto() {
var banconotaInput = document.getElementById("banconota");
var restoDisplay = document.getElementById("resto");
var totaleElement = document.getElementById("totale");

var banconota = parseFloat(banconotaInput.value);
var totaleText = totaleElement.textContent.replace('€', '').replace(',', '.');
var totale = parseFloat(totaleText);

if (isNaN(banconota) || banconota <= 0) {
restoDisplay.textContent = "Resto: €0,00";
restoDisplay.className = "resto-display";
return;
}

var resto = banconota - totale;
var restoFormatted = '€' + Math.abs(resto).toFixed(2).replace('.', ',');

if (resto > 0) {
restoDisplay.textContent = 'Resto: ' + restoFormatted;
restoDisplay.className = "resto-display positive";
} else if (resto < 0) {
restoDisplay.textContent = 'Mancano: ' + restoFormatted;
restoDisplay.className = "resto-display negative";
} else {
restoDisplay.textContent = "Resto: €0,00";
restoDisplay.className = "resto-display";
}
}

/**
 * Perche' la vendita NON si puo' ancora registrare. null = si puo'.
 *
 * E' la lista dei passaggi obbligatori, in un posto solo. Prima erano
 * sparsi: il carrello lo guardava una funzione, il metodo di pagamento
 * un'altra, Satispay e SumUp spegnevano il pulsante per conto loro con
 * l'opacita'. Tre padroni sullo stesso pulsante, e nessuno che sapesse
 * cosa avevano deciso gli altri.
 */
function motivoNonRegistrabile() {
  if (!ciSonoProdotti()) return 'Seleziona i prodotti';
  if (!metodoPagamentoSelezionato) return 'Scegli come ha pagato';

  // Il cliente non ha ancora confermato: il QR e' ancora a schermo, o la
  // cifra e' ancora sul lettore. Registrare adesso vorrebbe dire dare per
  // incassato un pagamento che puo' ancora non arrivare.
  var attesa = (window.satispay ? window.satispay.motivoBlocco() : null) ||
               (window.sumup ? window.sumup.motivoBlocco() : null);
  if (attesa) return attesa;

  return null;
}

/**
 * C'e' un incasso elettronico gia' confermato in questo momento?
 *
 * Nasce dai quattro giorni di Terra Madre, dove 72 euro sono stati incassati
 * e mai registrati. In due casi su quattro il cliente aveva pagato, il tasto
 * era VERDE, e la vendita e' sparita lo stesso: una volta perche' si e'
 * passati al cliente dopo, una perche' la pagina si e' ricaricata.
 *
 * Il gestionale lo sapeva e non ha detto niente. Da qui in poi lo dice.
 *
 * @return {string} metodo e cifra incassati, oppure '' se non c'e' niente
 */
function incassoDaNonPerdere() {
  var quale = null;
  try {
    if (window.satispay && window.satispay.stato() === 'pagato') quale = 'Satispay';
    else if (window.sumup && window.sumup.stato() === 'pagato')  quale = 'SumUp';
  } catch (e) { return ''; }
  if (!quale) return '';

  var el = document.getElementById('totale');
  var tot = el ? el.textContent.trim() : '';
  return quale + (tot ? ' ' + tot : '');
}

/* ─── IL PROMEMORIA CHE SOPRAVVIVE AL TABLET SPENTO ─────────────────
   L'avviso prima di lasciare la pagina copre chi ricarica o chiude. NON
   copre il tablet che si spegne, il browser che si chiude da solo, la
   batteria che finisce: li' non gira nessun codice.

   Quindi appena un incasso viene confermato se ne lascia nota qui, e la
   nota si cancella solo quando la vendita e' entrata in coda — da quel
   momento e' al sicuro, perche' anche la coda vive in localStorage.

   Se alla riapertura la nota c'e' ancora, vuol dire che fra il pagamento e
   la registrazione e' successo qualcosa. Lo si dice, con metodo, importo e
   ora, in modo che quella vendita si possa rifare subito invece di
   scoprirla un mese dopo incrociando gli estratti. */
var INCASSO_SOSPESO = 'caramelle_incasso_sospeso';

function segnaIncassoRicevuto(metodo, importo) {
  try {
    localStorage.setItem(INCASSO_SOSPESO, JSON.stringify({
      metodo: metodo, importo: importo, quando: new Date().toISOString()
    }));
  } catch (e) {}
}

function incassoSospesoChiuso() {
  try { localStorage.removeItem(INCASSO_SOSPESO); } catch (e) {}
}

function avvisaIncassoRimastoSospeso() {
  var n = null;
  try { n = JSON.parse(localStorage.getItem(INCASSO_SOSPESO) || 'null'); } catch (e) {}
  if (!n || !n.metodo) return;
  // Si avvisa UNA volta sola: un avviso che ricompare a ogni apertura si
  // impara a chiudere senza leggerlo, ed e' peggio che non averlo.
  incassoSospesoChiuso();

  var q = '';
  try {
    var d = new Date(n.quando);
    q = d.toLocaleDateString('it-IT') + ' alle ' + d.toLocaleTimeString('it-IT').substring(0, 5);
  } catch (e) {}

  try {
    alert('INCASSO RIMASTO IN SOSPESO\n\n' +
          'Un pagamento ' + n.metodo + ' di ' +
          (Number(n.importo) || 0).toFixed(2).replace('.', ',') + ' €' +
          (q ? ' del ' + q : '') + ' era stato confermato,\n' +
          'ma la vendita non risulta registrata.\n\n' +
          'Controlla nel registro: se non c\'è, va rifatta.');
  } catch (e) {}
}

/**
 * «Stai per perdere un incasso: sicuro?» — e se non lo sei, non si fa.
 *
 * Si chiama dove il carrello sta per sparire: cambiando metodo di pagamento,
 * svuotando il carrello, ricominciando da capo. Non blocca niente di per se':
 * chiede, e chi sta al banco decide. Ma un incasso confermato non se ne va
 * piu' in silenzio, che e' esattamente come se ne sono andati i 72 euro.
 *
 * @return {boolean} true = si puo' procedere
 */
function confermaPerditaIncasso(cosaSuccede) {
  var incasso = incassoDaNonPerdere();
  if (!incasso) return true;
  try {
    return confirm('ATTENZIONE — INCASSO GIÀ RICEVUTO\n\n' +
                   'Il cliente ha già pagato: ' + incasso + '.\n' +
                   (cosaSuccede || 'Stai per perdere questa vendita') + '.\n\n' +
                   'Se continui, quei soldi restano incassati ma la vendita\n' +
                   'NON viene registrata e non esce nessuno scontrino.\n\n' +
                   'Continuare lo stesso?');
  } catch (e) {
    return true;   // senza confirm non si blocca il banco
  }
}

/**
 * Il pulsante «Registra Vendita» come semaforo.
 *
 *   SPENTO  manca un passaggio — e passandoci sopra il titolo dice quale
 *   VERDE   si puo' procedere: o la vendita e' completa, o e' WhatsApp
 *   ROSSO   e' stato premuto e la registrazione non e' riuscita
 *
 * Questa funzione e' l'UNICA che tocca il pulsante. Chiunque cambi
 * qualcosa — carrello, metodo di pagamento, stato di Satispay o SumUp —
 * la richiama e basta.
 */
function aggiornaPulsanteDinamico() {
  if (document.getElementById('paginaGestionale').classList.contains('hidden')) return;

  var submitBtn = document.getElementById('btnRegistraVendita');
  if (!submitBtn) return;

  // Mentre la vendita e' in volo comanda invia(): se no il primo cambiamento
  // del carrello rimetterebbe «Registra Vendita» sopra a «Salvando...».
  if (submitBtn.dataset.inCorso === '1') return;

  var telefono = document.getElementById("telefono").value.trim();
  var telefonoValido = telefono.replace(/[^0-9]/g, '').length >= 9;

  submitBtn.classList.remove('error', 'success', 'invite', 'pronto');
  submitBtn.style.background = '';
  submitBtn.style.pointerEvents = '';

  // La strada di WhatsApp: telefono valido e carrello vuoto. Non e' una
  // vendita, quindi non le si chiedono i passaggi di una vendita.
  if (telefonoValido && !ciSonoProdotti()) {
    submitBtn.textContent = 'Invita su WhatsApp';
    submitBtn.classList.add('invite', 'pronto');
    submitBtn.disabled = false;
    submitBtn.title = '';
    return;
  }

  submitBtn.textContent = 'Registra Vendita';
  var motivo = motivoNonRegistrabile();
  if (motivo) {
    submitBtn.disabled = true;
    submitBtn.style.pointerEvents = 'none';
    submitBtn.title = motivo;
  } else {
    submitBtn.disabled = false;
    submitBtn.classList.add('pronto');
    submitBtn.title = '';
  }
}

/**
 * Com'e' finita la vendita appena mandata. La chiama il sistema offline
 * quando il motore risponde.
 *
 * Serve solo se quel pulsante sta ancora aspettando QUELLA vendita: se nel
 * frattempo si e' gia' ricominciato a battere il cliente dopo, il rosso
 * finirebbe sulla vendita sbagliata.
 */
function segnalaEsitoVendita(id, riuscita) {
  var submitBtn = document.getElementById('btnRegistraVendita');
  if (!submitBtn || submitBtn.dataset.venditaId !== String(id)) return;
  if (riuscita) return;                       // il verde lo mette gia' invia()

  delete submitBtn.dataset.inCorso;
  delete submitBtn.dataset.venditaId;
  submitBtn.textContent = 'NON registrata';
  submitBtn.classList.remove('success', 'invite', 'pronto');
  submitBtn.classList.add('error');
  submitBtn.disabled = true;
  submitBtn.style.pointerEvents = 'none';

  // Resta rosso qualche secondo, poi il pulsante torna a dire la verita' su
  // quello che c'e' a schermo adesso.
  setTimeout(function () {
    submitBtn.disabled = false;
    aggiornaPulsanteDinamico();
  }, 4000);
}

function invitaSoloWhatsApp() {
var telefono = document.getElementById("telefono").value.trim();
var cliente = document.getElementById("cliente").value.trim();
  
if (!cliente) {
cliente = "Cliente";
}
  
var testo = 'Ciao ' + cliente + '! \n\nTi invito a unirti al nostro gruppo WhatsApp "Golosone!" per rimanere aggiornato su tutti i nostri eventi e sapere dove trovarci!\n\nClicca qui:\nhttps://chat.whatsapp.com/ED9OnjSwRty2DFBozCLl5X\n\nA presto!\nSimona-Confetteria di Valle';
  
var linkWhatsapp = 'https://wa.me/' + telefono + '?text=' + encodeURIComponent(testo);
  
window.open(linkWhatsapp, '_blank');
  
var allBtns = document.querySelectorAll('.submit-btn');
var submitBtn = Array.from(allBtns).find(function(btn) { return !btn.closest('.hidden'); });
var originalText = submitBtn.textContent;
  
submitBtn.textContent = "✓ Invito inviato!";
submitBtn.disabled = true;
  
setTimeout(function() {
submitBtn.textContent = originalText;
submitBtn.disabled = false;
var nomeCliente = document.getElementById("cliente").value;
resetForm();
document.getElementById("cliente").value = nomeCliente;
}, 2000);
}

function invia() {
var telefono = document.getElementById("telefono").value.trim();
var soloNumeri = telefono.replace(/[^0-9]/g, '');
var telefonoValido = soloNumeri.length >= 9;
  
var hasProdotti = ciSonoProdotti();

if (telefonoValido && !hasProdotti) {
invitaSoloWhatsApp();
return;
}

// Satispay: se il cliente non ha ancora confermato, la vendita non si
// registra. Il pulsante e' gia' spento, ma qui si ricontrolla: e' la
// serratura che conta, quella sul pulsante e' solo quella che si vede.
var _bloccoSatispay = (window.satispay ? window.satispay.motivoBlocco() : null) ||
                      (window.sumup ? window.sumup.motivoBlocco() : null);
if (_bloccoSatispay) {
alert(_bloccoSatispay);
return;
}

var cliente = document.getElementById("cliente").value.trim();
var condividiWhatsapp = document.getElementById("whatsapp") ? document.getElementById("whatsapp").checked : false;
var inputPersonalizzato = parseFloat(document.getElementById("personalizzato").value);
var totalePersonalizzato = !isNaN(inputPersonalizzato) && inputPersonalizzato > 0;

var allBtns = document.querySelectorAll('.submit-btn');
var submitBtn = Array.from(allBtns).find(function(btn) { return !btn.closest('.hidden'); });
var originalText = submitBtn.textContent;

if (submitBtn.disabled) {
return;
}

if (!cliente) {
cliente = "Cliente";
}

var confezionati = [];
document.querySelectorAll("[id^='conf_']").forEach(function(input) {
if (input.type === "hidden") {
var qty = parseInt(input.value) || 0;
var nome = input.dataset.nome;
if (qty > 0) confezionati.push(nome + ' x' + qty);
}
});

var sfuso = [];
document.querySelectorAll("[id^='sfuso_']").forEach(function(input) {
if (input.id.endsWith('_calc')) return;
if (!input.classList || !input.classList.contains('sfuso-input')) return;

var valore = parseFloat(input.value);
var nome = input.dataset.nome;

if (!isNaN(valore) && valore > 0) {
if (modalitaInput === "peso") {
sfuso.push({ nome: nome, grammi: valore });
} else {
// Da euro a grammi. Con un prezzo mancante nel Foglio verrebbe NaN, e i
// grammi finirebbero così nel registro: meglio non mandare la riga e
// lasciare che il server dica quale cella manca.
var prezzoKg   = (tipoVendita === "Privati" ? prezziKgPrivati   : prezziKgNegozi)[nome];
var prezzoEtto = (tipoVendita === "Privati" ? prezziEttoPrivati : prezziEttoNegozi)[nome];
var buono = function (v) { return typeof v === 'number' && isFinite(v) && v > 0; };
var grammiCalcolati;

if (buono(prezzoKg) && valore >= prezzoKg) {
grammiCalcolati = (valore / prezzoKg) * 1000;
} else if (buono(prezzoEtto)) {
grammiCalcolati = (valore / prezzoEtto) * 100;
}

if (grammiCalcolati > 0) sfuso.push({ nome: nome, grammi: grammiCalcolati });
}
}
});

if (confezionati.length === 0 && sfuso.length === 0) {
submitBtn.textContent = "Inserisci almeno un prodotto";
submitBtn.classList.remove('success', 'invite');
submitBtn.classList.add('error');
submitBtn.disabled = true;
submitBtn.style.pointerEvents = 'none';

setTimeout(function() {
submitBtn.textContent = originalText;
submitBtn.classList.remove('error');
submitBtn.disabled = false;
submitBtn.style.pointerEvents = 'auto';
}, 2000);
return;
}

// Data di consegna fuori dai limiti: si ferma qui, prima che parta una
// fattura con un numero bruciato e una data che non si puo' tenere.
if (tipoVendita === "Negozi" && typeof dataConsegnaValida === 'function' && !dataConsegnaValida()) {
submitBtn.textContent = "Controlla la data di consegna";
submitBtn.classList.remove('success', 'invite');
submitBtn.classList.add('error');
submitBtn.disabled = true;
submitBtn.style.pointerEvents = 'none';
setTimeout(function() {
submitBtn.textContent = originalText;
submitBtn.classList.remove('error');
submitBtn.disabled = false;
submitBtn.style.pointerEvents = 'auto';
}, 2000);
return;
}

// Totale mostrato sul tablet: il server lo confronta col proprio calcolo (guardia prezzi).
var _totMostratoTxt = document.getElementById("totale").textContent.replace('€', '').replace(',', '.');
var totaleMostrato = parseFloat(_totMostratoTxt);

var dati = {
tipoVendita: tipoVendita,
cliente: cliente,
negozio: (tipoVendita === "Negozi" ? datiNegozioCorrente() : null),
numeroFattura: (tipoVendita === "Negozi" ? numeroFatturaScelto() : null),
giorniPagamento: (tipoVendita === "Negozi" ? giorniPagamentoScelti() : null),
metodoFattura: (tipoVendita === "Negozi" ? metodoFatturaScelto() : null),
// Giorno della consegna (gg/mm/aaaa): data della fattura e della riga nel
// registro. Sui Privati non si manda, e il motore usa oggi come sempre.
dataOriginale: (tipoVendita === "Negozi" && typeof dataConsegnaScelta === 'function'
                ? (dataConsegnaScelta() || undefined) : undefined),
speseSpedizione: (tipoVendita === "Negozi" ? spedizioneScelta().imponibile : 0),
telefono: telefono,
condividiWhatsapp: condividiWhatsapp,
totalePersonalizzato: totalePersonalizzato,
importoPersonalizzato: inputPersonalizzato,
totaleMostrato: totaleMostrato,
confezionati: confezionati,
sfuso: sfuso,
metodoPagamento: metodoPagamentoSelezionato,
// La prova che l'incasso Satispay e' arrivato davvero. Vuota se la vendita
// e' stata registrata senza che il motore abbia visto la conferma — cosa
// che resta permessa apposta, perche' un guasto non deve fermare la fila,
// ma che da qui in avanti si vede nel registro invece di sparire.
rifSatispay: (window.satispay ? window.satispay.riferimento() : ''),
// Stessa cosa per SumUp: o c'e' l'identificativo della transazione, o nel
// registro restera' scritto che quell'incasso non e' mai stato confermato.
rifSumUp: (window.sumup ? window.sumup.riferimento() : ''),
// Bandierina FISCALITÀ: false solo se l'operatrice l'ha messa sul rosso.
// Il server controlla `!== false`, quindi se questo campo non arrivasse
// affatto — vendita rimasta in coda da prima, client vecchio — i documenti
// si emettono lo stesso: sbagliare per eccesso, non per difetto.
fiscalita: fiscalitaAttiva(),
nomeEvento: sessionStorage.getItem('nomeEvento') || ''
};

submitBtn.textContent = "Salvando...";
submitBtn.classList.remove('success', 'error', 'invite', 'pronto');
submitBtn.disabled = true;
submitBtn.style.pointerEvents = 'none';
// Da qui in poi il pulsante lo comanda questa funzione: aggiornaPulsanteDinamico
// si tira indietro finche' la bandierina resta alzata.
submitBtn.dataset.inCorso = '1';

submitBtn.dataset.venditaId = String(sistemaOffline.aggiungiVendita(dati));
// Da qui la vendita e' in coda, e la coda vive in localStorage: anche se il
// tablet si spegne adesso, non si perde. Il promemoria ha finito.
incassoSospesoChiuso();

// Invito Golosone su WhatsApp: aperto SUBITO nel gesto del click (non alla sincronizzazione),
// così parte mentre il cliente è ancora al banco e senza pop-up multipli in ritardo.
if (condividiWhatsapp && telefono) {
var _invito = 'Ciao ' + (cliente || 'Cliente') + '! Grazie dell\'acquisto.\n\nSe ti fa piacere unisciti al gruppo "Golosone!" per sapere dove trovarci:\nhttps://chat.whatsapp.com/ED9OnjSwRty2DFBozCLl5X\n\nA presto! Simona - Confetteria di Valle';
window.open('https://wa.me/' + telefono + '?text=' + encodeURIComponent(_invito), '_blank');
}

setTimeout(function() {
if (condividiWhatsapp && telefono) {
mostraOverlaySuccesso(confezionati, sfuso, 3);
} else {
mostraOverlaySuccesso(confezionati, sfuso);
}

setTimeout(function() {
resetForm();
delete submitBtn.dataset.inCorso;
delete submitBtn.dataset.venditaId;
submitBtn.classList.remove('success');
submitBtn.disabled = false;
// Il testo e il colore non si rimettono a mano: li ricalcola il semaforo
// guardando com'e' il banco adesso, che dopo il reset e' carrello vuoto.
aggiornaPulsanteDinamico();
window.scrollTo({ top: 0, behavior: 'smooth' });
}, 2000);
}, 500);
}

function mostrarMessaggio(messaggio, tipo) {
var contenitore = document.getElementById("risposta");
contenitore.innerHTML = '<div class="response-message ' + tipo + '">' + messaggio + '</div>';

setTimeout(function() {
contenitore.innerHTML = "";
}, 5000);
}

function mostraOverlaySuccesso(confezionati, sfuso, durata) {
durata = durata || 60;
  
var overlay = document.createElement('div');
overlay.className = 'success-overlay';

var listaProdotti = '';

if (confezionati.length > 0) {
listaProdotti += '<h4>Prodotti Confezionati:</h4><ul>';
confezionati.forEach(function(item) {
listaProdotti += '<li>' + item + '</li>';
});
listaProdotti += '</ul>';
}

if (sfuso.length > 0) {
if (confezionati.length > 0) listaProdotti += '<br>';
listaProdotti += '<h4>Prodotti Sfusi:</h4><ul>';
sfuso.forEach(function(item) {
listaProdotti += '<li>' + item.nome + ' - ' + item.grammi + 'g</li>';
});
listaProdotti += '</ul>';
}

overlay.innerHTML = '<div class="success-overlay-content"><button class="success-overlay-close" onclick="chiudiOverlaySuccesso()">×</button><h3><span class="success-checkmark">✓</span>Vendita Salvata</h3><div class="success-overlay-products">' + listaProdotti + '</div><div class="success-overlay-timer" id="successTimer">Si chiude automaticamente in ' + durata + ' secondi</div></div>';

overlay.id = 'successOverlay';
document.body.appendChild(overlay);

setTimeout(function() { overlay.classList.add('show'); }, 10);

var secondi = durata;
var timerElement = document.getElementById('successTimer');

var countdown = setInterval(function() {
secondi--;
if (secondi > 0) {
timerElement.textContent = 'Si chiude automaticamente in ' + secondi + ' secondi';
} else {
clearInterval(countdown);
chiudiOverlaySuccesso();
}
}, 1000);

overlay.dataset.timerId = countdown;
}

function chiudiOverlaySuccesso() {
var overlay = document.getElementById('successOverlay');
if (overlay) {
if (overlay.dataset.timerId) {
clearInterval(parseInt(overlay.dataset.timerId));
}

overlay.classList.remove('show');
setTimeout(function() { overlay.remove(); }, 300);
}
}

document.addEventListener('DOMContentLoaded', function() {
var btnPrivati = document.getElementById('btnPrivati');
var btnNegozi = document.getElementById('btnNegozi');
if (btnPrivati) btnPrivati.addEventListener('click', function() { iniziaVendita('Privati'); });
if (btnNegozi) btnNegozi.addEventListener('click', function() { iniziaVendita('Negozi'); });

var btnIndietroSelezione = document.getElementById('btnIndietroSelezione');
if (btnIndietroSelezione) btnIndietroSelezione.addEventListener('click', tornaATipoVendita);

var btnConfermaSelez = document.getElementById('btnConfermaSelez');
if (btnConfermaSelez) btnConfermaSelez.addEventListener('click', confermaSelezioneProdotti);

var btnIndietroGestionale = document.getElementById('btnIndietroGestionale');
if (btnIndietroGestionale) btnIndietroGestionale.addEventListener('click', tornaIndietro);

var btnRegistraVendita = document.getElementById('btnRegistraVendita');
if (btnRegistraVendita) btnRegistraVendita.addEventListener('click', invia);

var btnContanti = document.getElementById('btnContanti');
if (btnContanti) btnContanti.addEventListener('click', function() { togglePagamento('Contanti'); });

var btnSatispay = document.getElementById('btnSatispay');
if (btnSatispay) btnSatispay.addEventListener('click', function() { togglePagamento('Satispay'); });

var btnSumUp = document.getElementById('btnSumUp');
if (btnSumUp) btnSumUp.addEventListener('click', function() { togglePagamento('SumUp'); });

var togglePesoImporto = document.getElementById('togglePesoImporto');
if (togglePesoImporto) togglePesoImporto.addEventListener('change', toggleInputMode);

var numericInputs = document.querySelectorAll('input[inputmode="tel"], input[inputmode="decimal"], input[inputmode="numeric"]');

numericInputs.forEach(function(input) {
input.addEventListener('keydown', function(e) {
if (e.key === 'Enter' || e.key === 'Tab' || e.keyCode === 13 || e.keyCode === 9) {
e.preventDefault();
e.stopPropagation();
this.blur();
document.activeElement.blur();
}
});

input.addEventListener('focusout', function() {
this.blur();
});
});

var telefonoInput = document.getElementById('telefono');
if (telefonoInput) {
telefonoInput.addEventListener('input', function() {
validaTelefono(this);
});
}

var banconotaInput = document.getElementById('banconota');
if (banconotaInput) {
banconotaInput.addEventListener('input', function() {
validaNumeroBanconota(this);
});
}

var personalizzatoInput = document.getElementById('personalizzato');
if (personalizzatoInput) {
// Toccato mentre e' spento: si dice cosa manca invece di non rispondere.
personalizzatoInput.addEventListener('focus', function() {
if (this.readOnly) { this.blur(); avvisaProdottiMancanti(); }
});
personalizzatoInput.addEventListener('input', function() {
validaNumeroPersonalizzato(this);
});
}

/* Spedizione: a ogni cifra si rifà il totale e la nota sotto il campo. */
var spedInput = document.getElementById('speseSpedizione');
if (spedInput) {
spedInput.addEventListener('input', function() { aggiornaTotali(); });
}

sistemaOffline = new SistemaOffline();

var pageObserver = new MutationObserver(toggleFineButton);
pageObserver.observe(document.querySelector('.container'), {
childList: true,
subtree: true,
attributes: true,
attributeFilter: ['class']
});

setTimeout(toggleFineButton, 100);
});

/* L'avviso del browser prima di lasciare la pagina.
   C'era gia', generico. Adesso sa distinguere: se c'e' un incasso
   confermato, l'avviso scatta SEMPRE — anche subito dopo un clic, che era
   la finestra in cui prima non proteggeva niente (lo si toglieva a ogni
   clic e lo si rimetteva dopo 100 ms).

   E' cosi' che il 24 settembre sono spariti 7 euro: il cliente aveva
   pagato sul lettore, il tasto era verde, e la pagina si e' ricaricata
   prima che qualcuno premesse Registra Vendita. Il carrello vive solo
   nella memoria della pagina: non era ancora una vendita, era roba a
   schermo. */
var protezioneRefresh = function(e) {
e.preventDefault();
e.returnValue = '';
return '';
};

// All'apertura: se l'ultima volta era rimasto un incasso senza vendita, lo
// si dice adesso. Copre il caso che nessun avviso puo' coprire — il tablet
// spento, la batteria finita, il browser chiuso di colpo.
setTimeout(function () {
  try { avvisaIncassoRimastoSospeso(); } catch (e) {}
}, 2500);

// Questo non si toglie mai, e non dipende dai clic: se c'e' un incasso in
// ballo, uscire dalla pagina deve costare una domanda.
window.addEventListener('beforeunload', function (e) {
  try {
    if (!incassoDaNonPerdere()) return;
  } catch (err) { return; }
  e.preventDefault();
  e.returnValue = '';
  return '';
});

window.addEventListener('beforeunload', protezioneRefresh);

document.addEventListener('click', function() {
window.removeEventListener('beforeunload', protezioneRefresh);

setTimeout(function() {
window.addEventListener('beforeunload', protezioneRefresh);
}, 100);
});

window.addEventListener('online', function() {
sistemaOffline.verificaConnessione();
sistemaOffline.mostraNotifica('Connessione ripristinata', 2000, 'success');
});

window.addEventListener('offline', function() {
sistemaOffline.verificaConnessione();
sistemaOffline.mostraNotifica('Modalità offline attiva', 3000, 'warning');
});

function toggleFineButton() {
var fineBtn = document.getElementById('fineBtn');

if (!fineBtn) {
fineBtn = document.createElement('button');
fineBtn.id = 'fineBtn';
fineBtn.className = 'fine-button';
fineBtn.textContent = 'FINE';
fineBtn.onclick = confermaFineGiornata;
document.body.appendChild(fineBtn);
}

var paginaGestionale = document.getElementById('paginaGestionale');
if (paginaGestionale && !paginaGestionale.classList.contains('hidden') && tipoVendita === 'Privati') {
fineBtn.style.display = 'block';
} else {
fineBtn.style.display = 'none';
}
}

function confermaFineGiornata() {
var modal = document.createElement('div');
modal.className = 'fine-modal';

modal.innerHTML = '<div class="fine-modal-content"><h3>Terminare la giornata?</h3><p>Verrà salvato il report della giornata e tornerai alla schermata iniziale.</p><div class="fine-modal-buttons"><button class="confirm" onclick="eseguiFineGiornata()">Conferma</button><button class="cancel" onclick="chiudiFineModal()">Annulla</button></div></div>';

document.body.appendChild(modal);
}

function chiudiFineModal() {
var modal = document.querySelector('.fine-modal');
if (modal) modal.remove();
}

function eseguiFineGiornata() {
chiudiFineModal();

var fineBtn = document.getElementById('fineBtn');
var originalText = fineBtn.textContent;

fineBtn.textContent = 'Salvataggio...';
fineBtn.classList.add('loading');
fineBtn.disabled = true;

var nomeEvento = sessionStorage.getItem('nomeEvento') || '';

window.removeEventListener('beforeunload', protezioneRefresh);

var timeoutId = setTimeout(function() {
sistemaOffline.mostraNotifica('Operazione in timeout - riprova', 3000, 'error');
fineBtn.textContent = originalText;
fineBtn.classList.remove('loading');
fineBtn.disabled = false;
window.addEventListener('beforeunload', protezioneRefresh);
}, 30000);

var salvaReport = function() {
console.log('Inizio salvataggio report...');
google.script.run
.withSuccessHandler(function(result) {
clearTimeout(timeoutId);
console.log('Report salvato con successo:', result);
if (result.success) {
sistemaOffline.mostraNotifica(
'Report salvato: ' + result.data.numeroVendite + ' vendite, Netto: €' + result.data.netto.toFixed(2),
4000,
'success'
);

// IL CONFRONTO CON L'INCASSATO VERO.
//
// Non va in una pillola: una pillola se ne va da sola dopo quattro secondi
// e questa e' l'unica occasione della giornata in cui si scopre che un
// incasso non e' stato registrato. Se la si perde, la si perde per sempre —
// domani quelle transazioni saranno in mezzo a quelle di domani.
//
// Compare SOLO quando c'e' qualcosa da dire: se i conti tornano, chiudere
// la giornata resta un gesto solo, com'e' sempre stato.
try {
  var _ric = result.data && result.data.riconciliazione;
  if (_ric && (_ric.avvisi || []).length) {
    var _t = [];
    _t.push('FINE GIORNATA — I CONTI NON TORNANO');
    _t.push('');
    _t.push('Registrato:          € ' + result.data.lordo.toFixed(2));
    if (!_ric.incerta) {
      _t.push('Incassato davvero:   € ' + _ric.incassato.toFixed(2));
      _t.push('Differenza:          € ' + _ric.differenza.toFixed(2));
    }
    _t.push('');
    _ric.avvisi.forEach(function (a) { _t.push('  • ' + a); });
    _t.push('');
    if (_ric.incerta) {
      // «Non lo so» non e' «tutto a posto»: se un conto non ha risposto, il
      // silenzio sugli altri non dimostra niente.
      _t.push('Un conto non ha risposto: il confronto e\' incompleto,');
      _t.push('rilancialo piu\' tardi dall\'editor.');
    } else {
      _t.push('Il report e\' gia\' salvato. Queste righe restano nel foglio,');
      _t.push('nella colonna «Da controllare».');
    }
    alert(_t.join('\n'));
  }
} catch (e) { console.error('Riepilogo riconciliazione:', e); }

resetForm();
document.getElementById('paginaGestionale').classList.add('hidden');
document.getElementById('selezioneProdotti').classList.add('hidden');
document.getElementById('sceltaTipoVendita').classList.remove('hidden');

prodottiSelezionati = { confezionati: [], sfusi: [] };
document.getElementById('nomeEvento').value = '';
sessionStorage.removeItem('nomeEvento');
sessionStorage.removeItem('prodottiSelezionati');

fineBtn.textContent = originalText;
fineBtn.classList.remove('loading');
fineBtn.disabled = false;

setTimeout(function() {
window.addEventListener('beforeunload', protezioneRefresh);
}, 1000);
} else {
sistemaOffline.mostraNotifica('Errore nel salvataggio del report', 3000, 'error');
fineBtn.textContent = originalText;
fineBtn.classList.remove('loading');
fineBtn.disabled = false;

window.addEventListener('beforeunload', protezioneRefresh);
}
})
.withFailureHandler(function(error) {
clearTimeout(timeoutId);
console.error('Errore report:', error);
sistemaOffline.mostraNotifica('Errore: ' + error, 3000, 'error');
fineBtn.textContent = originalText;
fineBtn.classList.remove('loading');
fineBtn.disabled = false;

window.addEventListener('beforeunload', protezioneRefresh);
})
.salvaReportFineGiornata(nomeEvento);
};

if (sistemaOffline.coda.length > 0) {
console.log('Vendite in coda:', sistemaOffline.coda.length);
sistemaOffline.mostraNotifica('Backup vendite in corso...', 2000, 'info');

google.script.run
.withSuccessHandler(function(risultato) {
console.log('Backup completato:', risultato);
if (risultato.success) {
sistemaOffline.mostraNotifica('Backup completato', 1500, 'success');
setTimeout(salvaReport, 1500);
} else {
sistemaOffline.mostraNotifica('Backup fallito, procedo con il report', 2000, 'warning');
setTimeout(salvaReport, 2000);
}
})
.withFailureHandler(function(errore) {
console.error('Errore backup:', errore);
sistemaOffline.mostraNotifica('Backup fallito, procedo con il report', 2000, 'warning');
setTimeout(salvaReport, 2000);
})
.salvaBackupDrive({
timestamp: new Date().toISOString(),
dispositivo: navigator.userAgent,
vendite: sistemaOffline.coda
});
} else {
console.log('Nessuna vendita in coda, procedo con report');
salvaReport();
}
}
/* ════════════════════════════════════════════
   FATTURA AI NEGOZI — anagrafica e scaricamento

   Modello ibrido: si scrive il nome del negozio; se è già in
   anagrafica i campi fiscali restano chiusi e si usano quelli
   salvati, se è nuovo si aprono da compilare e alla vendita
   vengono memorizzati.

   Il file XML non lo produce il browser: arriva dal server come
   testo e qui si salva con un Blob, come l'.ics del sito.
   ════════════════════════════════════════════ */
(function () {
  'use strict';

  var trovato = null;          // anagrafica del negozio scritto nel campo
  var ultimoCercato = '';

  var campo    = function (id) { return document.getElementById(id); };
  var normaliz = function (s) { return String(s || '').trim().toLowerCase().replace(/\s+/g, ' '); };

  /* Elenco nomi per la tendina: si carica una volta per sessione. */
  var elencoCaricato = false;
  window.caricaElencoNegozi = function () {
    if (elencoCaricato) return;
    elencoCaricato = true;
    google.script.run
      .withSuccessHandler(function (nomi) {
        var dl = campo('elencoNegozi');
        if (!dl) return;
        dl.innerHTML = '';
        (nomi || []).forEach(function (n) {
          var o = document.createElement('option');
          o.value = n;
          dl.appendChild(o);
        });
      })
      .withFailureHandler(function () { elencoCaricato = false; })
      .elencoNomiNegozi();
  };

  /* Cerca il negozio quando si finisce di scrivere il nome. */
  function cerca() {
    var nome = campo('cliente') ? campo('cliente').value.trim() : '';
    if (normaliz(nome) === ultimoCercato) return;
    ultimoCercato = normaliz(nome);

    if (!nome) { mostra(null); return; }

    google.script.run
      .withSuccessHandler(mostra)
      .withFailureHandler(function () { mostra(null); })
      .cercaNegozio(nome);
  }

  function mostra(neg) {
    trovato = neg;
    var box   = campo('datiNegozio');
    var noto  = campo('negozioTrovato');
    var nuovo = campo('negozioNuovo');
    if (!box || box.style.display === 'none') return;

    if (neg) {
      noto.textContent = '✓ ' + neg.ragioneSociale + ' — P.IVA ' + neg.piva +
                         ' — ' + neg.comune + ' (' + neg.provincia + ')';
      noto.style.display = 'block';
      nuovo.style.display = 'none';
    } else {
      noto.style.display = 'none';
      nuovo.style.display = campo('cliente').value.trim() ? 'block' : 'none';
    }
  }

  /* Rimette il blocco negozio come appena aperto: via la riga verde, via il
     modulo del negozio nuovo, e soprattutto via l'anagrafica tenuta in memoria.
     La chiama resetForm() dopo ogni vendita registrata.

     Azzerare `trovato` non e' pulizia estetica: e' la stessa variabile che
     finisce nel payload della vendita successiva. Lasciarla piena vorrebbe dire
     intestare la prossima fattura al negozio di prima. */
  window.azzeraNegozio = function () {
    trovato = null;
    ultimoCercato = '';
    var noto = campo('negozioTrovato');
    if (noto) { noto.textContent = ''; noto.style.display = 'none'; }
    var nuovo = campo('negozioNuovo');
    if (nuovo) nuovo.style.display = 'none';
  };

  /* Stessa normalizzazione di _chiaveNome_ sul server: minuscole, accenti via,
     spazi compattati. Serve per confrontare mele con mele. */
  function chiaveNome(s) {
    return String(s || '').trim().toLowerCase()
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/\s+/g, ' ');
  }

  /* Quello che viaggia col payload della vendita. */
  window.datiNegozioCorrente = function () {
    /* L'anagrafica in memoria vale SOLO se il nome scritto e' ancora il suo.
       La ricerca parte quando si esce dal campo ed e' asincrona: se si corregge
       il nome e si preme subito Registra, la risposta puo' non essere ancora
       arrivata e `trovato` conterrebbe il negozio precedente — fattura al
       cliente sbagliato, con un numero gia' bruciato e non piu' recuperabile.

       Nel dubbio si scarta. Non si perde niente: il server rifa' comunque
       cercaNegozio(data.cliente) per conto suo. Sbagliare per prudenza qui non
       costa nulla, sbagliare nell'altro senso costa una fattura da rifare. */
    if (trovato) {
      var scritto = campo('cliente') ? chiaveNome(campo('cliente').value) : '';
      if (scritto && scritto === chiaveNome(trovato.nome)) return trovato;
      trovato = null;
    }
    var v = function (id) { return campo(id) ? campo(id).value.trim() : ''; };
    if (!v('negRagione') && !v('negPiva')) return null;      // niente da mandare
    return {
      nome: v('cliente'),
      ragioneSociale: v('negRagione'),
      piva: v('negPiva').replace(/\s/g, ''),
      codiceFiscale: '',
      indirizzo: v('negIndirizzo'),
      cap: v('negCap'),
      comune: v('negComune'),
      provincia: v('negProv').toUpperCase(),
      codiceSdi: v('negSdi').toUpperCase(),
      pec: v('negPec')
    };
  };

  /* ── SCADENZA DEL PAGAMENTO ──
     Le caselle stanno dentro #datiNegozio, quindi si vedono solo sui
     Negozi. Riusano le classi dei metodi di pagamento: stesso aspetto,
     nessun CSS nuovo. */
  /* Il filtro [data-giorni] non e' pignoleria: dentro #datiNegozio adesso ci
     sono DUE gruppi di caselle con le stesse classi, e ognuno ha la sua
     selezionata. Senza il filtro questa funzione pescava la prima che
     capitava — cioe' il metodo — e leggeva un data-giorni che non c'e':
     NaN al posto dei giorni, scadenza sbagliata in fattura. */
  window.giorniPagamentoScelti = function () {
    var sel = document.querySelector('#datiNegozio .payment-button[data-giorni].selected');
    return sel ? parseInt(sel.getAttribute('data-giorni'), 10) : 0;
  };

  /* ── METODO DI PAGAMENTO DELLA FATTURA ──
     Non e' il metodo con cui incassa la cassa (quello e' contanti/Satispay/
     SumUp, e per i Negozi non si usa): e' come il negozio salda la fornitura.
     Decide MP01, MP02 o MP05 sull'XML, e sul PDF la riga del pagamento. */
  window.metodoFatturaScelto = function () {
    var sel = document.querySelector('#datiNegozio .payment-button[data-metodo].selected');
    return sel ? sel.getAttribute('data-metodo') : 'bonifico';
  };

  function collegaGruppo(selettore, dopo) {
    var caselle = document.querySelectorAll(selettore);
    for (var i = 0; i < caselle.length; i++) {
      caselle[i].addEventListener('click', function () {
        for (var j = 0; j < caselle.length; j++) caselle[j].classList.remove('selected');
        this.classList.add('selected');
        if (dopo) dopo();
      });
    }
  }

  /* Rimette i due gruppi della fattura sui valori di partenza dell'HTML:
     Bonifico e Immediata. La chiama resetForm dopo ogni vendita. */
  window.azzeraPagamentoNegozio = function () {
    var scegli = function (selettore, valore, attributo) {
      var caselle = document.querySelectorAll(selettore);
      for (var i = 0; i < caselle.length; i++) {
        caselle[i].classList.toggle('selected', caselle[i].getAttribute(attributo) === valore);
      }
    };
    scegli('#datiNegozio .payment-button[data-metodo]', 'bonifico', 'data-metodo');
    scegli('#datiNegozio .payment-button[data-giorni]', '0', 'data-giorni');
    if (typeof aggiornaCampiFattura === 'function') aggiornaCampiFattura();
  };

  function collegaScadenze() {
    collegaGruppo('#datiNegozio .payment-button[data-giorni]');
    // Scelti i contanti, la scadenza non ha piu' senso e sparisce: la
    // decide aggiornaCampiFattura, che e' l'unica a muovere quel blocco.
    collegaGruppo('#datiNegozio .payment-button[data-metodo]', function () {
      if (typeof tipoVendita !== 'undefined' && tipoVendita === 'Negozi') {
        metodoPagamentoSelezionato = metodoRegistroNegozio();
      }
      if (typeof aggiornaCampiFattura === 'function') aggiornaCampiFattura();
      if (typeof aggiornaPulsanteDinamico === 'function') aggiornaPulsanteDinamico();
    });
  }

  /* ── NUMERO FATTURA ──
     Il minimo lo decide il server; qui si impedisce solo di scendere
     sotto, così l'operatrice se ne accorge subito e non a vendita fatta. */
  var numeroMinimo = null;

  window.caricaNumeroSuggerito = function () {
    preparaDataConsegna();
    google.script.run
      .withSuccessHandler(function (r) {
        var input = campo('numeroFattura');
        var nota  = campo('numeroFatturaNota');
        if (!input) return;
        if (!r || !r.success) {
          input.value = '';
          input.disabled = true;
          if (nota) { nota.textContent = r && r.errore ? r.errore : 'numerazione non configurata'; nota.style.color = '#c62828'; }
          return;
        }
        dataMinima = r.ultimaData || null;
        preparaDataConsegna();
        numeroMinimo = r.numero;
        input.disabled = false;
        input.min = r.numero;
        if (!input.value || Number(input.value) < r.numero) input.value = r.numero;
        if (nota) { nota.textContent = 'suggerito ' + r.etichetta; nota.style.color = '#777'; }
      })
      .withFailureHandler(function () {
        var nota = campo('numeroFatturaNota');
        if (nota) { nota.textContent = 'suggerimento non disponibile'; nota.style.color = '#c62828'; }
      })
      .numeroFatturaSuggerito();
  };

  /* ── DATA DI CONSEGNA ──
     Il campo e' in formato aaaa-mm-gg (quello di <input type="date">), il
     motore vuole gg/mm/aaaa: e' lo stesso dataOriginale che usano le vendite
     rimaste in coda, e da li' prendono la data sia il registro sia la fattura.
     Il minimo e' la data dell'ultima fattura emessa, che arriva col numero
     suggerito; finche' non e' arrivata vale solo il massimo, oggi. */
  var dataMinima = null;

  function oggiISO() {
    var d = new Date();
    var due = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + due(d.getMonth() + 1) + '-' + due(d.getDate());
  }
  function itDaISO(iso) { return iso.split('-').reverse().join('/'); }

  /* Riporta il campo a oggi se e' vuoto (resetForm svuota tutti gli input)
     o se e' finito fuori dai limiti, e aggiorna la nota. */
  function preparaDataConsegna() {
    var input = campo('dataConsegna');
    if (!input) return;
    var oggi = oggiISO();
    input.max = oggi;
    if (dataMinima) input.min = dataMinima; else input.removeAttribute('min');
    if (!input.value || input.value > oggi) input.value = oggi;
    controllaDataConsegna();
  }

  /* Vero se la data scritta e' usabile. La nota dice in chiaro che cosa
     succedera', cosi' una data diversa da oggi non passa inosservata. */
  function controllaDataConsegna() {
    var input = campo('dataConsegna');
    var nota  = campo('dataConsegnaNota');
    if (!input) return true;
    var v = input.value, oggi = oggiISO();
    var ok = true, testo = '', rosso = false;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) {
      ok = false; rosso = true; testo = 'scegli il giorno della consegna';
    } else if (v > oggi) {
      ok = false; rosso = true; testo = 'nel futuro: la consegna non può essere di domani';
    } else if (dataMinima && v < dataMinima) {
      ok = false; rosso = true;
      testo = 'l\'ultima fattura è del ' + itDaISO(dataMinima) + ': non si può andare prima';
    } else if (v === oggi) {
      testo = 'oggi';
    } else {
      testo = 'fattura e registro con data ' + itDaISO(v);
      rosso = false;
      if (nota) nota.style.fontWeight = '600';
    }
    if (nota) {
      nota.textContent = testo;
      nota.style.color = rosso ? '#c62828' : (v === oggi ? '#777' : '#e65100');
      if (v === oggi || rosso) nota.style.fontWeight = '';
    }
    return ok;
  }
  window.dataConsegnaValida = controllaDataConsegna;
  window.preparaDataConsegna = preparaDataConsegna;

  /* Quello che viaggia nel payload: gg/mm/aaaa, o null se il campo non c'e'
     (nel qual caso il motore usa oggi, come prima). */
  window.dataConsegnaScelta = function () {
    var input = campo('dataConsegna');
    if (!input || !/^\d{4}-\d{2}-\d{2}$/.test(input.value)) return null;
    return itDaISO(input.value);
  };

  window.numeroFatturaScelto = function () {
    var input = campo('numeroFattura');
    if (!input || !input.value) return null;
    return parseInt(input.value, 10);
  };

  function controllaNumero() {
    var input = campo('numeroFattura');
    var nota  = campo('numeroFatturaNota');
    if (!input || numeroMinimo === null) return;
    var v = parseInt(input.value, 10);
    if (!isNaN(v) && v < numeroMinimo) {
      input.value = numeroMinimo;
      if (nota) {
        nota.textContent = 'il ' + v + ' è già usato: il primo libero è ' + numeroMinimo;
        nota.style.color = '#c62828';
      }
    } else if (nota && nota.style.color === 'rgb(198, 40, 40)') {
      nota.textContent = 'suggerito ' + numeroMinimo;
      nota.style.color = '#777';
    }
  }

  /* Salva il file XML restituito dal server. Torna true se il salvataggio è
     partito: chi chiama toglie la fattura dalla pila solo in quel caso, così
     un errore non la fa sparire dallo schermo. */
  window.scaricaFatturaXml = function (fattura) {
    try {
      var blob = new Blob([fattura.xml], { type: 'application/xml;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = fattura.nomeFile;
      document.body.appendChild(a);
      // Il link finto va tolto anche se il click salta, se no a ogni tentativo
      // fallito ne resta uno appeso alla pagina.
      try { a.click(); } finally {
        if (a.parentNode) a.parentNode.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 10000);
      }
      if (typeof sistemaOffline !== 'undefined' && sistemaOffline.mostraNotifica) {
        var quando = fattura.scadenza ? ' — scade il ' + fattura.scadenza.split('-').reverse().join('/') : '';
        sistemaOffline.mostraNotifica('Fattura ' + fattura.numero + ' scaricata' + quando, 4000, 'success');
      }
      return true;
    } catch (e) {
      console.error('Scaricamento fattura fallito:', e);
      alert('La fattura ' + fattura.numero + ' è stata emessa e il numero è bruciato, ' +
            'ma il file XML non si è salvato.\n\n' +
            'Il pulsante Scarica resta a destra: riprova. ' +
            'La copia PDF intanto è su Drive, nella cartella Fatture, ' +
            'col link sulla riga della vendita nel registro Negozi.');
      return false;
    }
  };


  /* ═══════════════════════════════════════════════════════════
     FATTURE IN ATTESA — RETE DI SICUREZZA

     Nel funzionamento normale questa pila resta VUOTA: l'XML lo salva il
     server su Drive e dal tablet non si scarica niente.

     Serve solo quando Drive non ha preso il file. Lì il numero di fattura è
     già bruciato e l'XML esiste unicamente nella risposta arrivata al tablet:
     se si perde quello, non esiste da nessuna parte. Allora compare la pillola
     a destra con dentro «Scarica», e il file parte quando la premi.

     Perché non parte da solo: un download che il codice avvia per conto suo,
     senza un tocco recente dell'utente, i browser lo rifiutano — Safari su
     iPad sempre, Chrome dal secondo in poi. E a.click() NON solleva niente
     quando viene bloccato, quindi un try/catch non se ne accorgerebbe:
     numero bruciato, notifica «scaricata», file mai arrivato.

     La lista sta in localStorage come la coda delle vendite: se il tablet si
     riavvia o la pagina si ricarica, le fatture da salvare sono ancora lì.
     ═══════════════════════════════════════════════════════════ */

  var FATT_CHIAVE = 'caramelle_fatture_attesa';

  function _fattLeggi() {
    try {
      var v = JSON.parse(localStorage.getItem(FATT_CHIAVE) || '[]');
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }

  function _fattScrivi(lista) {
    try { localStorage.setItem(FATT_CHIAVE, JSON.stringify(lista)); }
    catch (e) { console.error('Fatture in attesa non salvate:', e); }
  }

  function _fattContenitore() {
    var c = document.getElementById('fattureInAttesa');
    if (!c) {
      c = document.createElement('div');
      c.id = 'fattureInAttesa';
      document.body.appendChild(c);
    }
    return c;
  }

  /* Ridisegna la pila dalla lista salvata. */
  function _fattDisegna() {
    var c = _fattContenitore();
    c.innerHTML = '';
    _fattLeggi().forEach(function (f) {
      var pillola = document.createElement('div');
      pillola.className = 'fattura-attesa';

      var testo = document.createElement('span');
      testo.textContent = 'Fattura ' + f.numero;
      pillola.appendChild(testo);

      var bottone = document.createElement('button');
      bottone.type = 'button';
      bottone.textContent = 'Scarica';
      bottone.addEventListener('click', function () {
        // Qui c'è il tocco dell'utente: il download passa. Se però qualcosa
        // va storto la pillola resta, così il file non si perde comunque.
        if (window.scaricaFatturaXml(f)) _fattRimuovi(f.nomeFile);
      });
      pillola.appendChild(bottone);

      c.appendChild(pillola);
      pillola.offsetHeight;
      setTimeout(function () { pillola.classList.add('show'); }, 10);
    });
  }

  /* Il nomeFile è la chiave: stessa fattura riscaricata, stesso nome, nessun
     doppione nella pila. */
  function _fattRimuovi(nomeFile) {
    _fattScrivi(_fattLeggi().filter(function (x) { return x.nomeFile !== nomeFile; }));
    _fattDisegna();
  }

  window.fatturaInAttesa = function (fattura) {
    if (!fattura || !fattura.xml) return;
    var lista = _fattLeggi().filter(function (x) { return x.nomeFile !== fattura.nomeFile; });
    lista.push({
      numero: fattura.numero,
      nomeFile: fattura.nomeFile,
      xml: fattura.xml,
      scadenza: fattura.scadenza || null
    });
    _fattScrivi(lista);
    _fattDisegna();
  };

  // Al caricamento: quello che era rimasto da scaricare torna a farsi vedere.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', _fattDisegna);
  } else {
    _fattDisegna();
  }

  /* Il negozio nuovo si memorizza appena i dati sono completi, senza
     aspettare la vendita: se la sincronizzazione avviene più tardi
     l'anagrafica è già a posto. */
  window.memorizzaNegozioSeNuovo = function () {
    if (trovato) return;
    var n = window.datiNegozioCorrente();
    if (!n || !n.ragioneSociale || !n.piva) return;
    google.script.run
      .withSuccessHandler(function (r) {
        if (r && r.success) { trovato = n; elencoCaricato = false; caricaElencoNegozi(); }
      })
      .salvaNegozio(n);
  };

  document.addEventListener('DOMContentLoaded', function () {
    var c = campo('cliente');
    if (c) {
      c.addEventListener('change', cerca);
      c.addEventListener('blur', cerca);
    }
    collegaScadenze();
    var nf = campo('numeroFattura');
    if (nf) { nf.addEventListener('change', controllaNumero); nf.addEventListener('blur', controllaNumero); }
    var dc = campo('dataConsegna');
    if (dc) { dc.addEventListener('change', controllaDataConsegna); dc.addEventListener('input', controllaDataConsegna); }
    preparaDataConsegna();
    ['negRagione','negPiva','negIndirizzo','negCap','negComune','negProv','negSdi','negPec']
      .forEach(function (id) {
        var e = campo(id);
        if (e) e.addEventListener('blur', window.memorizzaNegozioSeNuovo);
      });
  });
})();
/* ═══════════════════════════════════════════════════════════
   STAMPANTE TERMICA BLUETOOTH (PT-210)

   Copia di cortesia su carta dello scontrino appena battuto. È uno strato
   aggiuntivo e basta: consuma i dati che il server ha già prodotto
   (risposta.stampa, costruita da _datiStampaScontrino_ in Code.gs) e non
   tocca né l'emissione Datacash, né i prezzi, né i totali, né la fattura.

   Regola non negoziabile: la carta non blocca mai niente. Stampante spenta,
   Bluetooth negato, foglio finito, errore a metà invio — la vendita resta
   registrata e lo scontrino fiscale resta emesso. Qui dentro ogni errore si
   ferma su un avviso che scompare da solo.

   Il collegamento vive quanto la scheda: Chrome apre il selettore Bluetooth
   solo dentro un gesto dell'utente, quindi non si può riagganciare da soli
   al caricamento. Si preme «Stampante» una volta a inizio giornata.
   ═══════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  // UUID del servizio seriale della PT-210 e caratteristica di scrittura.
  // Il filtro per servizio in requestDevice con questa stampante non funziona
  // (non lo mette in advertising): si chiede tutto e si dichiara il servizio
  // fra gli optionalServices, altrimenti dopo la connessione è irraggiungibile.
  var SERVIZIO = '49535343-fe7d-4ae5-8fa9-9fafd205e455';
  var CARATTERISTICA = '49535343-8841-43f4-a8d4-ecbe34729bb3';

  // Densità di stampa (comando DC2 # n = 0x12 0x23 n). Più basso = più
  // chiaro. Su carta diversa serve ritararla: si cambia questo numero, oppure
  // dalla console `stampante.densita(10)` che se la ricorda sul tablet.
  var DENSITA_DEFAULT = 8;
  var DENSITA_CHIAVE = 'caramelle_stampa_densita';

  // Font A su carta 58mm: 32 caratteri per riga, 48mm stampabili.
  var COLONNE = 32;

  var ESC = 0x1B, LF = 0x0A;

  /* La PT-210 non "vede" la carta: la sente con un sensore ottico che spara
     infrarosso e legge quanto torna indietro. Certe carte economiche hanno
     una patina che l'infrarosso se lo mangia: la stampante conclude che
     carta non ce n'è, suona e si rifiuta di stampare — col rotolo pieno
     davanti. Si riconosce da un dettaglio: girando il rotolo al contrario
     smette di suonare (il retro riflette) ma non scrive (il calore agisce
     solo sul lato trattato).
     Questi due comandi le dicono di smettere di guardare il sensore.

     QUELLO CHE COSTA: da qui in poi non avvisa più quando la carta finisce
     DAVVERO. Si stampa nel vuoto e lo scontrino si rifà.

     ⚠️ NON RIMETTERE false. Al banco si usa carta BLUE4EST, la termica senza
     fenoli col fondo grigio-azzurro: l'immagine la fa uno strato fisico, non
     il rivelatore chimico, e il sensore ottico non trova il riflesso che si
     aspetta da una carta bianca. Con false la stampante torna a dire che il
     rotolo è finito mentre è pieno. Vale la pena ridiscuterlo solo tornando
     a un rotolo bianco normale. */
  var IGNORA_SENSORE_CARTA = true;

  function comandiSensore(push) {
    if (!IGNORA_SENSORE_CARTA) return;
    push(new Uint8Array([ESC, 0x63, 0x33, 0x00]));  // niente segnale di fine carta
    push(new Uint8Array([ESC, 0x63, 0x34, 0x00]));  // non fermarti per il sensore
  }

  // Logo raster (GS v 0), lo stesso marchio della fattura convertito in
  // bitmap monocromatica: la termica non sa disegnare un PNG.
  var LOGO_B64 = "HXYwADAAkQAAAAAAAHgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf//gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/wfwAAAAAAAAAAAAAAAAAAAAAAAAB8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/APwAAAAAAAAAAAAAAAAAAAAAAAAD/gAAAAAAAAAAAAAAAAAAAAPwAAAAAAAAAAD+AHwAAAAAAAAAAAAAAAAAAAAAAAAP/wAAA4AAAAAAAAAAAAAAAAf4AAAAAAAAAAD8AH4AAAAAAAAAAAAAAAAAAAAAAAAP/4AAD/wAAAAAAAAAAAAAAA/8AAAAAAAAAAH4AD4AAAAAAAAAAAAAAAAAAAAAAAAf/8AAH/4AAAAAAAAAAAAAAA/8AAAAAAAAAAPwAD4AAAAAAAAAAAAAAAAAAAAAAAA/j8AAP/8AAAAAAAAAAAAAAB/+AAAAAAAAAAPgAB4AAAAAAAAAAAAAAAAAAAAAAAB+A+AAf/+AAAAAAAAAAAAAAB/+AAAAAAAAAAfAAB4AAAAAAAAAAAAAAAAAAAAAAAB8AfAA/gfAAAAAAAAAAAAAAB/+AAAAAAAAAA/AAB4AAAAAAAAAAAAAAAAAAAAAAAD4APAA+APAAAAAAAAAAAAEAB8eAAAAAAAAAA+AAB8AAAAAAAAAAAAAAAAAAAAAAADwAHgB8AHgAAAAAAAAAAB/gB4fAAAAAAAAAB+AAA8AAAAAAAAAAAAAAAAAAAAAAAHwAHgB4ADwAAAOAAAAAAD/wDwfAAAAAAAAAB8AAA8AAAAAAAAAAAAAAAAAAAAAAAHgADwD4ABwAAB/gAAAAAD/wDwPAAAAAAAAAD4AAA8AAAAAAAAAAAAAAAAAAAAAAAPAADwDwAB4AAD/4AAAAAH/4DwPAAAAAAAAAD4AAA8AAAAAAAAAAAAAAAAAAAAAAAPAABwHwAB4AAH/4AAAAAH/4DwPAAAAAAAAAHwAAA8AAAAAAAAAAAAAAAAAAAAAAAeAAB4HgAA4AAP/8AAAAAHx4DwPAAAAAAAAAHwAAA8AAAAAAAAAAAAAAAAAAAAAAAeAAA4HgAA8AAf/+AAAAAHh8DwPAAAAAAAAAHgAAA8AAAAAAAAAAAAAAAAAAAAAAA8AAA4PAAA8AA/g+AAAAAHh8DwPAAAAAAAAAPgAAA8AAAAAAAAAAAAAAAAAAAAAAA8AAA8PAAAcAA/AfAAAAAPB8DwPAAAAAAAAAPAAAA8AAAAAAAAAAAAAAAAAAAAAAA8AAA8PAAAcAB+APAAAAAPA8DwPAAAAAAAAAfAAAA8AAAAAAAAAAAAAAAAAAAAAAB4AAAcPAAAeAB8APAAAAAPA8DwPAAAAAAAAAfAAAA8AAAAAAAAAAAAAAAAAAAAAAB4AAAceAAAOAD4AHgAAAAPA8DwPAAAAAAAAAeAAAAcAAAAAAAAAAAAAAAAAAAAAABwAAAeeAAAOADwAHgAAAAPA8DwPAAAAAAAAA+AAAAcAAAAAAAAAAAAAAAAAAAAAADwAAAeeAAAOAHwAHgAAAAPA8DwPAAAAAAAAA+AAAAcAAAAAAAAAAAAAAAAAAAAAADwAAAO+AAAOAHgADwAAAAPA8BwPAAAAAAAAA+AAAAeAAAAAAAAAAAAAAAAAAAAAADgAAAP+AAAHAHgADwAAAAPA8BwPAAAAAAAAA8AAAAeAAAAAAAAAAAAAAAAAAAAAAHgAAAP8AAAHAPgADwAAAAPA8BwPAAAAAAAAB8AAAAeAAAAAAAAAAAAAAAAAAAAAAHgAAAP8AAAHAPAADwAAAAPA8BwPAAAAAAAAB8AAAAeAAAAAAAAAAAAAAAAAAAAAAHgAAAP8AAAHAPAABwAAAAPA8BwPAAAAAAAAB4AAAAeAAAAAAAAAAAAAAAAAAAAAAHAAAAH8AAAHgPAAB4AAAAPA8BwPAAAAAAAAB4AAAAeAAAAAAAAAAAAAAAAAAAAAAPAAAAH8AAADgeAAB4AAAAHA8BwPAAAAAAAAB4AAAAeAAAAAAAAAAAAAAAAAAAAAAPAAAAH8AAADgeAAB4AAAAHA8BwPAAAAAAAAD4AAAAeAAAAAAAAAAAAAAAAAAAAAAPAAAAH8AAADgeAAB4AAAAHA8A4PAAAAAAAAD4AAAAeAAAAAAAAAAAAAAAAAAAAAAOAAAAH4AAADgeAAA4AAAAHA8A4PAAAAAAAADwAAAAeAAAAAAAAAAAAAAAAAAAAAAOAAAAH4AAADw8AAA4AAAAHA8A4PAAAAAAAADwAAAAeAAAAAAAAAAAAAAAAAAAAAAOAAAAD4AAADw8AAA4AAAAHA8A4PAAAAAAAADwAAAAeAAAAAAAAAAAAAAAAAAAAAAeAAAAD4AAABw8AAA4AAAAHA8A4PAAAAAAAADwAAAAcAAAAAAAAAAAAAAAAAAAAAAeAAAAD4AAABw8AAA8AAAADg8A4PAAAAAAAADwAAAAcAAAAAAAAAAAAAAAAAAAAAAcAAAAD4AAABw4AAA8AAAADg8AYPAAAAAAAADgAAAAIAAAAAAAAAAAAAAAAAAAAAAcAAAAD4AAAB44AAA8AAAADg8AcPAAAAAAAAHgAAAAAAAAAAAAAAAAAAAAAAAAAAAcAAAAD4AAAB54AAA8AAAADg8AcPAAAAAAAAHgAAAAAAAAAAAAAAAAAAAAAAAAAAAcAAAAD4AAAA54AAA8AAAADg8AcOAAAAAAAAHgAAAAAAAAAAAAAAAAAAAAAAAAAAAcAAAAD4AAAA54AAAcAAAABg8AMOAAAAAAAAHgAAAAAAAAAAAAAAAAAAAAAAAAAAA8AAAAB4AAAA54AAAcAAAABw4AMOAAAAAAAAHgAAAAAAAAAAAAAAAAAAAAAAAAAAA8AAAAB4AAAA/4AAAcAAAABw4AOOAAAAAAAAHgAAAAAAAAAAAAAAAAAAAAAAAAAAA8AAAAB4AAAA/wAAAcAAAABw4AOOAAAAAAAAHgAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAB4AAAAfwAAAeAAAABw4AOeAAAAAAAAHAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAB4AAAAfwAAAeAAAAAw4AHeAAAAAAAAHAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAB4AAAAfwAAAeAAAAA54AH+AAAAAAAAHAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAB4AAAAfwAAAeAAAAA54AH+AAAAAAAAHAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAB4AAAAfwAAAeAAAAA54AH+AAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAB4AAAAfwAAAeAAAAAf4AH+AAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAB4AAAAfwAAAOAAAAAf4AD+AAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAB4AAAAPwAAAOAAAAAf4AD8AAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAAA4AAAAB4AAAAPwAAAOAAAAAf4AD8AAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAAB4AAAAB4AAAAPwAAAOAAAAAPwAD8AAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAAB4AAAAB8AAAAPwAAAOAAAAAPwAD8AAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAAB4AAAAB8AAAAPwAAAOAAAAAPwAB8AAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAB8AAAAPwAAAPAAAAAPwAB8AAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAB8AAAAPwAAAPAAAAAPwAB8AAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAB8AAAAPwAAAPAAAAAHwAB8AAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAA8AAAAPwAAAPAAAAAHwAB8AAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAA8AAAAHwAAAPAAAAAHwAB8AAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAA8AAAAHwAAAPAAAAAHwAB8AAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAA8AAAAHwAAAHAAAAAHgAB8AAAAAAAAPAAAAAAAAAAAAAAAAAAAAAAAAAAABwAAAAA8AAAAHwAAAHAAAAAHgAB8AAAAAAAAPgAAAAAAAAAAAAAAD4AAAAAAAAAABwAAAAA+AAAAHwAAAHAAAAAHgAB8AAAAAAAAHgAAAAAAAAAAAAAAH/j/AAAAAAAABwAAAAA+AAAAHwAAAHAAAAAHgAB8AAAAAAAAHgAAAAAAAAAAAAAAH///AAAAAAAABwAAAAA+AAAAHwAAAHAAAAAHgAD8AAAAAAAAHgAAAAAAAAAAAAAAH///AAAAAAAABwAAAAA+AAAAHwAAAHgAAAAPgAD8AAAAAAAAHgAAAAAAAAAfAAAAH///AAAAAAAABwAAAAA+AAAAHwAAAHgA8AAPwAD+AAAAAAAAHgAAAAAAAAD/8AAAH///AAAB8AAABwAAAAA+AAAAHwAAAHgH/gAPwAD+AAAAAAADngAAAAAAAAH//AAAH//+AAAH/wAABwAAAAA+AAAAHwAAAHgP/wAPwAD+AAAAAAAHjwAAAAAAAAP//gAAD/P+AAAf/8AAA4AAAAA+AAAAHwAAAHgP/wAP4AD+AAH+AAAHjwAAAAAAAAf//wAAD8D8AAA//+AAA4AAAAA+AAAADwAAAHgf/wAP4AD/AAf/AAAPjwAAAAAAAAf4f4AAD8D8AAA///AAA4AAAAA+AAAADwAAAHgf/wAf4AH/AA//AAAfjwAAAAAAAA/AD4AAD4D8AAB///gAA4AAAAA/AAAADwAAAHg//gAe8AHnAA//AAAfBwAAAAAAAA+AB8AAD4D4AAB8APwAA4AAAAA/AAAADwAAAHw+PgAecAHngB//AAA/B4AAAAAAAA+AA+AAB4D4AAD8ADwAA4AAAAA/AAAADwAAADw+PgAecAHngB//AAA/B4AAAAAAAA+AAfAAD4D4AAD4AB4AA4AAAAA/AAAADwAAADw8fAA8eAHDgB8fAAB+B4AAAAAAAA/AAfAAD4D4AAD4AB8AA4AAAAAfAAAADwAAADw8fAA8OAPDwB4+AAB+A8AAAAAAAA/gAPgAD4D4AAB8AA8AA8AAAAAfAAAADwAAADw++AA8PAPDwB4+AAD8A8AAAAAAAA/wAfgADwD4AAB+AA+AAcAAAAAfgAAADwAAADw/+AA8PAPBwB48AAD8A8AAAAAAAA/4A/gAHwD4AAB/AA+AAcAAAAAfgAAADwAAADw/8AB4HAfB4B58AAH4AeAAAAAAAA/+B/wAPwD4AAB/wB/AAcAAAAAfgAAADwAAADw/8AB4HgeB4B/8AAH4AeAAAAAAAB////wAfwD4AAD/4H/AA8AAAAAPgAAADwAAADwf8AB4HgeA4B/4AAP4AeAAAAAB8P////4A/wD8AAH////AD+AAAAAPwAAAD4AAADwf4AD4DgeA8B/4AAPwAPAAAAAB//////8D/gD+AAP////gH+AAAAAPwAAAD4AAAD4f4ADwDw+A8B/4AAfwAPAAAAAD/////////AB/wA/////wf+AAAAAH4AAAD4AAAD4/4ADwBw8AcB/wAAfgAHgAAAAD/////j//+AB//////////+AAAAAHwAAAB4AAAD7/8AHwB48AeA/wAA/gAHgAAAAH//gPwB//4AA//////+P///AAAAADwAAAB4AAAD///AHgB58AeB/wAA/AAHwAAAAH/4AAAA//gAAf///A/gH//vAAAAAAAAAAB4AAAD///8PgA98APD/wAA/AADwAAAAPwAAAAAP+AAAH//wAAAB/+PAAAAAAAAAAB4AAAB/4///gA/4APH/8AB+AAD4AAAAPwAAAAABgAAAB/+AAAAA/4HAAAAAAAAAAA4AAAB/wP//AAf4APP//gB+AAB4AAAAfgAAAAAAAAAAAAAAAAAAPAHgAAAAAAAAAAAAAAB/gD//AAf4AH/5/+B8AAA8AAAAfgAAAAAAAAAAAAAAAAAAAADAAAAAAAAAAAAAAAB/AAf/AAfwAH/w//78AAA+AAAA/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA+AAH+AAPwAD/AP//4AAAfAAAB/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA8AAA+AAPwAD+AB//4AAAPAAAB+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAHgAD8AAf9wAAAHwAAD+AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAAB4AAD8AAAAD4AAH8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABwAAA4AAAAB8AAf4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/AB/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf///gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAH///AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA8AAAAAAAAAYAAAAAwYAAAAAAwwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABgAAIBAAAAAYAAAAAwYAAAAAAwwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAAAMBgAAAAAAAAAAwAAAAAAAwwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAAAMBgAAAAAAAAAAwAAAAAAAwwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAADAAAMBgAAAAAAAAAAwAAAAAAAwwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/AfAZ4P4Pw/3+D8DeYPwAA8wYAYDB+AwwPwAAAAAAAAAAAAAAAAAAAAAAAAAAAABzg7wfcDAc4MBgHOD6Yc4AD3wYAYDDnAwwc4AAAAAAAAAAAAAAAAAAAAAAAAAAAADABgwcGDAwMMBgMDDgYAMADBwYAYGABgwwwMAAAAAAAAAAAAAAAAAAAAAAAAAAAAGADAYYGDBgMMBgYDDAYAEAGAwYAMGAAgwxgMAAAAAAAAAAAAAAAAAAAAAAAAAAAAGADAYYGDBgEMBgYBDAYH8AGAwYAMGA/gwxgEAAAAAAAAAAAAAAAAAAAAAAAAAAAAGADAYYGDB/8MBgf/DAYf8AGAwYAMMD/gwx/8AAAAAAAAAAAAAAAAAAAAAAAAAAAAGADAYYGDB/8MBgf/DAYYEAGAwYAGMDAgwx/8AAAAAAAAAAAAAAAAAAAAAAAAAAAAGADAYYGDBgAMBgYADAYwEAGAwYAGMGAgwxgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGADAYYGDBgAMBgYADAYwMAGAwYACYGBgwxgAAAAAAAAAAAAAAAAAAAAAAAAAAAAADABg4YGDAwAMBgMADAYwMADBwYADYGBgwwwAAAAAAAAAAAAAAAAAAAAAAAAAAAAADgBwwYGDA4EMBgOBDAY4cADjwYADwHDgww4EAAAAAAAAAAAAAAAAAAAAAAAAAAAAB/g/gYGDAf8Hw+H/DAYfkAB+wYABwD8gwwf8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAOAQCDADADweAwCAQGEAAYwQABgAwgggDAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";

  var dispositivo = null;
  var caratteristica = null;

  // ── stato della pillola ──────────────────────────────────────────────
  function pillola() { return document.getElementById('stampanteToggle'); }

  function aggiornaPillola(stato, testo) {
    var el = pillola();
    if (!el) return;
    el.className = 'stampante-toggle ' + stato;
    var t = el.querySelector('.status-text');
    if (t) t.textContent = testo;
  }

  function connessa() {
    return !!(caratteristica && dispositivo && dispositivo.gatt && dispositivo.gatt.connected);
  }

  function avvisa(messaggio, tipo) {
    try {
      if (typeof sistemaOffline !== 'undefined' && sistemaOffline.mostraNotifica) {
        sistemaOffline.mostraNotifica(messaggio, 4000, tipo || 'warning');
        return;
      }
    } catch (e) {}
    console.warn('Stampante: ' + messaggio);
  }

  // ── formattazione del testo ──────────────────────────────────────────

  // La termica lavora su una tabella a un byte: le lettere accentate
  // arriverebbero come due byte UTF-8 e uscirebbero come due caratteri a
  // caso. Si tolgono gli accenti prima di spedire — "Perù" diventa "Peru",
  // che è brutto ma leggibile, mentre "PerÃ¹" non è nessuna delle due cose.
  function ascii(testo) {
    var s = String(testo == null ? '' : testo);
    try { s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) {}
    return s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
            .replace(/[–—]/g, '-').replace(/€/g, 'EUR')
            .replace(/[^\x20-\x7E]/g, '');
  }

  // Riga "sinistra ..... destra" giustificata sulle 32 colonne. Se le due
  // parti non ci stanno si lascia comunque uno spazio: meglio una riga che
  // sfora che due parole appiccicate.
  function lr(sinistra, destra) {
    var s = ascii(sinistra), d = ascii(destra);
    var spazi = Math.max(1, COLONNE - s.length - d.length);
    return s + new Array(spazi + 1).join(' ') + d;
  }

  // Il nome del prodotto sta da solo sulla sua riga e può essere lungo:
  // si manda a capo sulle parole, non a metà di una.
  function aCapo(testo, larghezza) {
    var parole = ascii(testo).split(/\s+/).filter(function (p) { return p.length; });
    var righe = [], corrente = '';
    parole.forEach(function (p) {
      while (p.length > larghezza) {          // parola più lunga della riga
        if (corrente) { righe.push(corrente); corrente = ''; }
        righe.push(p.slice(0, larghezza));
        p = p.slice(larghezza);
      }
      if (!corrente) corrente = p;
      else if (corrente.length + 1 + p.length <= larghezza) corrente += ' ' + p;
      else { righe.push(corrente); corrente = p; }
    });
    if (corrente) righe.push(corrente);
    return righe.length ? righe : [''];
  }

  function euro(n) {
    var v = Number(n);
    if (!isFinite(v)) v = 0;
    return v.toFixed(2).replace('.', ',');
  }

  // ── costruzione del buffer ESC/POS ───────────────────────────────────

  function b64ToBytes(b64) {
    var bin = atob(b64), a = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
  }

  function densita() {
    var d;
    try { d = parseInt(localStorage.getItem(DENSITA_CHIAVE), 10); } catch (e) {}
    if (!isFinite(d) || d < 0 || d > 15) d = DENSITA_DEFAULT;
    return d;
  }

  function costruisci(dati) {
    var pezzi = [];
    var enc = new TextEncoder();
    var push = function (x) { pezzi.push(x instanceof Uint8Array ? x : enc.encode(x)); };
    var grassetto = function (on) { push(new Uint8Array([ESC, 0x45, on ? 0x01 : 0x00])); };
    var centro = function () { push(new Uint8Array([ESC, 0x61, 0x01])); };
    var sinistra = function () { push(new Uint8Array([ESC, 0x61, 0x00])); };

    push(new Uint8Array([ESC, 0x40]));                  // init
    comandiSensore(push);
    push(new Uint8Array([0x12, 0x23, densita()]));      // densità di stampa

    // Intestazione
    centro();
    push(b64ToBytes(LOGO_B64));
    push(new Uint8Array([LF]));
    grassetto(true);
    push("Az. Agr. Carbone\n");
    grassetto(false);
    // L'indirizzo su due righe: tutto di seguito fa 35 caratteri e la
    // stampante lo taglierebbe in mezzo alla provincia.
    push("Via Courtil 3\n");
    push("12020 Frassino (CN)\n");
    push("P.IVA 01614180626\n\n");

    // «DOCUMENTO COMMERCIALE / di vendita o prestazione» e' la formula del
    // documento fiscale: su una carta che all'Agenzia non e' mai arrivata
    // sarebbe una dichiarazione falsa stampata in grassetto. Quando la
    // fiscalita' e' spenta la testata lo dice subito, in cima, dove si legge
    // per primo — non solo in fondo.
    grassetto(true);
    push(dati.nonFiscale ? "DOCUMENTO NON FISCALE\n" : "DOCUMENTO COMMERCIALE\n");
    grassetto(false);
    push(dati.nonFiscale ? "promemoria di vendita\n\n" : "di vendita o prestazione\n\n");

    // Corpo
    sinistra();
    grassetto(true);
    push(lr("Descrizione", "Importo") + "\n");
    grassetto(false);

    (dati.righe || []).forEach(function (r) {
      // Nome del prodotto su riga sua, poi la sotto-riga rientrata con il
      // formato ("2 confezioni x 100g") e l'importo a destra.
      aCapo(r.nome, COLONNE).forEach(function (riga) { push(riga + "\n"); });
      push(lr("  " + (r.dettaglio || ''), euro(r.importo)) + "\n");
    });

    if (Number(dati.sconto) > 0) {
      push(lr("Sconto", "-" + euro(dati.sconto)) + "\n");
    }
    push("\n");

    // Totali. Sono quelli calcolati dal server e già certificati: qui non si
    // somma niente, si scrive.
    push(lr("Totale imponibile", euro(dati.imponibile)) + "\n");
    (dati.aliquote || []).forEach(function (a) {
      push(lr("Totale IVA " + a.aliquota + "%", euro(a.imposta)) + "\n");
    });
    grassetto(true);
    push(lr("TOTALE COMPLESSIVO", "EUR " + euro(dati.totale)) + "\n");
    grassetto(false);
    push(lr("Pagato " + (dati.contante ? "contante" : "elettronico"), euro(dati.totale)) + "\n\n");

    // Estremi del documento fiscale a cui questa carta si riferisce. Se la
    // fiscalita' era spenta quel documento non esiste, e al suo posto si
    // scrive cosa questa carta e' davvero: data e ora restano, perche' sono
    // l'unico riferimento per ritrovare la vendita nel registro.
    centro();
    if (dati.nonFiscale) {
      grassetto(true);
      push("Documento non fiscale\n");
      grassetto(false);
      if (dati.dataOra) push("del " + ascii(dati.dataOra) + "\n");
    } else {
      if (dati.progressivo) push("Documento N. " + ascii(dati.progressivo) + "\n");
      if (dati.dataOra) push("del " + ascii(dati.dataOra) + "\n");
    }
    push("\n");

    grassetto(true);
    push("Butta questo scontrino nella\n");
    push("carta, e' riciclabile!\n");
    grassetto(false);
    push(new Uint8Array([LF, LF, LF, LF]));             // avanza la carta

    var tot = 0;
    pezzi.forEach(function (p) { tot += p.length; });
    var buf = new Uint8Array(tot), o = 0;
    pezzi.forEach(function (p) { buf.set(p, o); o += p.length; });
    return buf;
  }

  // Saluto del mattino: appena la stampante è agganciata sputa una riga.
  // Serve a due cose in una — si vede subito che il collegamento regge
  // davvero (la pillola diventa verde anche se poi la carta è finita o la
  // densità è troppo bassa) e si controlla a occhio come stampa prima di
  // avere un cliente al banco. Se non esce niente, c'è qualcosa da sistemare
  // adesso, non alla prima vendita.
  function saluto() {
    var pezzi = [];
    var enc = new TextEncoder();
    var push = function (x) { pezzi.push(x instanceof Uint8Array ? x : enc.encode(x)); };
    push(new Uint8Array([ESC, 0x40]));
    comandiSensore(push);
    push(new Uint8Array([0x12, 0x23, densita()]));
    push(new Uint8Array([ESC, 0x61, 0x01]));           // centro
    push(new Uint8Array([ESC, 0x45, 0x01]));           // grassetto
    push("Buongiorno salsiccia!\n");
    push(new Uint8Array([ESC, 0x45, 0x00]));
    push(new Uint8Array([LF, LF, LF]));
    var tot = 0;
    pezzi.forEach(function (p) { tot += p.length; });
    var buf = new Uint8Array(tot), o = 0;
    pezzi.forEach(function (p) { buf.set(p, o); o += p.length; });
    return buf;
  }

  // ── invio ────────────────────────────────────────────────────────────

  // A blocchi di 100 byte con 40ms di pausa. La PT-210 non ha coda: se le si
  // rovescia addosso il buffer intero perde pezzi a metà scontrino.
  function invia(buf) {
    var CHUNK = 100;
    var i = 0;
    function passo() {
      if (i >= buf.length) return Promise.resolve();
      var fetta = buf.slice(i, i + CHUNK);
      i += CHUNK;
      var scrittura = caratteristica.properties && caratteristica.properties.writeWithoutResponse
        ? caratteristica.writeValueWithoutResponse(fetta)
        : caratteristica.writeValue(fetta);
      return scrittura.then(function () {
        return new Promise(function (r) { setTimeout(r, 40); });
      }).then(passo);
    }
    return passo();
  }

  // ── connessione ──────────────────────────────────────────────────────

  function scollega() {
    caratteristica = null;
    aggiornaPillola('assente', 'Stampante');
  }

  function connetti() {
    if (!navigator.bluetooth) {
      // Può dipendere dal browser (Safari e Chrome per iOS non lo hanno) o
      // dalla pagina che ci contiene. In entrambi i casi da qui non si apre
      // niente, e non serve mandare l'operatrice a frugare nelle impostazioni.
      avvisa('Bluetooth non disponibile in questa pagina', 'error');
      return Promise.resolve(false);
    }
    aggiornaPillola('attesa', 'Cerco...');
    return navigator.bluetooth.requestDevice({
      acceptAllDevices: true,
      optionalServices: [SERVIZIO]
    }).then(function (d) {
      dispositivo = d;
      // Se la stampante si spegne o esce dal raggio, la pillola torna grigia
      // da sola: così non si scopre che era caduta al primo scontrino perso.
      dispositivo.addEventListener('gattserverdisconnected', scollega);
      return dispositivo.gatt.connect();
    }).then(function (server) {
      return server.getPrimaryService(SERVIZIO);
    }).then(function (s) {
      return s.getCharacteristic(CARATTERISTICA);
    }).then(function (c) {
      caratteristica = c;
      aggiornaPillola('connessa', 'Stampante');
      avvisa('Stampante collegata', 'success');
      // Il saluto è in coda alla connessione, non davanti: se la carta è
      // finita la stampante resta collegata lo stesso e la giornata parte.
      return invia(saluto()).catch(function (e) {
        console.error('Saluto non stampato:', e);
      }).then(function () { return true; });
    }).catch(function (e) {
      console.error('Stampante non collegata:', e);
      scollega();
      // requestDevice rifiutata dall'operatrice: non è un guasto, non si urla.
      if (!(e && e.name === 'NotFoundError')) avvisa('Stampante non collegata', 'error');
      return false;
    });
  }

  function alterna() {
    if (connessa()) {
      try { dispositivo.gatt.disconnect(); } catch (e) {}
      scollega();
      avvisa('Stampante scollegata', 'info');
      return;
    }
    connetti();
  }

  // ── stampa di uno scontrino ──────────────────────────────────────────

  // Chiamata dal gestore della risposta di salvaDati. `dati` è risposta.stampa:
  // arriva solo per i Privati e solo se lo scontrino fiscale è stato emesso.
  function stampa(dati) {
    if (!dati || !dati.righe || !dati.righe.length) return Promise.resolve(false);
    if (!connessa()) {
      avvisa('Stampante non connessa, scontrino non stampato', 'warning');
      return Promise.resolve(false);
    }
    var buf;
    try {
      buf = costruisci(dati);
    } catch (e) {
      console.error('Scontrino non composto:', e);
      avvisa('Scontrino non stampato', 'warning');
      return Promise.resolve(false);
    }
    return invia(buf).then(function () {
      return true;
    }).catch(function (e) {
      console.error('Scontrino non stampato:', e);
      // Una scrittura fallita di solito vuol dire connessione caduta.
      if (!connessa()) scollega();
      avvisa('Stampante non ha risposto, scontrino non stampato', 'warning');
      return false;
    });
  }

  /* ── taratura: si apre tenendo premuta la pillola ──────────────────
     Non ha un pulsante suo perche' si usa due volte l'anno, quando cambia
     la carta, e un tasto in piu' sul banco e' un tasto in piu' da sfiorare
     per sbaglio con la coda davanti. Mezzo secondo di pressione non lo si
     fa per caso. */
  var TENUTA_MS = 500;
  var timerTenuta = null, tenuto = false;

  function taratura()  { return document.getElementById('tarataturaStampante'); }
  function vociTaratura() {
    return {
      valore: document.getElementById('densitaValore'),
      meno:   document.getElementById('btnDensitaMeno'),
      piu:    document.getElementById('btnDensitaPiu'),
      prova:  document.getElementById('btnStampaProva'),
      stato:  document.getElementById('tarataturaStato')
    };
  }

  function disegnaTaratura() {
    var v = vociTaratura();
    if (!v.valore) return;
    var d = densita();
    v.valore.textContent = String(d);
    if (v.meno) v.meno.disabled = (d <= 0);
    if (v.piu)  v.piu.disabled  = (d >= 15);
  }

  function apriTaratura() {
    var t = taratura();
    if (!t) return;
    t.style.display = 'flex';
    // Il .show fa la dissolvenza: va messo dopo che l'elemento esiste a
    // schermo, se no il browser salta l'animazione.
    setTimeout(function () { t.classList.add('show'); }, 10);
    disegnaTaratura();
    var v = vociTaratura();
    if (v.stato) {
      v.stato.textContent = connessa() ? '' : 'Stampante non collegata';
      v.stato.className = 'satispay-riga' + (connessa() ? '' : ' rosso');
    }
  }

  function chiudiTaratura() {
    var t = taratura();
    if (!t) return;
    t.classList.remove('show');
    setTimeout(function () { t.style.display = 'none'; }, 300);
  }

  function cambiaDensita(delta) {
    var d = densita() + delta;
    if (d < 0) d = 0;
    if (d > 15) d = 15;
    try { localStorage.setItem(DENSITA_CHIAVE, String(d)); } catch (e) {}
    disegnaTaratura();
  }

  function stampaProva() {
    var v = vociTaratura();
    if (!connessa()) {
      if (v.stato) {
        v.stato.textContent = 'Collega prima la stampante';
        v.stato.className = 'satispay-riga rosso';
      }
      return;
    }
    if (v.prova) { v.prova.disabled = true; v.prova.textContent = 'Sto stampando...'; }
    if (v.stato) { v.stato.textContent = ''; v.stato.className = 'satispay-riga'; }
    window.stampante.prova().then(function (esito) {
      if (v.prova) { v.prova.disabled = false; v.prova.textContent = 'Stampa una prova'; }
      if (v.stato && !esito) {
        v.stato.textContent = 'Non e\' uscito niente: guarda la carta e il collegamento';
        v.stato.className = 'satispay-riga rosso';
      }
    }, function () {
      if (v.prova) { v.prova.disabled = false; v.prova.textContent = 'Stampa una prova'; }
      if (v.stato) {
        v.stato.textContent = 'La stampante non ha risposto';
        v.stato.className = 'satispay-riga rosso';
      }
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var el = pillola();
    if (!el) return;

    // Tenuta lunga: apre la taratura e ANNULLA il click, se no aprirebbe il
    // pannello e insieme staccherebbe la stampante.
    var inizia = function () {
      tenuto = false;
      if (timerTenuta) clearTimeout(timerTenuta);
      timerTenuta = setTimeout(function () { tenuto = true; apriTaratura(); }, TENUTA_MS);
    };
    var finisce = function () {
      if (timerTenuta) { clearTimeout(timerTenuta); timerTenuta = null; }
    };
    el.addEventListener('touchstart', inizia, { passive: true });
    el.addEventListener('touchend', finisce);
    el.addEventListener('touchmove', finisce);
    el.addEventListener('mousedown', inizia);
    el.addEventListener('mouseup', finisce);
    el.addEventListener('mouseleave', finisce);

    var chiudi = document.getElementById('btnChiudiTaratura');
    if (chiudi) chiudi.addEventListener('click', chiudiTaratura);
    var t = taratura();
    if (t) t.addEventListener('click', function (e) { if (e.target === t) chiudiTaratura(); });
    var v = vociTaratura();
    if (v.meno)  v.meno.addEventListener('click', function () { cambiaDensita(-1); });
    if (v.piu)   v.piu.addEventListener('click', function () { cambiaDensita(1); });
    if (v.prova) v.prova.addEventListener('click', stampaProva);

    el.addEventListener('click', function () {
      if (tenuto) { tenuto = false; return; }   // era una tenuta, non un tocco
      alterna();
    });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alterna(); }
    });
    // Niente Web Bluetooth in questa pagina: pillola rossa con scritto
    // «Bluetooth», che è la cosa che manca. «No BT» si leggeva come "il
    // Bluetooth è spento", e mandava a cercare un interruttore che non c'entra.
    if (!navigator.bluetooth) aggiornaPillola('nonDisponibile', 'Bluetooth');
  });

  // Superficie pubblica: la stampa la chiama il gestore della vendita,
  // il resto serve per tarare la stampante dalla console del tablet.
  window.stampante = {
    stampa: stampa,
    connetti: connetti,
    connessa: connessa,
    densita: function (n) {
      if (n === undefined) return densita();
      try { localStorage.setItem(DENSITA_CHIAVE, String(n)); } catch (e) {}
      return densita();
    },
    // Scontrino di prova con i dati finti, per regolare la densità senza
    // dover vendere qualcosa.
    prova: function () {
      return stampa({
        righe: [
          { nome: 'Ghiaie', dettaglio: '2 confezioni x 100g', importo: 14 },
          { nome: 'Sassolini del Varaita', dettaglio: '1 confezione x 100g', importo: 7 },
          { nome: 'Nibs', dettaglio: 'sfuso 100g', importo: 3.5 }
        ],
        sconto: 0, imponibile: 22.27,
        aliquote: [{ aliquota: 10, imponibile: 22.27, imposta: 2.23 }],
        totale: 24.5, contante: true,
        progressivo: 'PROVA', dataOra: 'prova di stampa'
      });
    },
    // La stessa prova, ma com'esce a fiscalita' spenta: serve a vedere che i
    // due fogli non si somiglino troppo, prima di averne uno in mano al banco.
    provaNonFiscale: function () {
      return stampa({
        righe: [
          { nome: 'Ghiaie', dettaglio: '2 confezioni x 100g', importo: 14 },
          { nome: 'Nibs', dettaglio: 'sfuso 100g', importo: 3.5 }
        ],
        sconto: 0, imponibile: 15.91,
        aliquote: [{ aliquota: 10, imponibile: 15.91, imposta: 1.59 }],
        totale: 17.5, contante: true,
        nonFiscale: true, progressivo: '', dataOra: 'prova di stampa'
      });
    }
  };
})();


/* ═════ SATISPAY — IL LATO BANCO ═══════════════════════════════════
   Il QR non compare qui: compare sullo schermo girato verso il cliente,
   che è un'altra pagina su un altro dispositivo. Da questa parte c'è solo
   una riga che dice a che punto siamo, e il pulsante «Registra Vendita»
   che si accende quando il cliente ha pagato.

   I due schermi non si parlano fra loro — sono due browser diversi, e in
   mezzo c'è internet. Parlano tutti e due col motore, che tiene una riga
   di stato condivisa: qui la si scrive, di là la si legge.

   Il QR si chiede DA SOLO appena si sceglie Satispay, e si rifà da solo
   se il carrello cambia: un codice creato per 12,40 e lasciato a schermo
   mentre il totale diventa 19,00 farebbe pagare al cliente la cifra
   sbagliata. Per questo il QR insegue sempre il totale, e per questo si
   aspetta un attimo prima di crearlo — se no battere tre prodotti di fila
   creerebbe e annullerebbe tre pagamenti.

   Regola: il pulsante «Registra Vendita» si spegne SOLO mentre c'è un QR
   vivo a schermo. Se il cliente paga inquadrando il QR fisso del banco —
   come si è sempre fatto — qui non passa niente e non si blocca niente.
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var RITMO_MS = 2000;          // ogni quanto si chiede al motore com'è andata
  var RITMO_GUASTO_MS = 4000;   // se il motore non risponde, si rallenta
  var ATTESA_TOTALE_MS = 1200;  // quanto si aspetta che il carrello si fermi

  // fermo · chiedendo · attesa (QR vivo) · pagato · errore
  var stato = 'fermo';
  var importo = 0;
  var messaggio = '';
  // Il motore dice che c'e' gia' un pagamento vivo, ma questo tablet non e'
  // quello che l'ha creato — pagina ricaricata, o un altro dispositivo.
  // Senza questo il pulsante offriva "Riprova", che riprovava e si
  // ribeccava lo stesso rifiuto: un vicolo cieco finche' il QR non scadeva.
  var altruiInCorso = false;
  // L'identificativo del pagamento che il MOTORE ha visto accettato. E' la
  // sola prova che quei soldi sono arrivati davvero: senza, nel registro
  // resta scritto "Satispay" e nessuno puo' piu' controllare se e' vero.
  var riferimentoPagato = '';
  // Il cliente ha inquadrato e poi ha detto di no, o e' uscito dall'app.
  // Si tiene a parte invece di guardare il testo del messaggio: gli stati
  // non si riconoscono dalle parole che capita di averci scritto sopra.
  var annullatoDalCliente = false;
  var timer = null;             // il giro di domande al motore
  var timerTotale = null;       // l'attesa che il carrello si fermi
  var importoFisso = 0;         // la cifra per cui il QR fisso e' a schermo
  var pagatoColCartoncino = false;   // ha pagato il cartoncino, non lo schermo
  var timerCartoncino = null;        // il giro che cerca il pagamento col cartoncino
  var daQuandoCartoncino = 0;        // da che momento cercarlo

  function motore(azione, args) {
    if (typeof window.__CHIAMA__ !== 'function') {
      return Promise.reject(new Error('Motore non collegato: ricarica la pagina'));
    }
    return window.__CHIAMA__(azione, args || []);
  }

  function blocco()  { return document.getElementById('satispayBlocco'); }
  function bottone() { return document.getElementById('btnSatispayChiedi'); }
  function riga()    { return document.getElementById('satispayStato'); }

  /* Vedi la gemella in fondo al file: se il tablet ha in cache l'index.html
     di ieri, questo pezzo di pagina non c'è, e un QR mandato al cliente
     bloccherebbe la vendita senza lasciare a schermo il modo di annullarla. */
  function pronto() { return !!(blocco() && bottone() && riga()); }

  /* Il pulsante «Registra Vendita» vero, quello visibile: è lo stesso che
     cerca invia(), così non si finisce a spegnerne uno nascosto. */
  function pulsanteVendita() {
    var tutti = document.querySelectorAll('.submit-btn');
    for (var i = 0; i < tutti.length; i++) {
      if (!tutti[i].closest('.hidden')) return tutti[i];
    }
    return document.getElementById('btnRegistraVendita');
  }

  function euro(n) {
    return '€' + Number(n || 0).toFixed(2).replace('.', ',');
  }

  function totaleAschermo() {
    var el = document.getElementById('totale');
    if (!el) return 0;
    return parseFloat(el.textContent.replace('€', '').replace(',', '.')) || 0;
  }

  /* ─── quello che si vede ───────────────────────────────────────── */

  function disegna() {
    var b = blocco(), p = bottone(), r = riga();
    if (!b || !p || !r) return;

    var attivo = (metodoPagamentoSelezionato === 'Satispay');

    // Il pulsante serve solo per annullare o per riprovare: chiedere il QR
    // non è più un gesto, succede da sé.
    if (stato === 'attesa') {
      p.textContent = 'Annulla il pagamento';
      p.className = 'satispay-btn annulla';
      p.disabled = false;
      p.classList.remove('hidden');
    } else if (stato === 'errore' && annullatoDalCliente) {
      // Come la carta rifiutata su SumUp: una cosa sola che dice cos'e'
      // successo E cosa fa se la premi. Prima «Pagamento annullato» stava
      // in piccolo nella riga sotto e il pulsante diceva solo «Riprova»:
      // due cose da mettere insieme con un cliente davanti.
      p.textContent = 'Annullato — Riprova';
      p.className = 'satispay-btn annulla pieno';
      p.disabled = false;
      p.classList.remove('hidden');
    } else if (stato === 'errore') {
      p.textContent = altruiInCorso ? 'Annulla il pagamento in corso' : 'Riprova';
      p.className = 'satispay-btn' + (altruiInCorso ? ' annulla' : '');
      p.disabled = false;
      p.classList.remove('hidden');
    } else if (stato === 'chiedendo') {
      p.textContent = 'Un momento...';
      p.className = 'satispay-btn';
      p.disabled = true;
      p.classList.remove('hidden');
    } else {
      p.className = 'satispay-btn hidden';
    }

    // Se lo dice gia' il pulsante, qui sotto non si ripete. L'unica cosa
    // che il verde non puo' dire e' COME ha pagato: col cartoncino il
    // cliente ha gia' finito e non sta piu' guardando lo schermo.
    var testoRiga = annullatoDalCliente ? '' : messaggio;
    if (stato === 'pagato' && pagatoColCartoncino) {
      testoRiga = 'Pagato col QR del banco';
    }
    r.textContent = testoRiga;
    r.className = 'satispay-riga' +
      ((stato === 'errore' && !annullatoDalCliente) ? ' rosso' : '');

    // Niente da premere e niente da leggere: il blocco sparisce del tutto
    // invece di restare a schermo come una fascia vuota. Serve da quando la
    // fiscalita' spenta non scrive piu' niente qui sotto.
    b.classList.toggle('hidden',
      !attivo || (p.classList.contains('hidden') && !testoRiga));

    // Il pulsante Satispay dice da solo com'e' andata: VERDE se il cliente
    // ha pagato, ROSSO se qualcosa non e' andato. Torna arancione appena si
    // riparte. E' l'unico avviso che resta a schermo, e non c'e' niente da
    // leggere per sapere se si puo' andare avanti — il perche', quando
    // serve, sta nella riga qui sotto.
    //
    // Rosso vuol dire "questo pagamento non c'e' stato, fai qualcosa".
    // Mentre il QR e' ancora vivo e il motore fa i capricci il pulsante
    // resta arancione, anche se la riga lo dice: li' il cliente puo' ancora
    // pagare da un momento all'altro, e dare per fallito un pagamento che
    // magari sta riuscendo sarebbe peggio che non dire niente.
    var tasto = document.getElementById('btnSatispay');
    if (tasto) {
      var suDiLui = (metodoPagamentoSelezionato === 'Satispay');
      if (suDiLui && stato === 'pagato') {
        tasto.classList.add('pagato');
        tasto.classList.remove('guasto');
      } else if (suDiLui && stato === 'errore') {
        tasto.classList.add('guasto');
        tasto.classList.remove('pagato');
      } else {
        tasto.classList.remove('pagato');
        tasto.classList.remove('guasto');
      }
    }

    aggiornaPulsanteVendita();
  }

  /**
   * «Registra Vendita» resta spento finché il cliente non ha pagato.
   *
   * Si spegne SOLO nello stato 'attesa', cioè con un QR vivo sullo schermo
   * del cliente: registrare in quel momento vorrebbe dire dare per
   * incassato un pagamento che il cliente può ancora confermare o no.
   *
   * In ogni altro stato — compreso un guasto, la rete giù, un annullamento
   * — il pulsante torna acceso. È voluto: un difetto del gestionale non
   * deve mai poter fermare la fila al banco.
   */
  function aggiornaPulsanteVendita() {
    // Il pulsante «Registra Vendita» ha un padrone solo: la funzione del
    // gestionale, che guarda TUTTE le condizioni insieme — carrello, metodo
    // di pagamento, Satispay e SumUp. Qui ci si limita a svegliarla.
    //
    // Prima invece questo modulo lo spegneva da se' con l'opacita', e SumUp
    // faceva lo stesso: due mani sullo stesso interruttore, ognuna che non
    // sapeva cosa avesse deciso l'altra.
    if (typeof aggiornaPulsanteDinamico === 'function') aggiornaPulsanteDinamico();
  }

  /* ─── il ciclo di attesa ───────────────────────────────────────── */

  function ferma() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (timerCartoncino) { clearTimeout(timerCartoncino); timerCartoncino = null; }
  }

  /**
   * Col cartoncino il gestionale non riceve nessuna conferma: deve andarsela
   * a cercare. Si guarda sul conto se e' arrivato un pagamento di questo
   * importo dopo che si e' cominciato ad aspettare.
   *
   * Ogni tre secondi, e solo finche' si e' in 'manuale': se al banco si
   * cambia metodo o si registra, il giro finisce da se'.
   */
  function cercaCartoncino() {
    if (timerCartoncino) { clearTimeout(timerCartoncino); timerCartoncino = null; }
    if (stato !== 'manuale' || metodoPagamentoSelezionato !== 'Satispay') return;

    motore('satispayCartoncino', [importo, daQuandoCartoncino]).then(function (r) {
      if (stato !== 'manuale') return;
      if (r && r.success && r.pagato) {
        stato = 'pagato';
        riferimentoPagato = r.id || '';
        pagatoColCartoncino = true;
        segnaIncassoRicevuto('Satispay', importo);
        messaggio = '';
        disegna();
        return;
      }
      timerCartoncino = setTimeout(cercaCartoncino, 3000);
    }, function () {
      if (stato !== 'manuale') return;
      timerCartoncino = setTimeout(cercaCartoncino, 5000);
    });
  }

  function guarda() {
    ferma();
    motore('satispayStato', []).then(function (s) {
      if (stato !== 'attesa') return;

      if (!s || !s.success) {
        messaggio = 'Satispay: ' + ((s && s.errore) || 'non risponde') + ' — il QR è ancora a schermo';
        disegna();
        timer = setTimeout(guarda, RITMO_GUASTO_MS);
        return;
      }

      if (s.stato === 'pagato') {
        stato = 'pagato';
        importo = s.importo;
        riferimentoPagato = s.id || '';
        segnaIncassoRicevuto('Satispay', s.importo);
        // Pagato col cartoncino invece che con lo schermo: la riga sotto lo
        // dice, perche' al banco cambia una cosa — il cliente non sta piu'
        // guardando il monitor, ha gia' finito.
        pagatoColCartoncino = !!s.cartoncino;
        // Nessuna frase: lo dice il pulsante Satispay diventando verde.
        // Una riga di testo in piu' e' una cosa da leggere proprio nel
        // momento in cui si ha il cliente davanti e le mani occupate.
        messaggio = '';
        disegna();
        return;
      }

      if (s.stato === 'scaduto' || s.stato === 'annullato' || s.stato === 'attesa') {
        stato = 'errore';
        // «annullato» vuol dire che il CLIENTE ha detto di no nell'app, o e'
        // uscito senza pagare. Non l'ha deciso nessuno al banco, quindi va
        // detto forte: se sparisse in silenzio si resterebbe ad aspettare un
        // pagamento che non arrivera' mai.
        annullatoDalCliente = (s.stato === 'annullato');
        messaggio = (s.stato === 'scaduto')
          ? 'Il codice è scaduto: premi Riprova'
          : 'Pagamento annullato dal cliente';
        disegna();
        return;
      }

      // Ne' cifra ne' conto alla rovescia, come su SumUp: la cifra il
      // cliente ce l'ha davanti nell'app, e il timer metteva fretta a chi
      // sta pagando senza dire niente a chi sta al banco.
      messaggio = 'In attesa che il cliente confermi';
      if (s.errore) messaggio += ' (rete instabile)';
      disegna();
      timer = setTimeout(guarda, RITMO_MS);

    }, function () {
      if (stato !== 'attesa') return;
      messaggio = 'Motore non raggiungibile — il QR è ancora a schermo';
      disegna();
      timer = setTimeout(guarda, RITMO_GUASTO_MS);
    });
  }

  /* ─── chiedere e annullare ─────────────────────────────────────── */

  function chiedi() {
    var totale = totaleAschermo();
    if (!(totale > 0)) return;
    if (!pronto()) return;

    stato = 'chiedendo';
    messaggio = 'Sto preparando il QR...';
    disegna();

    var cliente = (document.getElementById('cliente') || {}).value || '';

    motore('satispayAvvia', [totale, cliente.trim()]).then(function (s) {
      if (!s || !s.success) {
        annullatoDalCliente = false;
        // Lo schermo del cliente e' spento. Non e' un guasto e non deve
        // diventare un tasto rosso: e' una scelta che si fa al banco quando
        // la batteria e' agli sgoccioli. Il gestionale smette di guidare
        // Satispay — nessun pagamento creato, niente da annullare, vendita
        // registrabile — e si incassa col cartellino di carta.
        if (s && s.schermoSpento) {
          altruiInCorso = false;
          stato = 'manuale';
          // Da quando cercare il pagamento: adesso. Il cliente sta per
          // inquadrare il cartoncino, non l'ha fatto un'ora fa.
          daQuandoCartoncino = Date.now();
          importo = totaleAschermo();
          messaggio = s.errore || 'Schermo spento: fai inquadrare il cartellino sul banco.';
          disegna();
          cercaCartoncino();
          return;
        }
        stato = 'errore';
        altruiInCorso = !!(s && s.inCorso);
        messaggio = (s && s.errore) || 'Satispay non ha accettato la richiesta';
        disegna();
        return;
      }
      altruiInCorso = false;
      riferimentoPagato = '';
      annullatoDalCliente = false;
      pagatoColCartoncino = false;
      stato = 'attesa';
      importo = s.importo;
      // Che il QR sia a schermo lo si vede: e' sullo schermo. La riga dice
      // la sola cosa che al banco non si vede, cioe' che si sta aspettando.
      messaggio = 'In attesa che il cliente confermi';
      disegna();
      timer = setTimeout(guarda, RITMO_MS);

    }, function () {
      // Senza rete il pagamento non si può creare. Non è un guasto del
      // gestionale: si incassa col QR fisso del banco come sempre, e la
      // vendita si registra normalmente.
      stato = 'errore';
      messaggio = 'Satispay non raggiungibile: incassa col QR fisso del banco';
      disegna();
    });
  }

  function annulla(poiRifai) {
    ferma();
    stato = 'chiedendo';
    messaggio = 'Sto annullando...';
    disegna();

    motore('satispayAnnulla', []).then(function (s) {
      altruiInCorso = false;
      if (poiRifai) { stato = 'fermo'; messaggio = ''; chiedi(); return; }
      stato = (s && s.success) ? 'fermo' : 'errore';
      messaggio = (s && s.success) ? '' : ((s && s.errore) || 'Annullamento non riuscito');
      disegna();
      // Fiscalità spenta mentre il QR era vivo: adesso che l'annullo è
      // tornato si può mettere quello fisso al suo posto. Prima no — i due
      // scriverebbero sullo schermo del cliente nell'ordine sbagliato.
      if (stato === 'fermo' && !fiscalitaAccesa()) { importoFisso = 0; mostraFisso(); }
    }, function () {
      stato = 'errore';
      messaggio = 'Annullamento non riuscito: controlla lo schermo del cliente';
      disegna();
    });
  }

  /* ─── FISCALITÀ SPENTA ──────────────────────────────────────────
     Il gestionale smette di guidare il pagamento: nessun pagamento creato
     su Satispay, nessuna domanda sullo stato, nessuna vendita bloccata ad
     aspettare una conferma che non arriverà. Al cliente si mostra il QR
     FISSO del banco, e a dire se i soldi sono arrivati è chi sta in cassa.

     Il typeof è voluto: i banchi di prova caricano il solo modulo, e senza
     guardia partirebbe un ReferenceError come quello che il 5 settembre ha
     buttato via diciotto vendite. Nel dubbio si risponde «accesa», cioè si
     tengono tutte le protezioni. */
  function fiscalitaAccesa() {
    return (typeof fiscalitaAttiva === 'function') ? fiscalitaAttiva() : true;
  }

  function mostraFisso() {
    var totale = totaleAschermo();

    // Satispay lasciato, o carrello svuotato: lo schermo del cliente torna
    // in attesa. Un QR dimenticato lì è un invito a pagare due volte.
    if (metodoPagamentoSelezionato !== 'Satispay' || !(totale > 0)) {
      if (importoFisso > 0) {
        importoFisso = 0;
        motore('satispayLibera', []).then(function () {}, function () {});
      }
      stato = 'fermo';
      messaggio = '';
      disegna();
      return;
    }

    if (stato === 'fisso' && Math.abs(importoFisso - totale) < 0.005) return;

    importoFisso = totale;
    stato = 'fisso';
    // Niente da scrivere: la bandierina rossa in cima allo schermo dice
    // gia' che la fiscalita' e' sospesa, e ripeterlo qui sotto e' una riga
    // da leggere col cliente davanti che non aggiunge niente.
    messaggio = '';
    disegna();
    motore('satispayFisso', [totale]).then(function (esito) {
      if (stato !== 'fisso') return;
      if (esito && esito.success === false) {
        messaggio = esito.errore || 'QR fisso non configurato';
        disegna();
      }
    }, function () {
      if (stato !== 'fisso') return;
      messaggio = 'Motore non raggiungibile: usa il QR fisso di carta sul banco';
      disegna();
    });
  }

  /**
   * Decide che cosa deve esserci sullo schermo del cliente, adesso.
   *
   * La chiamano sia la scelta del metodo sia ogni modifica del carrello, e
   * si prende un attimo prima di agire: mentre si battono tre prodotti il
   * totale cambia tre volte, e non ha senso creare e annullare tre
   * pagamenti su Satispay per arrivare allo stesso posto.
   */
  function valuta() {
    if (timerTotale) { clearTimeout(timerTotale); timerTotale = null; }

    if (!fiscalitaAccesa()) { mostraFisso(); return; }

    if (metodoPagamentoSelezionato !== 'Satispay') return;
    if (stato === 'pagato' || stato === 'chiedendo') return;
    // Schermo spento: si e' gia' chiesto una volta e la risposta e' stata no.
    // Rifare la domanda a ogni prodotto battuto vuol dire una chiamata al
    // motore per niente, tutto il giorno. Si riparte toccando di nuovo
    // Satispay — che e' anche il gesto che si fa se lo schermo torna acceso.
    if (stato === 'manuale') return;

    var totale = totaleAschermo();

    // Carrello svuotato con un QR a schermo: quel codice non deve
    // sopravvivere al carrello per cui era nato.
    if (!(totale > 0)) {
      if (stato === 'attesa') annulla(false);
      return;
    }

    // Il QR che c'è è già quello giusto.
    if (stato === 'attesa' && Math.abs(importo - totale) < 0.005) return;

    timerTotale = setTimeout(function () {
      timerTotale = null;
      if (metodoPagamentoSelezionato !== 'Satispay') return;
      if (stato === 'attesa') annulla(true);   // annulla il vecchio e rifà
      else chiedi();
    }, ATTESA_TOTALE_MS);
  }

  /* ─── quello che chiama il resto del gestionale ─────────────────── */

  // Il metodo di pagamento è cambiato. Scegliendo Satispay il QR parte da
  // solo; lasciandolo, un QR ancora vivo va spento — il cliente sta per
  // pagare in un altro modo e nessuno deve poterlo inquadrare per sbaglio.
  function cambiaMetodo() {
    if (metodoPagamentoSelezionato === 'Satispay') {
      if (stato === 'errore' || stato === 'manuale') { stato = 'fermo'; messaggio = ''; }
      disegna();
      valuta();
    } else {
      if (timerTotale) { clearTimeout(timerTotale); timerTotale = null; }
      if (stato === 'fisso') { mostraFisso(); return; }
      if (stato === 'attesa') annulla(false);
      else if (stato === 'errore' || stato === 'pagato' || stato === 'manuale') {
        stato = 'fermo'; messaggio = '';
      }
      disegna();
    }
  }

  // Il carrello è cambiato: il QR insegue il totale.
  function totaleCambiato() {
    valuta();
  }

  // Perché la vendita non si può registrare adesso. null = si può.
  // Il pulsante è già spento, ma invia() lo richiede lo stesso: due
  // serrature sulla stessa porta, perché quella che conta è questa.
  function motivoBlocco() {
    if (metodoPagamentoSelezionato !== 'Satispay') return null;

    /* Il QR non e' ancora comparso. Dura un attimo, ma in quell'attimo il
       tasto era VERDE: si poteva registrare una vendita Satispay che
       nessuno aveva ancora avuto modo di pagare. */
    if (stato === 'chiedendo') {
      return 'Sto ancora preparando il QR.\n\nAspetta che compaia sullo schermo del cliente.';
    }

    /* Schermo del cliente spento, fiscalita' accesa: si incassa col
       cartoncino sul banco. Prima qui il tasto era verde dal primo istante
       — la vendita si registrava senza che nessuno avesse verificato
       niente, ed e' uno dei modi in cui a Terra Madre sono passati incassi
       senza vendita e vendite senza incasso.
       Non si resta bloccati: il gestionale cerca il pagamento sul conto e
       si sblocca da solo appena lo trova. */
    if (stato === 'manuale') {
      return 'Il cliente non ha ancora pagato ' + euro(importo) + ' col QR del banco.\n\n' +
             'Aspetta: appena il pagamento arriva il tasto diventa verde.\n' +
             'Se ha pagato in un altro modo, scegli quel metodo.';
    }

    if (stato === 'attesa') {
      return 'Il cliente non ha ancora confermato il pagamento di ' + euro(importo) + '.\n\n' +
             'Aspetta la conferma, oppure annulla il pagamento.';
    }

    /* Il carrello e' cambiato DOPO che il cliente aveva pagato.
       E' il caso «passo al cliente dopo»: si battono i prodotti nuovi sopra
       i vecchi senza registrare quelli. Prima il tasto restava verde e il
       riferimento del pagamento vecchio restava attaccato — cosi' la vendita
       precedente spariva e quella nuova risultava pagata con soldi che erano
       di un altro. E' il modo in cui il 24 settembre sono spariti 21 euro.

       Le due vie d'uscita le dice il messaggio: o si tolgono i prodotti
       aggiunti e si registra la vendita pagata, oppure si sceglie un altro
       metodo — e li' scatta la domanda che avvisa che quell'incasso resta
       senza vendita. */
    if (stato === 'pagato' && Math.abs(totaleAschermo() - importo) > 0.005) {
      return 'Il cliente ha pagato ' + euro(importo) + ', ma il totale adesso è ' +
             euro(totaleAschermo()) + '.\n\n' +
             'Togli i prodotti aggiunti e registra la vendita pagata,\n' +
             'oppure scegli un altro metodo di pagamento.';
    }

    // Il cliente ha inquadrato e ha detto di no. Quei soldi non sono
    // arrivati, quindi registrare adesso vorrebbe dire scrivere «Satispay»
    // su una vendita non pagata. Si esce da qui in due modi: riprovando, o
    // scegliendo un altro metodo — che e' esattamente quello che si fa al
    // banco quando uno cambia idea e tira fuori i contanti.
    //
    // Attenzione alla differenza: un GUASTO — rete giu', motore muto,
    // codice scaduto — non blocca niente. Li' non sappiamo se ha pagato, e
    // un difetto nostro non deve fermare la fila.
    if (annullatoDalCliente) {
      return 'Il cliente ha annullato il pagamento Satispay.\n\n' +
             'Riprova, oppure scegli come ha pagato davvero.';
    }
    return null;
  }

  // Vendita registrata (o modulo azzerato): si spegne tutto e lo schermo
  // del cliente torna al marchio, pronto per il prossimo.
  function aRiposo() {
    ferma();
    if (timerTotale) { clearTimeout(timerTotale); timerTotale = null; }
    var daLiberare = (stato === 'pagato' || stato === 'attesa' || stato === 'fisso');
    var eraInAttesa = (stato === 'attesa');
    stato = 'fermo';
    importo = 0;
    importoFisso = 0;
    messaggio = '';
    riferimentoPagato = '';
    annullatoDalCliente = false;
    pagatoColCartoncino = false;
    disegna();
    if (!daLiberare) return;
    // Un QR ancora vivo si annulla; un pagamento già incassato si libera
    // soltanto, che è un'altra cosa e non tocca i soldi.
    motore(eraInAttesa ? 'satispayAnnulla' : 'satispayLibera', []).then(function () {}, function () {});
  }

  document.addEventListener('DOMContentLoaded', function () {
    var p = bottone();
    if (p) {
      p.addEventListener('click', function () {
        if (stato === 'attesa') {
          // Annullare vuol dire che il cliente paga in un altro modo: si
          // lascia libero anche il metodo, se no bisogna ricordarsi di
          // toccarlo una seconda volta prima di poter scegliere Contanti.
          //
          // Si passa da togglePagamento — la stessa funzione dei tre
          // pulsanti — invece di spegnere la selezione a mano: cosi' il
          // resto del gestionale (il calcolo del resto, il pulsante
          // dinamico) si aggiorna come se il tasto lo avessi premuto tu.
          // E' quella funzione a richiamare cambiaMetodo, che manda
          // l'annullamento vero a Satispay.
          if (typeof togglePagamento === 'function' && metodoPagamentoSelezionato === 'Satispay') {
            togglePagamento('Satispay');
          } else {
            annulla(false);
          }
        } else if (stato === 'errore') {
          if (altruiInCorso) {
            // Non c'e' niente da riprovare: c'e' da spegnere quello che
            // qualcun altro ha lasciato acceso, e poi chiedere il nostro.
            altruiInCorso = false;
            annulla(true);
          } else {
            annullatoDalCliente = false;
            stato = 'fermo'; messaggio = ''; disegna(); chiedi();
          }
        }
      });
    }
    disegna();
  });

  /**
   * La bandierina della fiscalità è stata girata.
   *
   * Spegnendola con un QR vivo a schermo, quel QR si annulla PRIMA: è un
   * pagamento vero, e lasciarlo acceso dopo che il gestionale ha smesso di
   * guardarlo vorrebbe dire incassare senza accorgersene. Il QR fisso ci va
   * al suo posto quando l'annullo è tornato, non un istante prima.
   */
  function fiscalitaCambiata() {
    if (timerTotale) { clearTimeout(timerTotale); timerTotale = null; }

    if (!fiscalitaAccesa()) {
      if (stato === 'attesa') { annulla(false); return; }   // il resto lo fa l'annullo
      if (stato === 'errore' || stato === 'pagato' || stato === 'manuale') {
        stato = 'fermo'; messaggio = '';
      }
      mostraFisso();
      return;
    }

    if (stato === 'fisso' || stato === 'manuale') { stato = 'fermo'; messaggio = ''; importoFisso = 0; }
    valuta();
  }

  window.satispay = {
    cambiaMetodo: cambiaMetodo,
    fiscalitaCambiata: fiscalitaCambiata,
    totaleCambiato: totaleCambiato,
    motivoBlocco: motivoBlocco,
    riferimento: function () { return (stato === 'pagato') ? riferimentoPagato : ''; },
    aRiposo: aRiposo,
    stato: function () { return stato; }
  };
})();


/* ═════ SUMUP — L'IMPORTO MANDATO AL LETTORE ════════════════════════
   Scegliendo SumUp il Solo si accende da solo con la cifra giusta: la
   cassiera non digita più niente, e l'importo addebitato coincide col
   totale del registro per costruzione.

   TRE DIFFERENZE DA SATISPAY, tutte dovute al fatto che qui c'è un
   apparecchio fisico con sopra le mani del cliente.

   1. NON insegue il totale. Il QR è passivo: si rifà e nessuno se ne
      accorge. Il lettore no — cambiargli la cifra sotto le dita mentre il
      cliente sta per appoggiare la carta è il modo migliore per fargli
      pagare l'importo sbagliato. E SumUp, dopo un invio, si prende 60
      secondi in cui rifiuta qualunque altro invio allo stesso lettore:
      annullare e rimandare subito finirebbe in un rifiuto proprio nel
      momento peggiore. Quindi se il totale cambia si annulla e si dice
      di ripremere.

   2. Se l'annullo NON riesce, SumUp resta selezionato e il pulsante
      diventa rosso. È la regola più importante di tutto il file: se il
      lettore non si è fermato il cliente può ancora pagare da un momento
      all'altro, e lasciar scegliere «Contanti» in quel momento vuol dire
      incassare due volte lo stesso cliente.

   3. Il lettore È lo schermo del cliente: non c'è nessun secondo schermo
      da tenere sincronizzato.
   ═══════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var RITMO_MS = 2000;
  var RITMO_GUASTO_MS = 4000;
  var ATTESA_TOTALE_MS = 1200;

  // fermo · chiedendo · lettore (cifra sul Solo) · pagato · errore
  var stato = 'fermo';
  var importo = 0;
  var messaggio = '';
  var altruiInCorso = false;
  var riferimentoPagato = '';
  // Il lettore non si è fermato quando glielo abbiamo chiesto. Finché è
  // vero, questo metodo di pagamento NON si lascia.
  var lettoreNonFermato = false;
  // La carta è stata rifiutata. Si tiene a parte invece di guardare il
  // testo del messaggio: gli stati non si riconoscono dalle parole che
  // capita di averci scritto sopra.
  var cartaRifiutata = false;

  var timer = null;
  var timerTotale = null;

  function motore(azione, args) {
    if (typeof window.__CHIAMA__ !== 'function') {
      return Promise.reject(new Error('Motore non collegato: ricarica la pagina'));
    }
    return window.__CHIAMA__(azione, args || []);
  }

  function blocco()  { return document.getElementById('sumupBlocco'); }
  function bottone() { return document.getElementById('btnSumUpChiedi'); }
  function riga()    { return document.getElementById('sumupStato'); }

  /* C'è a schermo il posto per dire com'è andata e per annullare?
     Se il tablet ha in cache l'index.html di ieri, questo pezzo di pagina
     non esiste: mandare soldi al lettore in quel momento vorrebbe dire
     bloccare la vendita senza dare a nessuno il modo di sbloccarla. Con la
     coda davanti è il guasto peggiore. Meglio non partire affatto: SumUp
     continua a funzionare come sempre, digitando sul lettore. */
  function pronto() { return !!(blocco() && bottone() && riga()); }

  function pulsanteVendita() {
    var tutti = document.querySelectorAll('.submit-btn');
    for (var i = 0; i < tutti.length; i++) {
      if (!tutti[i].closest('.hidden')) return tutti[i];
    }
    return document.getElementById('btnRegistraVendita');
  }

  function euro(n) {
    return '€' + Number(n || 0).toFixed(2).replace('.', ',');
  }

  function totaleAschermo() {
    var t = document.getElementById('totale');
    if (!t) return 0;
    var n = parseFloat(String(t.textContent || '').replace('€', '').replace(/\./g, '').replace(',', '.'));
    return isFinite(n) ? n : 0;
  }

  function ferma() {
    if (timer) { clearTimeout(timer); timer = null; }
  }

  function disegna() {
    var b = blocco(), p = bottone(), r = riga();
    if (!b || !p || !r) return;

    // Il blocco resta a schermo anche dopo aver lasciato SumUp, se non si sa
    // se il lettore si è fermato: è l'unico posto da cui si può sbloccare la
    // vendita, e nasconderlo lascerebbe la cassiera davanti a un rifiuto
    // senza via d'uscita.
    var attivo = (metodoPagamentoSelezionato === 'SumUp') || lettoreNonFermato;

    if (lettoreNonFermato) {
      p.textContent = 'Ho controllato: non ha incassato';
      p.className = 'satispay-btn annulla';
      p.disabled = false;
      p.classList.remove('hidden');
    } else if (stato === 'lettore') {
      // Stesso vestito dell'annullo di Satispay: contorno rosso. I due
      // pulsanti fanno la stessa cosa nello stesso momento, e vestirli in
      // due modi diversi obbligava a riconoscere il metodo prima del gesto.
      // Il rosso pieno resta a chi porta una notizia — «Carta rifiutata»,
      // «Annullato» — non a chi offre una via d'uscita.
      p.textContent = 'Annulla';
      p.className = 'satispay-btn annulla';
      p.disabled = false;
      p.classList.remove('hidden');
    } else if (stato === 'errore' && cartaRifiutata) {
      // Una cosa sola invece di due: dice cosa è successo E cosa fa se la
      // premi. Un rettangolo rosso da leggere più un pulsante da cercare
      // sono due gesti dove ne basta uno, col cliente che aspetta.
      p.textContent = 'Carta rifiutata — Riprova';
      p.className = 'satispay-btn annulla pieno';
      p.disabled = false;
      p.classList.remove('hidden');
    } else if (stato === 'errore') {
      p.textContent = altruiInCorso ? 'Annulla il pagamento in corso' : 'Riprova';
      p.className = 'satispay-btn' + (altruiInCorso ? ' annulla' : '');
      p.disabled = false;
      p.classList.remove('hidden');
    } else if (stato === 'chiedendo') {
      p.textContent = 'Un momento...';
      p.className = 'satispay-btn';
      p.disabled = true;
      p.classList.remove('hidden');
    } else {
      p.className = 'satispay-btn hidden';
    }

    // Con la carta rifiutata lo dice già il pulsante: qui sotto non si
    // ripete la stessa cosa in un secondo rettangolo rosso.
    var testoRiga = cartaRifiutata ? '' : messaggio;
    r.textContent = testoRiga;
    r.className = 'satispay-riga' + (stato === 'errore' && !cartaRifiutata ? ' rosso' : '');

    // Come su Satispay: blocco vuoto, blocco via.
    b.classList.toggle('hidden',
      !attivo || (p.classList.contains('hidden') && !testoRiga));

    // Il pulsante SumUp dice da solo com'è andata, come quello di Satispay:
    // verde se il cliente ha pagato, rosso se qualcosa non è andato.
    // Mentre la cifra è sul lettore resta arancione anche se il motore fa i
    // capricci: lì il cliente può ancora pagare da un momento all'altro.
    var tasto = document.getElementById('btnSumUp');
    if (tasto) {
      var suDiLui = (metodoPagamentoSelezionato === 'SumUp') || lettoreNonFermato;
      if (suDiLui && stato === 'pagato') {
        tasto.classList.add('pagato');
        tasto.classList.remove('guasto');
      } else if (suDiLui && stato === 'errore') {
        tasto.classList.add('guasto');
        tasto.classList.remove('pagato');
      } else {
        tasto.classList.remove('pagato');
        tasto.classList.remove('guasto');
      }
    }

    aggiornaPulsanteVendita();
  }

  /**
   * «Registra Vendita» si spegne SOLO mentre la cifra è sul lettore.
   * In ogni altro stato torna acceso: un difetto del gestionale non deve
   * mai poter fermare la fila al banco.
   */
  function aggiornaPulsanteVendita() {
    // Vedi il gemello nel modulo Satispay: il pulsante lo decide una
    // funzione sola, qui la si sveglia e basta.
    if (typeof aggiornaPulsanteDinamico === 'function') aggiornaPulsanteDinamico();
  }

  function chiedi() {
    var totale = totaleAschermo();
    if (!(totale > 0)) return;
    if (!pronto()) return;

    ferma();
    stato = 'chiedendo';
    // Niente scritte: dura un attimo e il pulsante dice già «Un momento...».
    messaggio = '';
    disegna();

    var cliente = '';
    var c = document.getElementById('cliente');
    if (c) cliente = String(c.value || '').trim();

    motore('sumupAvvia', [totale, cliente]).then(function (s) {
      if (!s || !s.success) {
        stato = 'errore';
        cartaRifiutata = false;
        altruiInCorso = !!(s && s.inCorso);
        messaggio = (s && s.errore) || 'SumUp non ha accettato la richiesta';
        disegna();
        return;
      }
      altruiInCorso = false;
      riferimentoPagato = '';
      lettoreNonFermato = false;
      cartaRifiutata = false;
      stato = 'lettore';
      importo = s.importo;
      // Il lettore è acceso davanti al cliente con la cifra sopra: dice già
      // tutto lui, meglio e più in grande. Ripeterlo qui sarebbe una cosa da
      // leggere che non aggiunge niente.
      messaggio = '';
      disegna();
      timer = setTimeout(guarda, RITMO_MS);
    }, function (err) {
      stato = 'errore';
      messaggio = String((err && err.message) || 'Il motore non risponde');
      disegna();
    });
  }

  function guarda() {
    ferma();
    motore('sumupStato', []).then(function (s) {
      if (stato !== 'lettore') return;

      if (!s || !s.success) {
        messaggio = 'SumUp: ' + ((s && s.errore) || 'non risponde') +
                    ' — la cifra è ancora sul lettore';
        disegna();
        timer = setTimeout(guarda, RITMO_GUASTO_MS);
        return;
      }

      if (s.stato === 'pagato') {
        stato = 'pagato';
        importo = s.importo;
        riferimentoPagato = s.riferimento || '';
        segnaIncassoRicevuto('SumUp', s.importo);
        // Nessuna frase: lo dice il pulsante SumUp diventando verde.
        messaggio = '';
        disegna();
        return;
      }

      // Annullato sul lettore: l'ha premuto una persona che era lì. Non si
      // mostra niente — né rosso né spiegazioni — e si lascia libero anche
      // il metodo, così si sceglie subito come incassare davvero invece di
      // dover prima togliere SumUp a mano.
      if (s.stato === 'annullato') {
        stato = 'fermo';
        messaggio = '';
        importo = 0;
        lettoreNonFermato = false;
        cartaRifiutata = false;
        disegna();
        if (typeof togglePagamento === 'function' && metodoPagamentoSelezionato === 'SumUp') {
          togglePagamento('SumUp');
        }
        return;
      }

      // Carta rifiutata o tempo scaduto: qui invece nessuno al banco ha
      // deciso niente, e va detto.
      if (s.stato === 'fallito' || s.stato === 'scaduto' || s.stato === 'attesa') {
        stato = 'errore';
        cartaRifiutata = (s.stato === 'fallito');
        messaggio = s.errore || (s.stato === 'scaduto'
          ? 'Tempo scaduto: controlla il lettore.'
          : 'Pagamento annullato.');
        disegna();
        return;
      }

      // Nessun conto alla rovescia: mette fretta e non serve a decidere
      // niente. Resta solo quello che il lettore NON può dire da sé, cioè
      // che la linea sta facendo i capricci e la conferma può tardare.
      messaggio = s.errore ? 'Rete instabile — la cifra è ancora sul lettore' : '';
      disegna();
      timer = setTimeout(guarda, RITMO_MS);

    }, function () {
      // Il motore non risponde: NON si dichiara niente. Il cliente può
      // aver già appoggiato la carta.
      messaggio = 'Il motore non risponde — la cifra è ancora sul lettore';
      disegna();
      timer = setTimeout(guarda, RITMO_GUASTO_MS);
    });
  }

  /**
   * Ferma il lettore.
   *
   * @param poiRifai   dopo l'annullo manda subito la cifra nuova
   * @param poiLascia  ad annullo riuscito lascia libero il metodo di
   *                   pagamento, così si può scegliere Contanti al volo
   *
   * Se il lettore NON si ferma non si lascia niente e non si rifà niente:
   * si diventa rossi e si manda a guardare il lettore. È la differenza fra
   * un pagamento annullato e un cliente che paga due volte.
   */
  function annulla(poiRifai, poiLascia) {
    ferma();
    stato = 'chiedendo';
    // Niente scritte: dura un attimo e il pulsante dice già «Un momento...».
    messaggio = '';
    disegna();

    motore('sumupAnnulla', []).then(function (s) {
      altruiInCorso = false;

      if (!s || !s.success) {
        lettoreNonFermato = true;
        stato = 'errore';
        messaggio = (s && s.errore) || 'Non sono riuscito a fermare il lettore';
        disegna();
        return;
      }

      lettoreNonFermato = false;
      if (poiRifai) { stato = 'fermo'; messaggio = ''; chiedi(); return; }

      stato = 'fermo';
      messaggio = '';
      if (poiLascia && typeof togglePagamento === 'function' &&
          metodoPagamentoSelezionato === 'SumUp') {
        // Adesso sì: il lettore è fermo, il cliente pagherà in un altro
        // modo, e si passa da togglePagamento così il resto del gestionale
        // (il resto in contanti, il pulsante dinamico) si aggiorna da sé.
        togglePagamento('SumUp');
        return;
      }
      // Fiscalità spenta mentre la cifra era sul lettore: il lettore adesso
      // è fermo, e da qui in poi l'importo lo batte la cassiera.
      if (!fiscalitaAccesa()) { manuale(); return; }
      disegna();

    }, function () {
      lettoreNonFermato = true;
      stato = 'errore';
      messaggio = 'Non so se il lettore si è fermato: guardalo prima di incassare in un altro modo';
      disegna();
    });
  }

  /**
   * Il totale è cambiato mentre la cifra era sul lettore.
   * Si ferma il lettore e si chiede di ripremere: NON si rimanda da soli,
   * per i 60 secondi in cui SumUp rifiuterebbe l'invio nuovo.
   */
  function totaleDiverso() {
    ferma();
    stato = 'chiedendo';
    // Come le altre: e' un "sto facendo una cosa" che dura un attimo, e
    // quello che conta lo dice il messaggio dopo, con la cifra nuova.
    messaggio = '';
    disegna();

    motore('sumupAnnulla', []).then(function (s) {
      if (!s || !s.success) {
        lettoreNonFermato = true;
        stato = 'errore';
        messaggio = (s && s.errore) || 'Non sono riuscito a fermare il lettore';
        disegna();
        return;
      }
      lettoreNonFermato = false;
      stato = 'errore';
      messaggio = 'Il totale è cambiato. Premi Riprova per mandare al lettore ' +
                  euro(totaleAschermo()) + '.';
      disegna();
    }, function () {
      lettoreNonFermato = true;
      stato = 'errore';
      messaggio = 'Non so se il lettore si è fermato: guardalo prima di riprovare';
      disegna();
    });
  }

  /** Che cosa deve avere il lettore, adesso. */
  /* ─── FISCALITÀ SPENTA ──────────────────────────────────────────
     Il collegamento col lettore si spegne: nessuna cifra mandata al Solo,
     nessuna domanda a SumUp, nessuna vendita bloccata ad aspettare una
     conferma. L'importo lo batte la cassiera sul lettore e guarda lei se
     è passato, esattamente come si faceva prima del gestionale.

     Il typeof è voluto: i banchi di prova caricano il solo modulo, e senza
     guardia partirebbe un ReferenceError. Nel dubbio si risponde «accesa»,
     cioè si tengono tutte le protezioni. */
  function fiscalitaAccesa() {
    return (typeof fiscalitaAttiva === 'function') ? fiscalitaAttiva() : true;
  }

  function manuale() {
    if (metodoPagamentoSelezionato !== 'SumUp') {
      if (stato === 'manuale') { stato = 'fermo'; messaggio = ''; disegna(); }
      return;
    }
    stato = 'manuale';
    // Come su Satispay: lo dice gia' la bandierina rossa in cima.
    messaggio = '';
    disegna();
  }

  function valuta() {
    if (timerTotale) { clearTimeout(timerTotale); timerTotale = null; }

    if (!fiscalitaAccesa()) { manuale(); return; }

    if (metodoPagamentoSelezionato !== 'SumUp') return;
    if (stato === 'pagato' || stato === 'chiedendo') return;

    var totale = totaleAschermo();

    if (!(totale > 0)) {
      if (stato === 'lettore') annulla(false, false);
      return;
    }

    // La cifra sul lettore è già quella giusta.
    if (stato === 'lettore' && Math.abs(importo - totale) < 0.005) return;

    timerTotale = setTimeout(function () {
      timerTotale = null;
      if (metodoPagamentoSelezionato !== 'SumUp') return;
      if (stato === 'lettore') totaleDiverso();
      else if (stato === 'fermo') chiedi();
    }, ATTESA_TOTALE_MS);
  }

  /* ─── quello che chiama il resto del gestionale ─────────────────── */

  function cambiaMetodo() {
    if (metodoPagamentoSelezionato === 'SumUp') {
      if (stato === 'errore' && !lettoreNonFermato) { stato = 'fermo'; messaggio = ''; }
      disegna();
      valuta();
    } else {
      if (timerTotale) { clearTimeout(timerTotale); timerTotale = null; }
      if (stato === 'manuale') { stato = 'fermo'; messaggio = ''; disegna(); return; }
      if (stato === 'lettore') annulla(false, false);
      // Un errore qualunque si dimentica lasciando SumUp; il dubbio sul
      // lettore no — quello lo si toglie solo guardandolo.
      else if ((stato === 'errore' && !lettoreNonFermato) || stato === 'pagato') {
        stato = 'fermo'; messaggio = '';
      }
      disegna();
    }
  }

  function totaleCambiato() { valuta(); }

  /**
   * Perché non si può registrare adesso.
   *
   * Due motivi, e il secondo è quello che conta: se il lettore non si è
   * fermato, il cliente può ancora pagare. Registrare la vendita come
   * Contanti in quel momento vuol dire incassarla due volte.
   */
  function motivoBlocco() {
    /* La cifra non è ancora sul lettore. Dura un attimo — il tempo di
       chiedere al motore — ma in quell'attimo il tasto era VERDE, e in
       quell'attimo si poteva registrare una vendita SumUp che il cliente
       non aveva avuto modo di pagare. È il buco da cui è passato lo
       scontrino da 7 € dell'1/10/2026: cliccato SumUp, verde per un
       momento, registrato, e solo dopo «il POS non è collegato». */
    if (metodoPagamentoSelezionato === 'SumUp' && stato === 'chiedendo') {
      return 'Sto ancora parlando col lettore.\n\n' +
             'Aspetta un momento: fra poco il Solo dice come e\' andata.';
    }

    if (metodoPagamentoSelezionato === 'SumUp' && stato === 'lettore') {
      return 'Il cliente non ha ancora pagato ' + euro(importo) + ' sul lettore.\n\n' +
             'Aspetta la conferma, oppure annulla.';
    }

    // Come su Satispay: il carrello cambiato dopo l'incasso vuol dire che la
    // vendita pagata sta per sparire sotto quella nuova.
    if (metodoPagamentoSelezionato === 'SumUp' && stato === 'pagato' &&
        Math.abs(totaleAschermo() - importo) > 0.005) {
      return 'Il cliente ha pagato ' + euro(importo) + ' sul lettore, ma il totale adesso è ' +
             euro(totaleAschermo()) + '.\n\n' +
             'Togli i prodotti aggiunti e registra la vendita pagata,\n' +
             'oppure scegli un altro metodo di pagamento.';
    }
    // Carta rifiutata: come l'annullo su Satispay, quei soldi non sono
    // arrivati. Si riprova o si cambia metodo. Un guasto del lettore invece
    // non blocca: li' non sappiamo, e non sapere non deve fermare la fila.
    if (metodoPagamentoSelezionato === 'SumUp' && cartaRifiutata) {
      return 'La carta e\' stata rifiutata: il pagamento non e\' avvenuto.\n\n' +
             'Riprova, oppure scegli come ha pagato davvero.';
    }
    if (lettoreNonFermato) {
      return 'Non so se il lettore si è fermato: il cliente potrebbe ancora pagare.\n\n' +
             'Guarda il lettore prima di registrare, se no rischi di incassare due volte.';
    }
    return null;
  }

  function aRiposo() {
    ferma();
    if (timerTotale) { clearTimeout(timerTotale); timerTotale = null; }
    var eraSulLettore = (stato === 'lettore');
    var daLiberare = (stato === 'pagato' || eraSulLettore);
    stato = 'fermo';
    importo = 0;
    messaggio = '';
    riferimentoPagato = '';
    lettoreNonFermato = false;
    cartaRifiutata = false;
    disegna();
    if (!daLiberare) return;
    motore(eraSulLettore ? 'sumupAnnulla' : 'sumupLibera', []).then(function () {}, function () {});
  }

  document.addEventListener('DOMContentLoaded', function () {
    var p = bottone();
    if (p) {
      p.addEventListener('click', function () {
        if (lettoreNonFermato) {
          // Presa d'atto, non azione: la cassiera ha guardato il lettore e
          // dice che non ha incassato. Non si telefona a nessuno — chiedere
          // di nuovo a SumUp non aggiungerebbe niente a quello che ha visto
          // lei con i suoi occhi, e riprovare l'annullo su un lettore che
          // intanto ha incassato non farebbe che confondere le acque.
          lettoreNonFermato = false;
          stato = 'fermo';
          messaggio = '';
          disegna();
          // Se SumUp è ancora il metodo scelto adesso si può rimandare:
          // ha appena confermato che il lettore è libero.
          if (metodoPagamentoSelezionato === 'SumUp') valuta();
        } else if (stato === 'lettore') {
          // NON si passa da togglePagamento come fa Satispay: lì il metodo
          // si lascia subito, qui si lascia solo se il lettore si è fermato
          // davvero. Ci pensa annulla().
          annulla(false, true);
        } else if (stato === 'errore') {
          if (altruiInCorso) {
            altruiInCorso = false;
            annulla(true, false);
          } else {
            lettoreNonFermato = false;
            cartaRifiutata = false;
            stato = 'fermo'; messaggio = ''; disegna(); chiedi();
          }
        }
      });
    }
    disegna();
  });

  /**
   * La bandierina della fiscalità è stata girata.
   *
   * Spegnendola con la cifra sul lettore, la cifra si toglie PRIMA: il
   * cliente ce l'ha davanti e potrebbe infilare la carta mentre il
   * gestionale ha già smesso di guardare. Se il lettore non si ferma resta
   * il dubbio, e il dubbio blocca la vendita anche a fiscalità spenta —
   * quello non è un adempimento, è non incassare due volte.
   */
  function fiscalitaCambiata() {
    if (timerTotale) { clearTimeout(timerTotale); timerTotale = null; }

    if (!fiscalitaAccesa()) {
      if (stato === 'lettore') { annulla(false, false); return; }   // il resto lo fa l'annullo
      if ((stato === 'errore' && !lettoreNonFermato) || stato === 'pagato') {
        stato = 'fermo'; messaggio = '';
      }
      manuale();
      return;
    }

    if (stato === 'manuale') { stato = 'fermo'; messaggio = ''; }
    valuta();
  }

  window.sumup = {
    cambiaMetodo: cambiaMetodo,
    fiscalitaCambiata: fiscalitaCambiata,
    totaleCambiato: totaleCambiato,
    motivoBlocco: motivoBlocco,
    riferimento: function () { return (stato === 'pagato') ? riferimentoPagato : ''; },
    aRiposo: aRiposo,
    stato: function () { return stato; }
  };
})();
