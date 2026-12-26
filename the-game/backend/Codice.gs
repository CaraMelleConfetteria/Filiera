/**
 * ═══════════════════════════════════════════════════════════════
 * 30 ore di confetti — IL FOGLIO
 *
 * App web Apps Script legata a un foglio Google PRIVATO.
 * Riceve dal gioco gli eventi di ogni lotto e li registra con la SUA ora:
 * l'orologio di chi gioca non conta niente.
 *
 *   nuovo     prima bagnata: nasce il lotto, il server dà l'identificativo
 *   pausa     comincia una pausetta
 *   riprendi  finisce una pausetta
 *   zuppa     lotto buttato per troppa acqua
 *   fine      ultima asciugatura finita: il server controlla il tempo
 *   firma     il nome per i titoli di coda (compare solo se lo approvi)
 *   premio    i dati per spedire il sacchetto (una volta per lotto)
 *
 * Un lotto è "regolare" se dall'inizio alla fine, tolte le pausette, sono
 * passate davvero almeno 30 ore (257 bagnate x 7 minuti) sull'orologio
 * del server. Firma e premio passano solo per i lotti regolari.
 *
 * Nessun segreto qui dentro: il repository è pubblico. L'email degli avvisi
 * sta nelle Proprietà dello script (EMAIL_AVVISI), l'id del foglio pure.
 * Gli indirizzi stanno solo nel foglio: mai nei log, mai nelle risposte,
 * mai nel testo delle email.
 *
 * Primo avvio: eseguire imposta() una volta dall'editor (chiede i permessi).
 * ═══════════════════════════════════════════════════════════════
 */

var DURATA_LOTTO = 257 * 7 * 60;  // 30 ore, in secondi
var TOLLERANZA = 0.99;            // 1% di margine per i ritardi di rete
var RITARDO_MAX = 3600;           // s: il ritardo dichiarato che anticipa i tempi (inizio, riprese) vale al massimo un'ora IN TUTTO per lotto
var NUOVI_AL_MINUTO = 120;        // freno contro chi riempie il foglio di lotti finti
var FUSO = 'Europe/Rome';

var COLONNE = {
  Lotti:  ['lotto', 'precedente', 'eid', 'inizio', 'stato', 'in pausa dal', 'pausette (s)', 'fine',
           'attivo (s)', 'tempo regolare', 'bagnate', 'bagnate in più', 'tempo di gioco (s)',
           'pausette', 'tentativi', 'ore di tutti i lotti (s)', 'aggiornato', 'ritardo concesso (s)'],
  Eventi: ['ora', 'lotto', 'evento', 'ritardo dichiarato (s)'],
  Premi:  ['arrivato', 'lotto', 'nome e cognome', 'indirizzo', 'CAP', 'città', 'telefono',
           'tempo', 'tentativi', 'tempo regolare', 'spedito'],
  Nomi:   ['arrivato', 'lotto', 'nome', 'tempo (s)', 'data', 'approvato']
};
// posizione (da 1) di ogni colonna di Lotti
var L = {};
COLONNE.Lotti.forEach(function (c, i) { L[c] = i + 1; });

/* ───────────── primo avvio e prove ───────────── */

function imposta() {
  var ss = SpreadsheetApp.getActive();
  var p = PropertiesService.getScriptProperties();
  p.setProperty('ID_FOGLIO', ss.getId());
  if (!p.getProperty('EMAIL_AVVISI')) p.setProperty('EMAIL_AVVISI', Session.getEffectiveUser().getEmail());
  Object.keys(COLONNE).forEach(function (nome) {
    var sh = ss.getSheetByName(nome) || ss.insertSheet(nome);
    sh.getRange(1, 1, 1, COLONNE[nome].length).setValues([COLONNE[nome]]).setFontWeight('bold');
    sh.setFrozenRows(1);
  });
  ['Foglio1', 'Sheet1'].forEach(function (n) { var s = ss.getSheetByName(n); if (s && ss.getSheets().length > 1) ss.deleteSheet(s); });
  ss.setSpreadsheetTimeZone(FUSO);
  Logger.log('Pronto. Avvisi a: ' + p.getProperty('EMAIL_AVVISI'));
}

// Solo per le prove col gioco accelerato (?vel=840): il lotto è regolare dopo 120 secondi invece che dopo 30 ore.
function provaAccelerata() { PropertiesService.getScriptProperties().setProperty('DURATA_MINIMA', '120'); Logger.log('Durata minima: 120 s (PROVA)'); }
// Rimette le 30 ore vere. Da eseguire prima di accendere il gioco sul sito.
function produzione() { PropertiesService.getScriptProperties().deleteProperty('DURATA_MINIMA'); Logger.log('Durata minima: 30 ore'); }

function durataMinima() {
  var v = Number(PropertiesService.getScriptProperties().getProperty('DURATA_MINIMA'));
  return v > 0 ? v : DURATA_LOTTO;
}

/* ───────────── ingresso ───────────── */

function doPost(e) {
  var d;
  try {
    var corpo = (e && e.postData && e.postData.contents) || '';
    if (corpo.length > 4000) return json({ ok: false, errore: 'troppo lungo' });
    d = JSON.parse(corpo);
  } catch (err) {
    return json({ ok: false, errore: 'richiesta non valida' });
  }
  try {
    return json(gestisci(d));
  } catch (err) {
    // un guasto di Google (foglio non raggiungibile, quota...): l'evento resta in coda nel gioco e si riprova
    return json({ riprova: true });
  }
}

// L'unica cosa pubblica: nome, tempo e data dei nomi approvati.
function doGet(e) {
  if (e && e.parameter && e.parameter.azione === 'nomi') return json({ ok: true, nomi: nomiApprovati() });
  return json({ ok: true });
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ───────────── eventi ───────────── */

var AZIONI = { nuovo: 1, pausa: 1, riprendi: 1, zuppa: 1, fine: 1, firma: 1, premio: 1 };

function gestisci(d) {
  if (!d || typeof d !== 'object' || !AZIONI[d.azione]) return { ok: false, errore: 'azione sconosciuta' };
  var eid = String(d.eid || '');
  if (!/^[0-9a-f-]{16,40}$/i.test(eid)) return { ok: false, errore: 'eid' };
  if (d.azione !== 'nuovo' && !uuid(d.lotto)) return { ok: false, errore: 'lotto' };

  var cache = CacheService.getScriptCache();
  var gia = cache.get('eid:' + eid);
  if (gia) return JSON.parse(gia); // lo stesso evento rimandato: stessa risposta, contato una volta

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { riprova: true }; // occupato: il gioco riprova, l'evento non si perde
  try {
    gia = cache.get('eid:' + eid);
    if (gia) return JSON.parse(gia);
    var ora = new Date();
    var ritardo = Math.min(Math.max(Number(d.ritardo) || 0, 0) / 1000, 60 * 86400); // ms -> s
    var r = AZIONE[d.azione](d, ora, ritardo, eid);
    cache.put('eid:' + eid, JSON.stringify(r), 21600);
    return r;
  } finally {
    lock.releaseLock();
  }
}

var AZIONE = {

  nuovo: function (d, ora, ritardo, eid) {
    var sh = foglio('Lotti');
    var esiste = cerca(sh, L.eid, eid); // risposta persa e rimandata dopo che la cache è scaduta
    if (esiste) return { ok: true, lotto: sh.getRange(esiste, L.lotto).getValue() };

    var cache = CacheService.getScriptCache(), chiave = 'nuovi:' + Math.floor(ora.getTime() / 60000);
    var quanti = Number(cache.get(chiave)) || 0;
    if (quanti >= NUOVI_AL_MINUTO) return { riprova: true };
    cache.put(chiave, String(quanti + 1), 120);

    var id = Utilities.getUuid();
    var concesso = Math.min(ritardo, RITARDO_MAX);
    var inizio = new Date(ora.getTime() - concesso * 1000);
    var prec = uuid(d.precedente) ? d.precedente : '';
    if (prec) {
      var rp = cerca(sh, L.lotto, prec);
      if (!rp) prec = '';
      else {
        var st = sh.getRange(rp, L.stato).getValue();
        if (st === 'in corso' || st === 'pausetta') { // chiuso a metà: è un lotto perso
          sh.getRange(rp, L.stato).setValue('perso');
          sh.getRange(rp, L.aggiornato).setValue(ora);
          registra(prec, 'perso', ora, 0);
        }
      }
    }
    var riga = COLONNE.Lotti.map(function () { return ''; });
    riga[L.lotto - 1] = id; riga[L.precedente - 1] = prec; riga[L.eid - 1] = eid;
    riga[L.inizio - 1] = inizio; riga[L.stato - 1] = 'in corso'; riga[L['pausette (s)'] - 1] = 0;
    riga[L.aggiornato - 1] = ora; riga[L['ritardo concesso (s)'] - 1] = Math.round(concesso);
    if (!sh.getRange(1, L['ritardo concesso (s)']).getValue()) sh.getRange(1, L['ritardo concesso (s)']).setValue('ritardo concesso (s)').setFontWeight('bold');
    sh.appendRow(riga);
    registra(id, 'inizio', inizio, ritardo);
    return { ok: true, lotto: id };
  },

  pausa: function (d, ora, ritardo) {
    var x = lotto(d.lotto); if (!x) return { ok: false, errore: 'lotto sconosciuto' };
    if (x.v.stato !== 'in corso') return { ok: true };
    // una pausa dichiarata più lunga allunga solo il tempo richiesto: il ritardo qui non serve a barare
    var t = new Date(Math.max(ora.getTime() - ritardo * 1000, data(x.v.inizio).getTime()));
    scrivi(x, { stato: 'pausetta', 'in pausa dal': t, aggiornato: ora });
    registra(d.lotto, 'pausa', t, ritardo);
    return { ok: true };
  },

  riprendi: function (d, ora, ritardo) {
    var x = lotto(d.lotto); if (!x) return { ok: false, errore: 'lotto sconosciuto' };
    if (x.v.stato !== 'pausetta') return { ok: true };
    var dal = data(x.v['in pausa dal']);
    // qui un ritardo grande accorcerebbe la pausa: si concede solo quel che resta dell'ora del lotto
    var usato = Number(x.v['ritardo concesso (s)']) || 0;
    var concesso = Math.min(ritardo, Math.max(0, RITARDO_MAX - usato));
    var t = new Date(Math.max(ora.getTime() - concesso * 1000, dal.getTime()));
    concesso = (ora - t) / 1000; // quello davvero usato (la pausa non può diventare negativa)
    scrivi(x, { stato: 'in corso', 'in pausa dal': '', 'pausette (s)': (Number(x.v['pausette (s)']) || 0) + (t - dal) / 1000, aggiornato: ora, 'ritardo concesso (s)': Math.round(usato + concesso) });
    registra(d.lotto, 'riprendi', t, ritardo);
    return { ok: true };
  },

  zuppa: function (d, ora, ritardo) {
    var x = lotto(d.lotto); if (!x) return { ok: false, errore: 'lotto sconosciuto' };
    if (x.v.stato !== 'in corso' && x.v.stato !== 'pausetta') return { ok: true };
    scrivi(x, { stato: 'zuppa', aggiornato: ora });
    registra(d.lotto, 'zuppa', new Date(ora.getTime() - Math.min(ritardo, RITARDO_MAX) * 1000), ritardo);
    return { ok: true };
  },

  fine: function (d, ora, ritardo) {
    var x = lotto(d.lotto); if (!x) return { ok: false, errore: 'lotto sconosciuto' };
    if (x.v.stato === 'finito') return { ok: true, regolare: x.v['tempo regolare'] === 'sì' };
    if (x.v.stato !== 'in corso' && x.v.stato !== 'pausetta') return { ok: false, errore: 'lotto chiuso' };
    var inizio = data(x.v.inizio);
    // una fine dichiarata prima accorcia solo il tempo: il ritardo qui non serve a barare
    var t = new Date(Math.max(ora.getTime() - ritardo * 1000, inizio.getTime()));
    var pause = Number(x.v['pausette (s)']) || 0;
    if (x.v.stato === 'pausetta' && x.v['in pausa dal']) pause += Math.max(0, (t - data(x.v['in pausa dal'])) / 1000);
    var attivo = (t - inizio) / 1000 - pause;
    var regolare = attivo >= durataMinima() * TOLLERANZA;
    scrivi(x, {
      stato: 'finito', 'in pausa dal': '', 'pausette (s)': Math.round(pause), fine: t, 'attivo (s)': Math.round(attivo),
      'tempo regolare': regolare ? 'sì' : 'no', bagnate: intero(d.bagnate, 0, 400), 'bagnate in più': intero(d.extra, 0, 100000),
      'tempo di gioco (s)': intero(d.tempo, 0, 1e7), pausette: intero(d.pausette, 0, 100000),
      tentativi: tentativi(d.lotto), 'ore di tutti i lotti (s)': intero(d.oreTutte, 0, 1e8), aggiornato: ora
    });
    registra(d.lotto, 'fine', t, ritardo);
    return { ok: true, regolare: regolare };
  },

  firma: function (d, ora) {
    var x = lotto(d.lotto); if (!x) return { ok: false, errore: 'lotto sconosciuto' };
    if (x.v['tempo regolare'] !== 'sì') return { ok: false, errore: 'tempo' };
    var nome = testo(d.nome, 20);
    if (!nome) return { ok: true };
    var sh = foglio('Nomi');
    if (cerca(sh, 2, d.lotto)) return { ok: true }; // un nome per lotto
    sh.appendRow([ora, d.lotto, protetto(nome), intero(d.tempo, 0, 1e8), "'" + Utilities.formatDate(ora, FUSO, 'dd/MM/yy'), false]);
    sh.getRange(sh.getLastRow(), 6).insertCheckboxes();
    registra(d.lotto, 'firma', ora, 0);
    return { ok: true };
  },

  premio: function (d, ora) {
    var x = lotto(d.lotto); if (!x) return { ok: false, errore: 'lotto sconosciuto' };
    if (x.v['tempo regolare'] !== 'sì') return { ok: false, errore: 'tempo' };
    var sh = foglio('Premi');
    if (cerca(sh, 2, d.lotto)) return { ok: true }; // un premio per lotto
    var c = {
      nome: testo(d.nome, 80), via: testo(d.via, 120), cap: testo(d.cap, 12),
      citta: testo(d.citta, 60), tel: testo(d.tel, 25)
    };
    if (!c.nome || !c.via || !c.cap || !c.citta || !c.tel) return { ok: false, errore: 'campi mancanti' };
    if (!/^[0-9 +().\/-]{5,25}$/.test(c.tel)) return { ok: false, errore: 'telefono' };
    var sec = intero(d.tempo, 0, 1e8), tent = intero(d.tentativi, 1, 100000);
    sh.appendRow([ora, d.lotto, protetto(c.nome), protetto(c.via), protetto(c.cap), protetto(c.citta), protetto(c.tel),
                  oreMinuti(sec), tent, 'sì', false]);
    sh.getRange(sh.getLastRow(), 11).insertCheckboxes();
    registra(d.lotto, 'premio', ora, 0);
    avvisa(c.citta, sec, tent, d.lotto);
    return { ok: true };
  }
};

/* ───────────── foglio ───────────── */

function foglio(nome) {
  var id = PropertiesService.getScriptProperties().getProperty('ID_FOGLIO');
  var ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActive();
  return ss.getSheetByName(nome);
}

function cerca(sh, colonna, valore) {
  if (sh.getLastRow() < 2) return 0;
  var f = sh.getRange(2, colonna, sh.getLastRow() - 1, 1).createTextFinder(String(valore)).matchEntireCell(true).findNext();
  return f ? f.getRow() : 0;
}

function lotto(id) {
  var sh = foglio('Lotti'), r = cerca(sh, L.lotto, id);
  if (!r) return null;
  var riga = sh.getRange(r, 1, 1, COLONNE.Lotti.length).getValues()[0], v = {};
  COLONNE.Lotti.forEach(function (c, i) { v[c] = riga[i]; });
  return { sh: sh, r: r, v: v };
}

function scrivi(x, valori) {
  var riga = COLONNE.Lotti.map(function (c) { return c in valori ? valori[c] : x.v[c]; });
  x.sh.getRange(x.r, 1, 1, riga.length).setValues([riga]);
}

function registra(id, evento, quando, ritardo) {
  foglio('Eventi').appendRow([quando, id, evento, Math.round(ritardo)]);
}

// i tentativi: questo lotto più quelli buttati prima, risalendo la catena dei "precedente"
function tentativi(id) {
  var sh = foglio('Lotti'), n = 0, visti = {};
  while (id && !visti[id] && n < 1000) {
    visti[id] = 1; n++;
    var r = cerca(sh, L.lotto, id);
    id = r ? sh.getRange(r, L.precedente).getValue() : '';
  }
  return n;
}

function nomiApprovati() {
  var cache = CacheService.getScriptCache(), c = cache.get('nomi');
  if (c) return JSON.parse(c);
  var sh = foglio('Nomi'), out = [];
  if (sh.getLastRow() >= 2) {
    sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues().forEach(function (r) {
      if (r[5] === true && String(r[2]).trim()) out.push({ nome: String(r[2]).slice(0, 20), sec: Number(r[3]) || 0, data: dataBreve(r[4]) });
    });
  }
  cache.put('nomi', JSON.stringify(out), 300); // un nome approvato compare entro 5 minuti
  return out;
}

/* ───────────── email ───────────── */

function avvisa(citta, sec, tent, id) {
  try {
    var a = PropertiesService.getScriptProperties().getProperty('EMAIL_AVVISI');
    if (!a) return;
    var url = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('ID_FOGLIO')).getUrl();
    spedisci(a, 'The Game: un premio da spedire',
      'Qualcuno ha finito un lotto e chiede il sacchetto di Ghiaie.\n\n' +
      'Città: ' + citta + '\n' +
      'Tempo: ' + oreMinuti(sec) + '\n' +
      'Tentativi: ' + tent + '\n' +
      'Lotto: ' + id + '\n\n' +
      'Nome e indirizzo sono nel foglio, scheda Premi:\n' + url);
  } catch (err) {
    // la richiesta è già nel foglio: un'email mancata non la perde. Il motivo resta tra le Esecuzioni
    console.error('Email di avviso non partita: ' + err.message);
  }
}

// Da eseguire dall'editor: manda un'email di prova all'indirizzo degli avvisi e scrive nel log com'è andata.
function provaEmail() {
  var a = PropertiesService.getScriptProperties().getProperty('EMAIL_AVVISI');
  Logger.log('Indirizzo degli avvisi: ' + a);
  Logger.log('Email che si possono ancora mandare oggi: ' + MailApp.getRemainingDailyQuota());
  Logger.log('Inviata via ' + spedisci(a, 'The Game: email di prova', 'Se leggi questa email, gli avvisi dei premi arrivano qui.') + '.');
}

// Se l'indirizzo degli avvisi è uno degli "Invia come" del Gmail del proprietario (per Simona lo è),
// l'email parte con quel mittente e passa dal suo server: Aruba la riconosce come propria e non la ferma.
// Altrimenti parte normalmente dal Gmail del proprietario.
function spedisci(a, oggetto, corpo) {
  var alias = GmailApp.getAliases().map(function (x) { return String(x).toLowerCase(); });
  if (alias.indexOf(String(a).toLowerCase()) !== -1) {
    GmailApp.sendEmail(a, oggetto, corpo, { from: a, name: 'The Game' });
    return 'Gmail, come ' + a;
  }
  MailApp.sendEmail(a, oggetto, corpo);
  return 'Gmail del proprietario';
}

/* ───────────── pulizia dei dati ───────────── */

function uuid(v) { return typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v); }

// testo semplice, una riga, lunghezza limitata
function testo(v, max) {
  return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

// nel foglio entra sempre come testo: niente formule, niente numeri che perdono lo zero davanti (CAP)
function protetto(v) { return "'" + v; }

function intero(v, min, max) { var n = Math.round(Number(v)); return isFinite(n) ? Math.min(Math.max(n, min), max) : min; }

function data(v) { return v instanceof Date ? v : new Date(v); }

function dataBreve(v) { return v instanceof Date ? Utilities.formatDate(v, FUSO, 'dd/MM/yy') : String(v).slice(0, 8); }

function oreMinuti(sec) { var m = Math.floor(sec / 60); return Math.floor(m / 60) + ' h ' + (m % 60) + ' min'; }
