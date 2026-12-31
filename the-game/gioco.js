// ═══════════════════════════════════════════════════════════════
// 30 ore di confetti — IL GIOCO
//
// Si accende da index.html (GIOCO_ACCESO): spento, questo file non viene
// nemmeno scaricato. Vive in cima alla home (#lottieTop), dove gira
// l'animazione del sito (animazione.js): l'animazione fa da porta
// d'ingresso, un clic e compare il gioco con lo stesso disegno.
//
// Tutto il gioco sta dentro uno shadow DOM: i suoi stili (main, b, #fine…)
// non toccano il sito e quelli del sito non toccano lui. I caratteri sono
// i Raleway che il sito carica già (400 e 700).
//
// File:
//   gioco.js   regole, tempi, testi, salvataggi (questo)
//   animazione.js il disegno (Simona e la bassina): il gioco gli dice solo
//              lo stato e quando versare. Non si tocca da qui
//   musica.js  i brani della pausetta, presi dalla cartella musica/
//   server.js  la coda verso il foglio Google, che regge i buchi di rete
//   backend/   il codice Apps Script del foglio
//
// Solo in locale (localhost): ?vel=60 fa durare 7 minuti 7 secondi,
// ?vel=210 li fa durare 2 secondi. Dal sito vero il parametro è ignorato.
// ═══════════════════════════════════════════════════════════════

import { creaServer, rnd } from './server.js';
import { creaMusica } from './musica.js';

// L'indirizzo del backend (Apps Script pubblicato come app web).
// Non è un segreto: chiunque visiti il sito lo vede comunque passare.
const SERVER = 'https://script.google.com/macros/s/AKfycby7Ji-iZi1E4Vs51yWm6cxLG9pSbS0rjQTY-UYwROqafA89RM55emtcKvotTc_oE0wqZA/exec';

const LOCALE = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const PARAM = new URLSearchParams(location.search);
const VEL = LOCALE ? Math.max(1, Number(PARAM.get('vel')) || 1) : 1;
// solo in locale: ?server=… prova il gioco contro un altro backend (per esempio una copia sul Mac)
const INDIRIZZO = LOCALE && PARAM.get('server') || SERVER;

// La lingua è quella del sito (window.CV_LANG, decisa in testa a index.html).
// L'italiano è scritto nel codice; qui sotto solo l'inglese, approvato da Andrea il 26/12/2026.
// Una frase che manca qui resta in italiano.
const INGLESE = window.CV_LANG === 'en';
const EN = {
  'PROVIAMO!': 'LET’S TRY!', 'Iniziamo': 'Let’s start', 'No grazie': 'No thanks',
  'Bagna': 'Pour', 'Ricominciamo': 'Start again', 'Pausetta': 'Break', 'Riprendi': 'Resume', 'Bagnare': 'Pour',
  'Bagnate rimanenti: ': 'Pours left: ',
  'Tempo alla prossima bagnata': 'Time to the next pour',
  'Aspetta 7 minuti prima di bagnare. Il tasto tornerà arancione.': 'Wait 7 minutes before pouring. The button will turn orange again.',
  'Ora non puoi fare pausa! Aspetta\u00a0che\u00a0i\u00a0confetti\u00a0asciughino.': 'You can’t take a break now! Wait for the confetti to\u00a0dry.',
  'I confetti non si finiranno da soli: quando preferisci, si può riprendere.': 'The confetti won’t finish themselves: resume whenever you like.',
  'Son troppo bagnati, si\u00a0asciugheranno in più tempo!': 'They’re too wet, they’ll take longer to\u00a0dry!',
  'È diventata una zuppa!': 'It’s turned into soup!',
  'Hai bagnato troppo e le mandorle<br>hanno troppa umidità, <b>devi ricominciare</b>.': 'You poured too much and the almonds<br>are too damp, <b>you have to start again</b>.',
  'Ore di lavoro': 'Working hours', 'Zucchero versato': 'Sugar poured', 'Tempo in pausetta': 'Time on break',
  'Prova a fare i confetti': 'Try making confetti', 'Blocco successivo': 'Next', 'Avanti': 'Next',
  'È FATTA!': 'YOU DID IT!', 'Sei riuscito a completare un lotto di confetti!': 'You completed a batch of confetti!', 'Per farlo è stato necessario:': 'It took:',
  'tentativi': 'attempts', 'di bassina': 'in the pan', 'di pausetta': 'on break', 'in tutto': 'in total',
  ' ora': ' hour', ' ore': ' hours', ' minuto': ' minute', ' minuti': ' minutes', ' giorno': ' day', ' giorni': ' days', ' e ': ' and ',
  'Qualcosa non torna': 'Something doesn’t add up',
  'Le scorciatoie non sempre portano dove dovrebbero.': 'Shortcuts don’t always lead where they should.',
  'Mi spiace, ma c’è una discrepanza con il tempo che hai impiegato.': 'I’m sorry, but there’s a mismatch with the time you took.',
  'Se ti va di riprovare, non esitare a farlo.': 'If you’d like to try again, don’t hesitate.',
  'Prima di te ha confettato': 'Made confetti before you', 'Prima di te hanno confettato': 'Made confetti before you',
  'Inserisci il tuo nome': 'Enter your name', 'Firma': 'Sign',
  'Mi fa piacere farti provare\nciò per cui hai così duramente lavorato.': 'I’d love for you to taste\nwhat you worked so hard for.',
  'Nome e cognome': 'Full name', 'Indirizzo': 'Address', 'CAP': 'Postcode', 'Città': 'City', 'Telefono': 'Phone',
  'Spediscimi qui il premio': 'Send my prize here',
  'GRAZIE!': 'THANK YOU!',
  'Dedicare il proprio tempo a qualcosa è il modo migliore per prendersene cura.': 'Giving your time to something is the best way to take care of it.',
  'La confetteria lo sa insegnare con dolcezza.': 'Confectionery knows how to teach it sweetly.'
};
const T = it => INGLESE && EN[it] || it;
const NUMERI = INGLESE ? 'en-GB' : 'it-IT'; // 3,346 kg in italiano, 3.346 kg in inglese

const CSS = `
:host{all:initial;display:block;color-scheme:light;--bg:#faf9f6;--ink:#1a1a1a;--testo:#707070;--forte:#1a1a1a;--arancio:#ff7700;--crema:#fcecd5}
:host([hidden]){display:none}
/* chi ricarica rientra nel gioco già composto: niente scivolo e niente comparse */
:host(.subito) *,:host(.subito) *::before,:host(.subito) *::after{transition:none!important}
*{box-sizing:border-box;min-width:0}[hidden]{display:none!important}
.radice{background:var(--bg);color:var(--testo);font:300 17px/1.5 Raleway,"Trebuchet MS",sans-serif;font-variant-numeric:lining-nums tabular-nums;display:flex;flex-direction:column;text-align:left}
button{font:300 17px/1.2 Raleway,sans-serif;color:var(--testo);background:none;border:1.5px solid var(--ink);border-radius:0;min-height:48px;padding:10px 20px;cursor:pointer;touch-action:manipulation}
button:focus-visible,input:focus-visible,a:focus-visible{outline:3px solid var(--arancio);outline-offset:3px}
p{margin:0}h1,b,strong{font-weight:300}button,input{font-variant-numeric:lining-nums tabular-nums!important}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}

header{position:relative;z-index:1;align-self:center;width:min(100% - 32px,1040px);height:156px;margin-bottom:-150px;padding-top:14px;flex:none;text-align:right;pointer-events:none}
#conti:not([hidden]){display:grid;grid-template-columns:auto auto;justify-content:end;align-content:start;align-items:baseline;gap:6px .28em;--f:clamp(25px,4vw,34px);font-size:var(--f);line-height:1}
header b{font-size:1em}header i{display:inline-block;width:.66em;font-style:normal;text-align:center}
.u{font-size:.8em;width:.807em;text-align:left}.u svg{display:inline-block;overflow:visible;width:.72em;height:.72em;margin-left:.033em;vertical-align:-.006em}
#conti .zolla{width:.88em;height:.88em;margin-left:-.047em;vertical-align:-.086em}#tempo,#sonno:not([hidden]),#conto:not([hidden]){display:contents}#conto{color:var(--arancio)}#conti b,#conti .u{transition:opacity .25s}#sonno{color:var(--arancio)}.dorme #zucchero,.dorme #zucchero+.u,.dorme #tempo>*{opacity:.35}#tempo.ora{color:var(--arancio)}
#bagnare{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
@media(max-width:619px){header.flusso{margin-bottom:0;height:110px}}

main{flex:1 0 auto;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:8px 16px 20px;text-align:center}
section{width:100%;max-width:1040px}

#zuppa{gap:4px;justify-content:center}#zuppa b{font-weight:700}#zuppa p{font-size:15px;line-height:21px;margin:0;text-wrap:balance}#zuppa p:first-child{line-height:31px}
#scena{position:relative;max-width:980px;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
.sotto{min-height:104px;display:flex;flex-direction:column;align-items:center;gap:12px}
.sotto p{font-size:16px}.sotto .riga{display:flex;gap:12px;flex-wrap:wrap;justify-content:center}
#bagna,#pausa{border:0;font-size:24px;min-height:56px;padding:10px 24px;background:none;transition:transform .08s,color .2s}#bagna:active,#pausa:active{transform:scale(.95);transition:none}
#bagna.ora{color:var(--arancio)}
#parola,#parola-p{display:inline-block;position:relative}#parola::after,#parola-p::after{content:"";position:absolute;left:0;right:0;top:calc(100% + 4px);height:1.5px;background:currentColor;transform:scaleX(var(--m,0));transform-origin:0 50%}
#parola-p::after{transform:scaleX(0);transform-origin:100% 50%;transition:transform .35s cubic-bezier(.4,0,.2,1)}
@media(hover:hover){#pausa:hover #parola-p::after{transform:scaleX(1);transform-origin:0 50%}
#bagna:enabled:hover,#pausa:hover{color:var(--arancio)}}
#bagna:enabled:active,#pausa:active{color:var(--testo)}
#bagna[data-t=Ricominciamo] #parola::after{transform-origin:100% 50%;transition:transform .35s cubic-bezier(.4,0,.2,1)}
@media(hover:hover){#bagna.ora[data-t=Bagna]:hover #parola::after{animation:traccia .35s cubic-bezier(.4,0,.2,1)}#bagna[data-t=Ricominciamo]:hover #parola::after{transform:scaleX(1);transform-origin:0 50%}}
@keyframes traccia{from{transform:scaleX(0)}to{transform:scaleX(1)}}
#pausa.spenta,#pausa.spenta:hover{color:var(--testo);opacity:.35;cursor:default}#pausa.spenta:hover #parola-p::after,#pausa.spenta #parola-p::after{transform:scaleX(0);transform-origin:100% 50%}
#comandi #mancano{font-size:min(15px,3.6vw);line-height:18px;white-space:nowrap}
#comandi #mancano.riposo{color:var(--arancio)}#comandi #mancano.spenta{opacity:.35}#comandi #mancano.lungo{font-size:15px;white-space:normal;text-wrap:balance}
@media(max-width:619px){#comandi #mancano{height:36px;display:flex;flex-direction:column;justify-content:flex-end}}#comandi .riga{margin-top:-17px;align-items:baseline}

#intro{max-width:620px;margin:auto;padding-top:140px;font-size:clamp(20px,3.2vw,26px);font-weight:300;line-height:1.35}#intro p{margin-bottom:16px}
#intro{max-width:560px;padding-top:0;cursor:pointer;user-select:none;-webkit-user-select:none;font-size:inherit}
#intro h2{font-size:clamp(21px,3.6vw,30px);line-height:1.3;font-weight:700;margin:0 0 10px}
#intro #blocco{font-size:15px;line-height:1.7;font-weight:400;color:var(--testo);height:172px;margin:0;display:flex;align-items:center;justify-content:center;white-space:pre-line;text-wrap:balance;transition:opacity .45s}#intro #blocco.sfuma{opacity:0}#blocco strong{font-weight:700;color:#1a1a1a}
#frecce{display:grid;justify-content:center;margin:0 0 4px}#frecce button{grid-area:1/1;justify-self:center;align-self:center}#intro .freccia,#fine .freccia,#gioco .freccia{border:0;width:56px;min-height:44px;padding:0;display:grid;place-items:center;transition:color .2s,opacity .45s,transform .45s}.freccia svg{width:26px;height:12px;fill:none;stroke:currentColor;stroke-width:1.2;transition:transform .35s cubic-bezier(.4,0,.2,1)}
.freccia svg{grid-area:1/1}.corsa{color:var(--arancio);clip-path:inset(-1px 100% -1px 0)}.corsa.corre{animation:compone var(--d) linear both}@keyframes compone{from{clip-path:inset(-1px 100% -1px 0)}to{clip-path:inset(-1px 0 -1px 0)}}
#frecce .no{opacity:0;visibility:hidden}
.passa{color:var(--arancio);clip-path:inset(-1px -1px -1px 100%);transition:clip-path .35s cubic-bezier(.4,0,.2,1)!important}@media(hover:hover){.freccia:hover .passa{clip-path:inset(-1px);animation:riempi .35s cubic-bezier(.4,0,.2,1)}}@keyframes riempi{from{clip-path:inset(-1px 100% -1px -1px)}to{clip-path:inset(-1px)}}
#frecce .due{grid-area:1/1;display:flex;gap:8px;justify-content:center;align-items:center;pointer-events:none}#frecce .due button{pointer-events:auto;white-space:nowrap}#accendi,#nograzie{transition:opacity .8s,color .2s}#accendi.attesa,#accendi.attesa+#nograzie{opacity:0;visibility:hidden}
/* Iniziamo è sottolineato sempre, come Bagna quando si può bagnare: sottolineato vuol dire che si può toccare */
#accendi span::after{transform:scaleX(1)}

#fine{max-width:680px;padding-top:140px;font-size:clamp(21px,3.6vw,30px);font-weight:300;line-height:1.3}
#fine p{text-wrap:balance}#fine>p+p{margin-top:.45em}#fine form,#fine .blocco{margin-top:22px}
#fine .righe{white-space:pre-line}#fine .medio{font-size:min(24px,6vw);line-height:1.3;margin:0}#fine>.piccolo+.medio{margin-top:18px}#fine>p.medio+p.piccolo{margin-top:18px}
#fine input{border:0;border-bottom:1.5px solid #e8e8e8;background:none;border-radius:0;font-weight:300;font-size:16px;min-height:38px;transition:border-color .2s;margin:0;padding:4px 0}
#fine input::placeholder{color:var(--testo);opacity:1;transition:color .15s}#fine input:focus::placeholder{color:transparent}#fine input:focus{outline:0;border-color:var(--arancio)}
.testo.spenta,.testo.spenta:hover{color:var(--testo);opacity:.35}.testo.spenta:hover span::after{transform:scaleX(0)}
#fine .dati{display:grid;grid-template-columns:80px minmax(0,1fr);gap:4px 14px;width:min(280px,100%);margin:0 auto 14px}#fine .dati input{grid-column:1/-1;text-align:center}#fine #d-cap{grid-column:1}#fine #d-citta{grid-column:2}
#fine .freccia{margin:6px auto 0}#fine:has(#prosegui){cursor:pointer}#fine .titolo+.piccolo{margin-top:8px}#fine .piccolo+form{margin-top:14px}
#fine form .piccolo.righe{max-width:400px;margin:0 auto 14px}
#fine .coda{grid-template-columns:auto auto auto}#fine .coda div{align-items:baseline}#fine>p.ultima{width:fit-content;margin:8px auto 0}#fine .tua{margin-top:3px}#fine .tua dd{color:var(--arancio);transition:color .4s}#fine.firmato .tua dd{color:inherit}#fine .tua #tuo{border-color:var(--arancio)}#fine #tuo{display:block;width:min(150px,42vw);height:25px;min-height:0;padding:0 0 3px;margin:0 0 0 auto;font-size:15px;line-height:21px;text-align:center;transition:border-color .2s,transform .5s cubic-bezier(.4,0,.2,1)}@media(pointer:coarse){#fine #tuo{font-size:16px}}
#fine #firma{margin-top:14px}#firma .testo{transition:opacity .4s,color .2s}.firmato #tuo{border-color:transparent!important;pointer-events:none}.firmato #firma .testo{opacity:0;visibility:hidden}
#fine .coda{margin:0}#fine>p.primadite{font-weight:700;margin:0 0 10px}
#fine .piccolo{font-size:15px;line-height:21px;margin-top:0}#fine p:first-child+.piccolo{margin-top:10px}
#fine dl{display:grid;grid-template-columns:auto auto;justify-content:center;column-gap:10px;margin:20px 0 10px;font-size:15px;line-height:21px}
#fine dl div{display:grid;grid-template-columns:subgrid;grid-column:1/-1}#fine dt{text-align:right}#fine dd{margin:0;text-align:left;white-space:pre-line}
#fine .riposo{color:var(--arancio)}#fine dl .somma{display:flex;justify-content:center;gap:.3em;font-weight:700;border-top:1.5px solid var(--ink);margin:7px 0 18px;padding-top:7px}
.testo{border:0;font-size:24px;padding:10px 24px;transition:color .2s}.testo span{display:inline-block;position:relative}.testo span::after{content:"";position:absolute;left:0;right:0;top:calc(100% + 4px);height:1.5px;background:currentColor;transform:scaleX(0);transform-origin:100% 50%;transition:transform .35s cubic-bezier(.4,0,.2,1)}
@media(hover:hover){.testo:hover{color:var(--arancio)}.testo:hover span::after{transform:scaleX(1);transform-origin:0 50%}}
.appare{animation:su 1.2s both}@keyframes su{from{opacity:0;visibility:hidden}}
input{font:300 17px Raleway,sans-serif;color:var(--testo);background:#fff;border:1.5px solid var(--ink);border-radius:0;min-height:48px;margin-top:5px;padding:8px 12px;width:100%}

#intro h2,#fine{font-size:21px;line-height:28px}
#conti:not([hidden]){--f:16px;gap:6px 8px;line-height:18px}.u{font-size:1em;width:18px;text-align:center}.u svg,#conti .zolla{width:14px;height:14px;margin:0;vertical-align:-1.5px}#conti .zolla{width:18px;height:18px;margin:0 -1px;vertical-align:-4px}
#intro #blocco,#fine .piccolo,#zuppa p,#comandi #mancano,#comandi #mancano.lungo{font-size:16px;line-height:24px}#fine dl,#fine .coda{font-size:16px;line-height:24px}
#bagna,#pausa,.testo{font-size:16px}
#comandi .riga{gap:8px}#bagna,#pausa,#frecce .due .testo{padding-left:14px;padding-right:14px}#fine #tuo,#fine .dati input{font-size:16px}
#testo{height:176px;display:flex;flex-direction:column;justify-content:center}#intro #blocco{height:auto;margin:0;padding:0}#intro h2{margin:0 0 10px;transition:opacity .45s}#testo:has(.sfuma) h2{opacity:0}#blocco div{width:min(304px,100%)}#blocco span{display:block;text-wrap:balance}#blocco span+span{margin-top:8px}
#comandi #mancano{white-space:normal;text-wrap:balance}#fine #tuo{width:min(160px,43vw)}
@media(max-width:619px){#comandi #mancano{height:48px}header.flusso{height:84px}}
@media(max-width:400px){#fine .coda{column-gap:7px;margin-inline:-10px}}
/* il disegno è a tre quarti e tutto ciò che gli sta sotto occupa sempre lo stesso spazio: cambiando testo non si muove */
#scena{width:100%;height:min(46.5vh,74vw - 24px,427px);height:min(46.5svh,74vw - 24px,427px)}#comandi,#zuppa{height:126px;padding-top:14px;min-height:0;flex:none}#zuppa{justify-content:flex-start}#zuppa b{font-size:16px}#zuppa p:first-child{line-height:24px}@media(max-width:619px){#zuppa{padding-top:38px}}
main,main button,main input,#conti,#conti b,#fine,#fine input,#fine .medio{font-weight:400}#blocco{color:var(--testo)}
#intro h2,#blocco strong,#zuppa b,#fine .somma,#fine .primadite,#fine p[style*="700"],#mancano[style*="700"]{color:var(--forte)}
#fine input{color:var(--forte)}#fine input::placeholder{color:var(--testo)}#fine.firmato #tuo{color:var(--testo)}
#comandi #mancano.spenta{opacity:1}
#bagna,#pausa,#pausa.spenta,#pausa.spenta:hover,.testo,#intro .freccia,#fine .freccia,#gioco .freccia{color:var(--forte)}
#bagna.ora{color:var(--arancio)}@media(hover:hover){#bagna:enabled:hover,#pausa:not(.spenta):hover,.testo:hover{color:var(--arancio)}}

#lato{display:contents}
/* sul tablet il disegno ha la misura del computer, come nella home */
@media(min-width:601px) and (max-width:899px){#scena{height:315px}#conti:not([hidden]){width:520px;margin-inline:auto}}
/* nel racconto non ci sono i contatori sopra: il disegno resta alla stessa altezza della home, non scende */
@media(max-width:899px){main[data-v=sito],main[data-v=intro]{padding-top:0}}
@media(min-width:900px){
main{flex:none;display:block;position:relative;width:100%;height:440px;padding:0}
/* al clic il disegno scivola una volta sola di 56px a sinistra, così disegno e testo insieme stanno centrati sul logo; poi non si muove più */
#scena{position:absolute;left:50%;top:78px;width:542px;height:315px;margin-left:-271px;transform:translateX(-56px);transition:transform .8s cubic-bezier(.4,0,.2,1)}main[data-v=sito] #scena{transform:none}
/* la colonna prende il posto delle ceste; la bassina non si sposta mai, nemmeno in pausetta */
#lato{position:absolute;left:calc(50% + 6px);top:30px;width:350px;height:410px;display:flex;flex-direction:column;align-items:center;justify-content:center}
main[data-v=intro] #lato{transform:translateY(12px)}main[data-v=gioco] #lato{transform:translateY(15.5px)}main[data-v=fine] #lato{transform:translateY(12px)}main[data-v=fine] #lato:has(.ultima){transform:translateY(17px)}
#lato #conti,#lato #conti.flusso{width:auto;height:66px;margin:0 0 22px;padding:0;align-self:center;text-align:right}
/* mentre si gioca contatori e tasti stanno più vicini: i contatori stanno in fondo al loro riquadro, la riga della pausetta li fa salire
   invece di spingere giù testo e tasti, che così non si muovono mai */
main[data-v=gioco] #lato #conti.flusso{align-content:end;margin-bottom:16px}
#comandi #mancano{height:48px;display:flex;flex-direction:column;justify-content:flex-end}#comandi,#zuppa{height:112px;padding-top:0}#zuppa{padding-top:24px}#comandi .riga{margin-top:-17px}
#lato section{padding:0!important;margin:0;max-width:100%}
#fine dl{margin:14px 0 4px}#fine dl .somma{margin-bottom:12px}#fine .freccia{margin-top:0}
#fine .piccolo+form{margin-top:6px}}
#fine .titolo+.piccolo{margin-top:10px}
@media(min-width:900px){
#lato #fine{height:224px;padding:0 0 48px!important;position:relative;display:flex;flex-direction:column;justify-content:center;flex:none}
#fine .freccia,#fine #firma{position:absolute;top:176px;height:48px;min-height:0;left:0;right:0;margin:0 auto!important}
#fine dl,#fine .coda{margin:0}#fine .piccolo+dl{margin-top:8px}#fine dl .somma{margin:7px 0 12px}#fine dl .somma{margin-bottom:0!important}#fine:has(#prosegui){justify-content:flex-end!important}
#fine .piccolo+form:not(#firma){margin-top:10px}
#lato #fine:has(.ultima),#lato #fine:has(.dati){height:auto;padding:0!important}}
#conti{transition:transform .9s cubic-bezier(.4,0,.2,1)}#conti b,#conti .u{transition:opacity .25s,color .5s}#conti.finito b,#conti.finito .u{color:var(--arancio)}
#comandi{transition:opacity .5s}#comandi.via{opacity:0;pointer-events:none}
#gioco{position:relative}#gioco .freccia{position:absolute;left:0;right:0;margin:0 auto;bottom:16px;height:44px;min-height:0}
@media(min-width:900px){#gioco .freccia{bottom:10px}}
#fine .dati{width:min(236px,100%);grid-template-columns:64px minmax(0,1fr);gap:0 12px;margin:0 auto 8px}#fine .dati input{height:30px;min-height:0;padding:3px 0 2px;font-size:14px;border-bottom-width:1px}#fine .dati input::placeholder{font-size:13px}
@media(pointer:coarse){#fine .dati input{height:36px;font-size:16px}}
`;

const FRECCIA = '<path d="M1 6H24.5M19.5 1 24.5 6 19.5 11"/>';
const HTML = `
<div class="radice">
<header id="conti"><div id="tempo"><b id="ore" title="${T('Ore di lavoro')}">0&#8239;h</b><span class="u"><svg viewBox="0 0 720 720" role="img" aria-label="${T('Ore di lavoro')}" fill="none" stroke="currentColor" stroke-width="45"><circle cx="360" cy="360" r="337.5"/><path d="M360 160V372L510 462"/></svg></span></div><div id="sonno" hidden><b id="fermo" title="${T('Tempo in pausetta')}">0</b><span class="u"><svg viewBox="0 0 720 720" role="img" aria-label="${T('Tempo in pausetta')}" fill="none" stroke="currentColor" stroke-width="45" stroke-linecap="round" stroke-linejoin="round"><path d="M310 142A277 277 0 1 0 577 480A222 222 0 0 1 310 142Z"/><path d="M400 205H530L400 345H530M600 40H697L600 145H697"/></svg></span></div><div id="conto" hidden><b id="manca" title="${T('Tempo alla prossima bagnata')}">0:00:00</b><span class="u"><svg viewBox="0 0 720 720" role="img" aria-label="${T('Tempo alla prossima bagnata')}" fill="none" stroke="currentColor" stroke-width="45" stroke-linecap="round" stroke-linejoin="round"><path d="M150 45H570M150 675H570M210 45C210 250 330 300 330 360C330 420 210 470 210 675M510 45C510 250 390 300 390 360C390 420 510 470 510 675M270 620Q360 540 450 620"/></svg></span></div><b id="zucchero" title="${T('Zucchero versato')}">0</b><span class="u"><svg class="zolla" viewBox="0 0 720 720" role="img" aria-label="${T('Zucchero versato')}"><path d="M360 24L654 176V506L360 658L66 506V176ZM66 176L360 328L654 176M360 328V658" fill="none" stroke="currentColor" stroke-width="38" stroke-linejoin="round" stroke-linecap="round"/><g fill="currentColor"><circle cx="360" cy="128" r="29"/><circle cx="250" cy="196" r="29"/><circle cx="436" cy="218" r="29"/><circle cx="138" cy="316" r="29"/><circle cx="232" cy="428" r="29"/><circle cx="140" cy="470" r="29"/><circle cx="580" cy="300" r="29"/><circle cx="490" cy="400" r="29"/><circle cx="584" cy="462" r="29"/><circle cx="62" cy="640" r="29"/><circle cx="560" cy="664" r="29"/><circle cx="676" cy="612" r="29"/></g></svg></span></header>
<main id="main" data-v="sito">
<div id="scena"><slot></slot></div>
<div id="lato">
<section id="intro" hidden>
<div id="testo"><h2>${T('PROVIAMO!')}</h2>
<p id="blocco" aria-live="polite"></p></div>
<div id="frecce"><div class="due"><button class="testo attesa" id="accendi"><span>${T('Iniziamo')}</span></button><button class="testo" id="nograzie"><span>${T('No grazie')}</span></button></div><button id="avanti" class="freccia" aria-label="${T('Blocco successivo')}"><svg viewBox="0 0 26 12" aria-hidden="true">${FRECCIA}</svg><svg class="passa" viewBox="0 0 26 12" aria-hidden="true">${FRECCIA}</svg><svg id="tempo-blocco" class="corsa" viewBox="0 0 26 12" aria-hidden="true">${FRECCIA}</svg></button></div>
</section>
<section id="gioco" hidden>
<div class="sotto" id="comandi"><p id="mancano" role="status"></p><div class="riga"><button id="bagna" data-t="Bagna"><span id="parola">${T('Bagna')}</span></button><span id="bagnare" role="status"></span><button id="pausa"><span id="parola-p">${T('Pausetta')}</span></button></div></div>
<div class="sotto" id="zuppa" role="status" hidden><p><b>${T('È diventata una zuppa!')}</b></p><p>${T('Hai bagnato troppo e le mandorle<br>hanno troppa umidità, <b>devi ricominciare</b>.')}</p></div>
</section>
<section id="fine" hidden></section>
</div>
</main>
</div>`;

export function avviaGioco(box) {
  if (!box || box.dataset.gioco) return;
  // il disegno è quello dell'animazione del sito: animazione.js lo monta in [data-caramelle]
  const casa = box.querySelector('[data-caramelle]');
  if (!casa) return;
  if (!casa.caramelle) { if (document.readyState !== 'complete') addEventListener('load', () => avviaGioco(box), { once: true }); return; }
  box.dataset.gioco = '1';
  const ospite = document.createElement('div');
  ospite.className = 'gioco-30-ore';
  ospite.hidden = true;
  box.append(ospite);
  const R = ospite.attachShadow({ mode: 'open' });
  R.innerHTML = `<style>${CSS}</style>${HTML}`;
  const $ = i => R.getElementById(i);
  const server = creaServer(INDIRIZZO.includes('_INDIRIZZO_DA_METTERE') ? '' : INDIRIZZO);
  // Il disegno: animazione.js cerca i suoi pezzi nella pagina (document.getElementById), quindi il suo svg
  // non entra mai nello shadow DOM. A gioco aperto passa dentro l'ospite e lo shadow DOM lo mostra al posto
  // dello <slot> in #scena; a gioco chiuso torna in [data-caramelle]. È sempre lo stesso svg: niente da far combaciare
  const disegno = casa.caramelle, svg = disegno.svg;
  // Simona si mette la cuffietta: animazione.js avvisa quando far partire e fermare la musica
  const musica = creaMusica(); disegno.musica = si => musica.suona(si);
  if (!document.getElementById('gioco-30-ore-stile')) {
    const st = document.createElement('style'); st.id = 'gioco-30-ore-stile';
    st.textContent = '[data-caramelle],[data-caramelle] *,.gioco-30-ore,.gioco-30-ore>svg{-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}[data-caramelle]:focus{outline:0}[data-caramelle]:focus-visible{outline:3px solid #ff7700;outline-offset:3px}.gioco-30-ore.subito>svg,.gioco-30-ore.subito>svg *{transition:none!important}';
    document.head.append(st);
  }

  // l'animazione diventa la porta del gioco: cliccabile e raggiungibile da tastiera
  box.style.pointerEvents = 'auto';
  casa.style.cursor = 'pointer';
  casa.setAttribute('role', 'button'); casa.setAttribute('tabindex', '0'); casa.setAttribute('aria-label', T('Prova a fare i confetti'));
  casa.addEventListener('click', () => entra());
  casa.addEventListener('keydown', e => { if (e.key === 'Enter' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); entra(); } });
  // il suggerimento: un piccolo dito in alto a destra, sopra le ceste (sul telefono, dove le ceste non ci sono, nell'angolo in alto a destra del disegno). È un dettaglio, non un richiamo.
  // Sta dentro [data-caramelle], quindi sparisce da solo quando si apre il gioco. Non prende i clic
  const DITO = 20;
  const dito = document.createElement('img');
  dito.src = new URL('freccia.svg', import.meta.url).href; dito.alt = ''; dito.setAttribute('aria-hidden', 'true');
  dito.style.cssText = `position:absolute;z-index:2;width:${DITO}px;height:auto;pointer-events:none`;
  casa.style.position = 'relative'; casa.append(dito);
  const metteDito = () => {
    if (ospite.hidden === false) return;
    const k = svg.querySelector('.cm-ceste'), c = casa.getBoundingClientRect(), d = svg.getBoundingClientRect();
    const r = !stretto.matches && k ? k.getBoundingClientRect() : d; if (!r.width) return;
    // sopra le ceste, spostato a occhio da Andrea: 2 cm a sinistra e 0,7 cm in alto (76 e 26 px). Sul telefono resta nell'angolo
    const sopra = r !== d;
    dito.style.left = Math.round(Math.min(r.right, d.right) - c.left - DITO - (sopra ? 76 : 0)) + 'px';
    dito.style.top = Math.round(Math.max(r.top, d.top) - c.top - (sopra ? DITO + 10 + 26 : 0)) + 'px';
  };
  addEventListener('resize', metteDito); requestAnimationFrame(metteDito);
  // il gioco occupa tutta la larghezza della pagina, centrato sul logo
  const apriRiquadro = si => {
    const pad = parseFloat(getComputedStyle(box.parentElement).paddingLeft) || 0;
    ospite.style.margin = si ? `0 -${pad}px` : '';
  };
  // inquadratura: nel sito la scena intera (sotto i 600px solo Simona e la bassina, come fa animazione.js);
  // nel gioco la scena intera da 900px in su, sotto solo Simona e la bassina
  const stretto = matchMedia('(max-width:600px)'), ampio = matchMedia('(min-width:900px)');
  // sul tablet, entrando nel gioco, la scena si stringe piano su Simona e la bassina mentre le ceste svaniscono (niente salto)
  let giro = 0;
  const inquadra = piano => {
    disegno.stretto(stretto.matches);
    stringi((ospite.hidden ? !stretto.matches : ampio.matches) ? 1825.6 : 1068.9, piano === true);
  };
  const stringi = (w, piano) => {
    const da = svg.viewBox.baseVal.width || w, metti = x => svg.setAttribute('viewBox', `278.85 143.78 ${x} 1059.4`);
    cancelAnimationFrame(giro);
    if (!piano || Math.abs(da - w) < 1 || matchMedia('(prefers-reduced-motion:reduce)').matches) return metti(w);
    const t0 = performance.now(), D = 800;
    const passo = t => { const k = Math.min(1, (t - t0) / D), e = k < .5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2; metti(da + (w - da) * e); if (k < 1) giro = requestAnimationFrame(passo); };
    giro = requestAnimationFrame(passo);
  };
  stretto.addEventListener('change', inquadra); ampio.addEventListener('change', inquadra);
  // sotto i 900px, quando cambia quel che sta sopra o sotto il disegno, disegno e pagina scorrono piano al posto nuovo invece di saltare
  const scorre = fa => {
    if (largo.matches || matchMedia('(prefers-reduced-motion:reduce)').matches) return fa();
    const y0 = svg.getBoundingClientRect().top, h0 = box.getBoundingClientRect().height;
    for (const e of [box, $('scena')]) e.getAnimations().forEach(a => { if (a.id === 'scorre') a.cancel(); });
    fa();
    const y1 = svg.getBoundingClientRect().top, h1 = box.getBoundingClientRect().height, piano = { duration: 600, easing: 'cubic-bezier(.4,0,.2,1)', id: 'scorre' };
    if (!ospite.hidden && Math.abs(y1 - y0) > 1) $('scena').animate([{ transform: `translateY(${y0 - y1}px)` }, { transform: 'none' }], piano);
    if (Math.abs(h1 - h0) > 1) box.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], piano);
  };

  const visibile = { si: false };
  new IntersectionObserver(v => { visibile.si = v[0].isIntersecting; }).observe(ospite);
  // la barra e le frecce sono del gioco solo quando il gioco si vede e non si sta scrivendo in un campo
  const tastoMio = e => {
    if (ospite.hidden || ospite.inert || !visibile.si) return false; // mentre un passaggio sfuma i tasti aspettano
    const t = e.composedPath()[0];
    return !(t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable));
  };

  const TOT = 257, SETTE = 420;
  const F = $('fine');
  // da 900px in su il gioco sta accanto alla bassina, contatori compresi; sotto, resta in colonna
  const largo = matchMedia('(min-width:900px)');
  const posto = () => { largo.matches ? $('lato').prepend($('conti')) : $('main').before($('conti')); };
  posto(); largo.addEventListener('change', posto);
  const nuovo = () => ({ fase: 'sito', ore: 0, n: 0, t: 0, ultima: null, versate: 0, extra: 0, pausa: false, fermo: 0, pausette: 0 });
  let S = nuovo(), prima = Date.now(), timer = [], suonato = false, audio = null, mostra = { zuc: 0, ore: 0 };
  const dopo = (ms, f) => timer.push(setTimeout(f, ms)), ferma = () => { timer.forEach(clearTimeout); timer = []; };
  const oreMin = s => { const m = Math.floor(s / 60 + 1e-6); return [Math.floor(m / 60), m % 60]; };
  const tempo = s => { const [h, m] = oreMin(s); return h || !m ? h + '\u202fh' + (m ? ' ' + m + '\u202fmin' : '') : m + '\u202fmin'; };
  // lo stesso numero dei contatori, a parole
  const parole = s => { const [h, m] = oreMin(s), o = h ? h + T(h === 1 ? ' ora' : ' ore') : '', q = m ? m + T(m === 1 ? ' minuto' : ' minuti') : ''; return o && q ? o + T(' e ') + q : o || q; };
  const lavoro = () => S.ore * 3600 + S.t;
  // l'orologio non si azzera: ai lotti buttati (zuppa o scheda chiusa) si aggiunge quello in corso. Lo zucchero invece riparte da zero.
  // In zuppa il lotto è già stato sommato ai buttati, quindi non si conta due volte
  const oreFatte = () => ricordo.t + (ricordo.ora && ricordo.ora.L !== S.L ? ricordo.ora.t : 0) + (S.fase === 'zuppa' ? 0 : lavoro());
  const due = n => String(n).padStart(2, '0'), cifre = t => t.replace(/\d/g, '<i>$&</i>');
  // zucchero: 10 kg divisi per 257 bagnate, circa 39 g l'una. Contano anche quelle di troppo, quindi chi esagera supera i 10 kg
  const ZUCCHERO = 10000, zucchero = () => (S.n + (S.extra || 0)) * ZUCCHERO / TOT, kg = g => (Math.round(g / 10) / 100).toLocaleString(NUMERI) + '\u202fkg';
  const conti = () => {
    const g = S.fase !== 'sito', v = mostra.zuc, s = Math.floor(mostra.ore + 1e-6);
    $('zucchero').innerHTML = g ? cifre((Math.round(v) / 1000).toLocaleString(NUMERI, { minimumFractionDigits: 3, maximumFractionDigits: 3 })) + '\u202fkg' : kg(v);
    $('ore').innerHTML = g ? cifre(Math.floor(s / 3600) + ':' + due(Math.floor(s / 60) % 60) + ':' + due(s % 60)) : tempo(mostra.ore); attesaVista();
  };
  const allinea = () => { const z = zucchero(), q = mostra.zuc, d = z - q; mostra = { zuc: S.fase === 'gioco' && d > 0 && d < 400 ? q + Math.min(d, Math.max(6, d * .25)) : z, ore: oreFatte() }; conti(); };
  const sale = () => {
    const a = { ...mostra }, b = { zuc: zucchero(), ore: oreFatte() }, T = 1400, t0 = Date.now();
    const id = setInterval(() => { const k = Math.min(1, (Date.now() - t0) / T); if (k === 1) { clearInterval(id); allinea(); return; } mostra = { zuc: a.zuc + (b.zuc - a.zuc) * k, ore: a.ore + (b.ore - a.ore) * k }; conti(); }, 40);
    timer.push(id);
  };

  // cosa vede il disegno: lo stato, nient'altro
  const statoDisegno = () => {
    if (S.fase === 'sito') return 'apertura';
    if (S.fase === 'zuppa') return 'zuppa';
    if (S.fase === 'fine') return 'finito';
    if (S.fase === 'gioco') return S.pausa ? 'pausetta' : manca() > 0 ? 'asciuga' : 'attesa';
    return 'fermo';
  };
  // cuffietta e musica solo se la Pausetta nasce dal bottone, subito o quando si torna sul sito (vedi rientra).
  // Chi ricarica trova Simona che dorme, in silenzio
  let ascolta = false;
  // alla prima bagnata la bassina parte vuota e i confetti entrano dall'alto. Quelli rimasti fermi a metà giro (dopo una zuppa)
  // restano invisibili finché non sono usciti dietro al bordo: da lì rientrano da soli, in alto
  const giranti = [...svg.querySelectorAll('use')].filter(e => e.getAttribute('href') === '#cm-confetto' && e.parentNode.classList.contains('cm-dentro'));
  const daSopra = () => { const vuota = S.fase === 'gioco' && !S.n; for (const e of giranti) { const fuori = e.style.display === 'none'; if (vuota && !fuori) e.style.visibility = 'hidden'; else if (fuori && e.style.visibility) e.style.visibility = ''; } };
  // lotto nuovo: bassina ferma e vuota fino alla prima bagnata; più ore, più confetti
  const aggiornaDisegno = () => {
    const m = statoDisegno(); disegno.riempi(S.n / TOT); if (m !== 'pausetta') ascolta = false; disegno.silenzio(!ascolta);
    disegno.stato(m, S.n === 0); if (S.n > 1) disegno.avviata();
    daSopra();
  };
  // i tempi li detta il gioco: true quando Simona ha finito quello che stava facendo. Prima riallinea il disegno,
  // così due tasti premuti insieme non passano tutti e due. Non leggere mai disegno.pronta da sola
  const libera = () => { aggiornaDisegno(); return disegno.pronta; };
  // appena Simona comincia o finisce un gesto i tasti si aggiornano: anche in Pausetta, dove il resto del ciclo è fermo
  let eraPronta = true;
  const segui = () => { aggiornaDisegno(); if (disegno.pronta !== eraPronta) { eraPronta = disegno.pronta; if (S.fase === 'gioco') disegna(); } requestAnimationFrame(segui); };

  // la porta: l'animazione del sito o il gioco, mai tutti e due. Il disegno passa dall'una all'altro
  const mostraGioco = si => {
    if (si) torna.ferma();
    if (si === !ospite.hidden) return false;
    (si ? ospite : casa).append(svg);
    casa.style.display = si ? 'none' : '';
    apriRiquadro(si);
    ospite.hidden = !si;
    inquadra(si && !subito); if (!si) requestAnimationFrame(metteDito);
    return true;
  };
  // il ritorno all'animazione è delicato come la comparsa dei testi: su computer il testo svanisce mentre il disegno
  // torna al centro e le ceste ricompaiono; sul telefono il gioco svanisce e l'animazione riappare. Poi il disegno torna a casa
  const torna = (() => {
    let t = 0;
    const pulisci = () => { for (const e of [$('lato'), $('scena'), ospite, $('conti'), $('intro'), $('gioco'), F]) { e.style.transition = ''; e.style.opacity = ''; e.style.transform = ''; } ospite.style.pointerEvents = ''; };
    const f = () => {
      clearTimeout(t); const D = matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 800;
      ospite.style.pointerEvents = 'none';
      if (largo.matches) { $('lato').style.transition = `opacity ${D}ms ease`; $('lato').style.opacity = 0; $('scena').style.transform = 'none'; }
      // sotto i 900px svanisce solo il testo: il disegno resta, e sul tablet si riallarga piano mentre tornano le ceste
      else { for (const e of viste()) { e.style.transition = `opacity ${D}ms ease`; e.style.opacity = 0; } if (!stretto.matches) stringi(1825.6, D > 0); }
      t = setTimeout(() => {
        scorre(() => { mostraGioco(false); $('main').dataset.v = 'sito'; pulisci(); });
        if (D) { dito.animate([{ opacity: 0 }, { opacity: 1 }], { duration: D, easing: 'ease' }); }
      }, D);
    };
    f.ferma = () => { if (t) { clearTimeout(t); t = 0; pulisci(); } };
    return f;
  })();
  // I passaggi sono morbidi come i blocchi del racconto: quel che c'è svanisce, poi compare il nuovo.
  // Le regole non aspettano: si ritarda soltanto quel che si vede. Con «riduci movimento» il cambio è secco
  const VIA = 300, VIENE = 450, secco = () => matchMedia('(prefers-reduced-motion:reduce)').matches || ospite.hidden;
  const svanisce = e => e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: VIA, easing: 'ease', fill: 'forwards' });
  const appare = (e, ritardo = 0) => e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: VIENE, delay: ritardo, easing: 'ease', fill: 'backwards' });
  const pulito = e => e.getAnimations().forEach(a => { if (a.effect?.getComputedTiming().fill === 'forwards') a.cancel(); });
  // cambio di schermata: svaniscono contatori e testo, poi fa() compone la schermata nuova, che compare.
  // Mentre svanisce non si tocca niente (inert); se nel frattempo arriva un altro cambio, vale l'ultimo
  let cambio = null;
  const viste = () => [$('conti'), $('intro'), $('gioco'), F].filter(e => !e.hidden);
  const sfuma = fa => {
    if (secco()) return fa();
    if (cambio) { cambio.fa = fa; return; }
    const prima = viste(); cambio = { fa }; ospite.inert = true; prima.forEach(svanisce);
    setTimeout(() => { const f = cambio.fa; cambio = null; ospite.inert = false; prima.forEach(pulito); scorre(f); viste().forEach(e => appare(e)); }, VIA);
  };
  // due cose che si danno il cambio nello stesso posto (i pulsanti e la zuppa, la clessidra e la luna): una svanisce, poi l'altra compare.
  // Per le righe dei contatori (display:contents) si sfumano i figli
  const pezzi = e => getComputedStyle(e).display === 'contents' ? [...e.children] : [e];
  const scambia = (fuori, dentro) => {
    clearTimeout(fuori._scambio); clearTimeout(dentro._scambio);
    if (secco() || fuori.hidden) { [fuori, dentro].forEach(e => pezzi(e).forEach(pulito)); fuori.hidden = true; dentro.hidden = false; return; }
    pezzi(fuori).forEach(svanisce);
    fuori._scambio = setTimeout(() => { pezzi(fuori).forEach(pulito); fuori.hidden = true; dentro.hidden = false; pezzi(dentro).forEach(e => appare(e)); }, VIA);
  };
  let subito = false; // vero mentre chi ricarica rientra: il gioco c'è già, senza scivolo
  const vedi = i => {
    if (i === 'sito') { aggiornaDisegno(); if (ospite.hidden) $('main').dataset.v = 'sito'; else torna(); return; }
    // appena aperto il disegno parte dal centro e scivola a sinistra
    const aperto = mostraGioco(true); if (aperto && !subito) { $('main').dataset.v = 'sito'; void ospite.offsetWidth; }
    $('main').dataset.v = i;
    for (const x of ['intro', 'gioco', 'fine']) $(x).hidden = x !== i;
    $('conti').hidden = false; $('conti').className = i === 'gioco' ? 'flusso' : ''; sonno(); $('tempo').classList.remove('ora'); F.style.paddingTop = '';
    aggiornaDisegno();
    // all'ingresso il disegno resta dov'è e il testo compare piano, come i blocchi del racconto
    if (aperto && !subito && !matchMedia('(prefers-reduced-motion:reduce)').matches) queueMicrotask(() => viste().forEach(e => appare(e, 150)));
  };
  // il richiamo quando i confetti sono asciutti: una campanella lontana, un tocco solo
  const campanella = (a, o, t) => [[1, .16, 1.8], [2.01, .05, 1.1], [2.76, .035, .7], [5.4, .008, .25]].forEach(([m, v, l]) => { const s = a.createOscillator(), g = a.createGain(); s.frequency.value = 523 * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0005, t + l); s.connect(g).connect(o); s.start(t); s.stop(t + l + .05); });
  const suona = () => { if (audio) campanella(audio, audio.destination, audio.currentTime + .02); };
  const apriAudio = () => { try { audio ??= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch {} };

  // il racconto iniziale: un blocco alla volta, a tempo di lettura. Tocco, barra o freccia destra: avanti; freccia sinistra: indietro
  const BLOCCHI = ['È venuto il momento di metterti alla prova e *produrre i tuoi primi confetti*.\nTi serviranno una bassina, acqua, zucchero, mandorle e un po’ di pazienza.',
    'Tutto ciò che è ricoperto da una sottile crosta di zucchero è un confetto.\nI confetti più conosciuti sono quelli con la *mandorla* all’interno.',
    'Il tuo primo lotto saranno proprio le *Ghiaie*, il confetto di CaraMelle con all’interno le mandorle del *Consorzio della Mandorla Piemontese*.',
    'Per farli mettiamo in bassina 5 chili di *rotti di mandorla*.\nA CaraMelle piace usare le mandorle che in sgusciatura si rompono e sarebbero destinate a diventare farina.\n*Tranquillo, per te non cambia nulla!*',
    'Per fare la crosta di zucchero devi bagnare le mandorle *ogni 7 minuti* con una soluzione di acqua e zucchero.\nAsciugando, l’acqua evaporerà lasciando solo un sottile strato di zucchero.',
    'Sei pronto?\nPer ottenere una buona copertura di zucchero ci vogliono all’incirca *30 ore*, ma non preoccuparti, premi *Pausetta* se vuoi fermarti a riposare.',
    'P.S. Prima di chiudere la pagina *premi Pausetta*, ritroverai i confetti dove li hai lasciati.\nSe la confetteria ti ha stufato non c’è problema, chiudi la pagina.']; // a capo = frase nuova, con un piccolo spazio
  const BLOCCHI_EN = ['The time has come to put yourself to the test and *make your first confetti*.\nYou’ll need a coating pan, water, sugar, almonds and a little patience.',
    'Anything covered in a thin crust of sugar is a confetto.\nThe best-known confetti have an *almond* inside.',
    'Your first batch will be *Ghiaie*, CaraMelle’s confetti with almonds from the *Consorzio della Mandorla Piemontese* inside.',
    'To make them we put 5 kilos of *broken almonds* in the pan.\nCaraMelle likes to use the almonds that break during shelling and would otherwise become flour.\n*Don’t worry, it changes nothing for you!*',
    'To build the sugar crust you have to wet the almonds *every 7 minutes* with sugar syrup.\nAs it dries, the water evaporates, leaving only a thin layer of sugar.',
    'Ready?\nA good sugar coating takes about *30 hours*, but don’t worry: press *Break* whenever you want to rest.',
    'P.S. Before closing the page *press Break*, and you’ll find your confetti where you left them.\nIf you’ve had enough of confectionery, no problem, just close the page.'];
  if (INGLESE) BLOCCHI.splice(0, BLOCCHI.length, ...BLOCCHI_EN);
  let blocco = 0;
  const RITORNO = 30000; // chi non sceglie entro 30 secondi ritrova l'animazione del sito
  const racconta = i => {
    if (i < 0 || i >= BLOCCHI.length) return; ferma(); blocco = i;
    const e = $('blocco'), ultimo = i === BLOCCHI.length - 1, scrivi = () => {
      const c = document.createElement('div'); e.replaceChildren(c);
      for (const f of BLOCCHI[i].split('\n')) { const q = document.createElement('span'); q.append(...f.split('*').map((t, k) => { if (k % 2 === 0) return t; const g = document.createElement('strong'); g.textContent = t; return g; })); c.append(q); }
      e.className = ''; R.querySelector('#intro h2').hidden = i > 0;
      if (ultimo) { dopo(900, () => $('accendi').classList.remove('attesa')); dopo(900 + RITORNO, () => sito()); }
      else { const d = 1900 + BLOCCHI[i].length * 50, f = $('tempo-blocco'); f.style.setProperty('--d', d + 'ms'); f.setAttribute('class', 'corsa corre'); dopo(d, () => racconta(i + 1)); }
    };
    $('tempo-blocco').setAttribute('class', 'corsa'); void $('avanti').offsetWidth;
    $('avanti').classList.toggle('no', ultimo);
    $('accendi').classList.add('attesa'); if (e.textContent) { e.className = 'sfuma'; dopo(450, scrivi); } else scrivi();
  };
  const intro = (da = 0) => { ferma(); S = nuovo(); S.fase = 'intro'; vedi('intro'); $('conti').hidden = true; $('blocco').textContent = ''; racconta(da); };
  $('avanti').onclick = () => racconta(blocco + 1);
  $('intro').addEventListener('click', e => { if (!e.target.closest('button')) racconta(blocco + 1); });
  addEventListener('keydown', e => {
    if (S.fase !== 'intro' || !tastoMio(e)) return; const b = e.composedPath()[0]?.closest?.('button');
    if (b && b.id !== 'avanti') return; if (b && (e.code === 'Space' || e.key.startsWith('Arrow'))) b.blur();
    if (e.code === 'Space' || e.key === 'ArrowRight') { e.preventDefault(); if (!e.repeat) racconta(blocco + 1); }
    if (e.key === 'ArrowLeft') racconta(blocco - 1);
  });

  // l'apertura: l'animazione del sito. Un clic e al suo posto compare il gioco
  const sito = () => { ferma(); S = nuovo(); S.fase = 'sito'; vedi('sito'); };
  const entra = () => { if (S.fase === 'sito') { apriAudio(); if (dalBottone(ritrova())) { musica.prepara(); musica.carica(); } scorre(() => riapri()); } };

  // la bassina
  const gioco = () => { ferma(); soli = false; centra(); S.fase = 'gioco'; allinea(); vedi('gioco'); clearTimeout($('comandi')._scambio); clearTimeout($('zuppa')._scambio); clearTimeout(avvisoT); avvisoT = 0; $('mancano').textContent = ''; $('comandi').hidden = false; $('comandi').style.visibility = ''; $('zuppa').hidden = true; suonato = false; prima = Date.now(); disegna(); };
  $('accendi').onclick = () => { apriAudio(); butta(); sfuma(gioco); }; $('nograzie').onclick = () => sito();
  // versate = quante volte si è versato dall'ultima bagnatura buona, compresa quella
  const TROPPE = 3, ZUPPA = 10, attesa = () => S.versate > TROPPE ? SETTE * 2 : SETTE;
  let prestoFino = 0; // gli avvisi restano 5 secondi: «Aspetta 7 minuti…» una volta sola per lotto, «Son troppo bagnati» a ogni bagnata dalla 4ª alla 10ª
  const manca = () => S.ultima === null ? 0 : Math.max(0, attesa() - (S.t - S.ultima));
  const bagna = () => {
    if (S.fase !== 'gioco' || S.pausa || S.n >= TOT || !libera()) return; // dopo l'ultima si aspetta soltanto: niente zuppa a lotto finito
    apriAudio();
    if (manca() === 0 && S.n < TOT) {
      if (!S.n) { // la prima bagnata: il tempo parte qui, e il server apre il lotto con la sua ora
        S.L = rnd(); server.evento(S.L, 'nuovo', { precedente: ricordo.ultimo || null });
      }
      S.n++; S.ultima = S.t; S.versate = 1; suonato = false;
    }
    else {
      S.extra = (S.extra || 0) + 1; const troppi = ++S.versate > TROPPE;
      if (troppi) S.ultima = S.t; // troppo bagnati: i 14 minuti ripartono da qui
      // «Aspetta 7 minuti…» una volta sola per lotto; «Son troppo bagnati» a ogni bagnata di troppo, così è chiaro che si va verso la zuppa
      if (troppi || !S.vistoPresto) { S.vistoPresto = true; prestoFino = Date.now() + 5000; }
    }
    disegno.versa(); if (S.versate > ZUPPA) return zuppa(); disegna();
  };
  // più di 10 bagnate di fila: è una zuppa. Il testo prende il posto dei pulsanti, dopo 10 secondi si riparte da capo con "Ricominciamo"
  const zuppa = () => {
    segna(); if (S.L) server.evento(S.L, 'zuppa'); butta(); ferma(); S.fase = 'zuppa'; allinea(); aggiornaDisegno(); scambia($('comandi'), $('zuppa')); $('tempo').classList.remove('ora');
    dopo(10000, () => sfuma(() => { S = nuovo(); S.daCapo = true; gioco(); }));
  };
  // in pausetta i contatori si spengono e compare il tempo di riposo, che riparte da quello delle pausette prima
  const orologio = s => cifre(Math.floor(s / 3600) + ':' + due(Math.floor(s / 60) % 60) + ':' + due(Math.floor(s) % 60));
  const sonno = () => { const z = S.fase === 'gioco' && S.pausa; $('conti').classList.toggle('dorme', z); riga(); if (z) $('fermo').innerHTML = orologio(S.fermo || 0); attesaVista(); };
  // la riga tra tempo e chili: clessidra mentre si gioca, luna in pausetta, niente altrove. Tra clessidra e luna il cambio è morbido
  let rigaOra = null;
  const riga = () => {
    const v = S.fase === 'gioco' ? (S.pausa ? 'sonno' : 'conto') : null; if (v === rigaOra) return;
    const era = rigaOra; rigaOra = v;
    if (era && v) return scambia($(era), $(v));
    for (const k of ['sonno', 'conto']) { clearTimeout($(k)._scambio); pezzi($(k)).forEach(pulito); $(k).hidden = k !== v; }
  };
  // quanto manca alla prossima bagnata: scende da 7 minuti (14 se troppo bagnati) e resta a zero finché non si bagna. In pausetta lascia il posto alla luna
  const attesaVista = () => { const v = S.fase === 'gioco' && !S.pausa; riga(); if (v) { const h = orologio(Math.ceil(manca() - 1e-6)); if ($('manca').dataset.h !== h) { $('manca').dataset.h = h; $('manca').innerHTML = h; } } };
  // dopo l'ultima bagnata restano solo i contatori: testo e pulsanti svaniscono e loro scivolano al centro
  let soli = false;
  const centra = ritocco => {
    const c = $('conti'), q = $('comandi').getBoundingClientRect(); if (!soli) { c.style.transform = ''; $('comandi').classList.remove('via'); return; }
    $('comandi').classList.add('via'); for (const a of c.getAnimations()) a.cancel(); mostra.zuc = zucchero(); conti(); // subito 10,000: così la larghezza è quella finale
    const era = c.style.transform; c.style.transition = 'none'; c.style.transform = ''; const Rr = [...c.querySelectorAll('b,.u')].map(e => e.getBoundingClientRect()).filter(x => x.width), x = (Math.min(...Rr.map(a => a.left)) + Math.max(...Rr.map(a => a.right))) / 2, y = (Math.min(...Rr.map(a => a.top)) + Math.max(...Rr.map(a => a.bottom))) / 2;
    const va = `translate(${Math.round(q.left + q.width / 2 - x)}px,${Math.round(q.top + (largo.matches ? -31 : 40) - y)}px)`;
    if (largo.matches) { c.style.transform = era; void c.offsetWidth; c.style.transition = ''; c.style.transform = va; return; }
    // sul telefono in mezzo c'è il disegno: invece di passarci sopra svaniscono in alto e ricompaiono sotto
    c.style.transform = va; void c.offsetWidth; c.style.transition = ''; if (!ritocco) c.animate([{ transform: era || 'none', opacity: 1 }, { transform: era || 'none', opacity: 0, offset: .4 }, { transform: va, opacity: 0, offset: .401 }, { transform: va, opacity: 1 }], 1000);
  };
  addEventListener('resize', () => { if (soli) centra(true); });
  // il messaggio sopra i pulsanti: quando cambia genere (un avviso al posto del conto delle bagnate, e ritorno) svanisce e ricompare;
  // se cambia solo il numero delle bagnate rimanenti si aggiorna e basta
  let avvisoOra = null, avvisoT = 0;
  const avviso = p => {
    const m = $('mancano'), voluto = avvisoT ? avvisoOra : null;
    if ((voluto || {}).r === p.r || (!avvisoT && m.textContent === p.r)) { if (avvisoT) avvisoOra = p; return; }
    const scrivi = q => { m.textContent = q.r; m.style.fontWeight = q.peso; m.classList.toggle('lungo', q.lungo); m.classList.toggle('riposo', q.riposo); m.classList.toggle('spenta', q.spenta); m.dataset.tipo = q.tipo; };
    if (avvisoT) { avvisoOra = p; return; } // sta già svanendo: comparirà l'ultimo
    if (secco() || !m.textContent || m.dataset.tipo === p.tipo || $('gioco').hidden || $('comandi').hidden) { scrivi(p); return; }
    avvisoOra = p; svanisce(m);
    avvisoT = setTimeout(() => { avvisoT = 0; pulito(m); scrivi(avvisoOra); appare(m); }, VIA);
  };
  const disegna = () => {
    sonno(); { const s = S.n >= TOT && !S.pausa; if (s !== soli) { soli = s; centra(); } }
    const m = manca(), b = $('bagna'), fine = S.n >= TOT, sveglia = libera(), ora = !S.pausa && !fine && sveglia && m === 0; b.disabled = S.pausa || fine || !sveglia;
    const et = S.n || !S.daCapo ? 'Bagna' : 'Ricominciamo'; b.dataset.t = et; if ($('parola').textContent !== T(et)) $('parola').textContent = T(et);
    const attendi = !S.pausa && m > 0 && Date.now() < aspetta, troppo = !S.pausa && S.versate > TROPPE && m > 0 && Date.now() < prestoFino,
      // ha bagnato prima del tempo, ma non ancora troppo: gli si spiega che il tasto deve tornare arancione
      presto = !S.pausa && S.versate > 1 && !troppo && m > 0 && Date.now() < prestoFino,
      r = attendi ? T('Ora non puoi fare pausa! Aspetta che i confetti asciughino.') : S.pausa ? T('I confetti non si finiranno da soli: quando preferisci, si può riprendere.') : troppo ? T('Son troppo bagnati, si asciugheranno in più tempo!') : presto ? T('Aspetta 7 minuti prima di bagnare. Il tasto tornerà arancione.') : T('Bagnate rimanenti: ') + (TOT - S.n);
    // spenta finché non si è bagnato la prima volta, e mentre Simona fa un gesto
    $('pausa').disabled = !S.n || (fine && !S.pausa) || !sveglia; $('pausa').classList.toggle('spenta', $('pausa').disabled || !S.pausa && m > 0);
    avviso({ r, tipo: attendi ? 'attendi' : S.pausa ? 'pausa' : troppo ? 'troppo' : presto ? 'presto' : 'conto', peso: troppo ? 700 : '', lungo: S.pausa || attendi || presto, riposo: S.pausa, spenta: attendi });
    b.classList.toggle('ora', ora); $('tempo').classList.toggle('ora', ora); b.style.opacity = S.pausa || fine ? .35 : 1; $('parola').style.setProperty('--m', S.n || !S.daCapo ? 1 - m / attesa() : 0);
    const t = ora ? T('Bagnare') : ''; if ($('bagnare').textContent !== t) $('bagnare').textContent = t;
    const pp = T(S.pausa ? 'Riprendi' : 'Pausetta'); if ($('parola-p').textContent !== pp) $('parola-p').textContent = pp;
  };
  // la pausetta si fa solo a confetti asciutti; riprendere si può sempre
  let aspetta = 0;
  // Il lotto si salva da solo in due posti:
  // - in pausetta e a lotto finito, nella memoria del browser: si può chiudere tutto e tornare quando si vuole;
  // - mentre si confetta, nella memoria della scheda, ogni volta che si lascia la pagina: chi va sul sito e torna (o il telefono che ricarica) ritrova la pausetta.
  //   Chiudendo la scheda quella memoria sparisce e il lotto si perde
  const LOTTO = 'caramelle-lotto'; let salvato = 0;
  // i lotti buttati con la zuppa restano nel conto: alla fine si sommano tutte le ore e i tentativi. Chi chiude la scheda senza pausetta riparte da zero (vedi riapri).
  // "ultimo" è il lotto buttato più recente: il prossimo lotto lo dice al server, che così conta i tentativi da sé
  const STORIA = 'caramelle-storia';
  const storia = () => { try { return { t: 0, fermo: 0, volte: 0, ...JSON.parse(localStorage.getItem(STORIA)) }; } catch { return { t: 0, fermo: 0, volte: 0 }; } };
  let ricordo = storia(), segnato = 0;
  const annota = () => { try { localStorage.setItem(STORIA, JSON.stringify(ricordo)); } catch {} };
  const segna = () => { if (S.n) { ricordo.ora = { t: S.t, fermo: S.fermo || 0, L: S.L }; annota(); } }; // il lotto in corso
  const butta = () => { const o = ricordo.ora; if (o) { ricordo = { t: ricordo.t + o.t, fermo: ricordo.fermo + o.fermo, volte: ricordo.volte + 1, ultimo: o.L || ricordo.ultimo }; annota(); } };
  const dimentica = () => { ricordo = { t: 0, fermo: 0, volte: 0 }; try { localStorage.removeItem(STORIA); } catch {} };
  const oreTutte = () => ricordo.t + S.t, pauseTutte = () => ricordo.fermo + (S.fermo || 0), tentativi = () => ricordo.volte + 1;
  const scriviLotto = (dove, s) => { try { window[dove].setItem(LOTTO, JSON.stringify({ S: s, quando: Date.now() })); } catch {} };
  // la pausetta nata lasciando la pagina (S.scheda) vale solo per questa scheda: torna se si ricarica, non se si chiude e si riapre
  const salva = () => { salvato = Date.now(); scriviLotto(S.scheda ? 'sessionStorage' : 'localStorage', S); try { scritto = !S.scheda && JSON.parse(localStorage.getItem(LOTTO))?.S.t === S.t; } catch { scritto = false; } };
  // lo stesso lotto aperto in due schede: se un'altra scheda l'ha ripreso, questa non deve riscriverci sopra la pausetta vecchia
  let scritto = false; // il browser ha davvero salvato (la memoria può essere negata o piena)
  const altrove = () => { if (!scritto || S.scheda || S.fase !== 'gioco' || !S.pausa) return false; try { const l = JSON.parse(localStorage.getItem(LOTTO))?.S; return !l || l.fase !== 'gioco' || l.L !== S.L || l.t !== S.t; } catch { return false; } };
  const scorda = () => { for (const d of ['localStorage', 'sessionStorage']) try { window[d].removeItem(LOTTO); } catch {} };
  const legge = dove => {
    try {
      const d = JSON.parse(window[dove].getItem(LOTTO)), s = d?.S; if (!s || !(s.n <= TOT)) return null; if (s.fase === 'fine') return s; if (s.fase !== 'gioco' || !s.pausa) return null;
      s.fermo = (s.fermo || 0) + Math.max(0, (Date.now() - d.quando) / 1000 * VEL);
      if (dove === 'sessionStorage' && !s.dalla && !s.scheda) s.dalla = d.quando; // pausetta nata lasciando la pagina: il server non la sa ancora
      if (dove === 'sessionStorage') s.scheda = true;
      return s;
    } catch { return null; }
  };
  const ritrova = () => legge('sessionStorage') || legge('localStorage');
  const dalBottone = l => !!l && l.fase === 'gioco' && l.pausa && !l.scheda; // Pausetta premuta, non nata lasciando la pagina
  // dopo l'ultima bagnata chi se ne va su un altro indirizzo ha abbandonato il lotto. Chi ricarica no
  const abbandona = () => { const l = legge('sessionStorage'); if (l && l.fase === 'gioco' && l.n >= TOT) try { sessionStorage.removeItem(LOTTO); } catch {} };
  // questa scheda era sul gioco quando è stata lasciata: ricaricando si rientra subito. Chi arriva da un link o dall'indirizzo trova la home
  // (la stessa domanda la fa index.html, per non mostrare la home mentre il gioco si carica)
  const DENTRO = 'caramelle-dentro';
  const eraDentro = () => { try { return sessionStorage.getItem(DENTRO) === '1'; } catch { return false; } };
  const ricaricata = () => performance.getEntriesByType?.('navigation')[0]?.type !== 'navigate' || !!document.wasDiscarded;
  const lascia = () => { try { S.fase === 'gioco' || S.fase === 'fine' ? sessionStorage.setItem(DENTRO, '1') : sessionStorage.removeItem(DENTRO); } catch {} if (S.fase === 'gioco') segna(); if (S.fase === 'gioco' && !S.pausa && S.n) scriviLotto('sessionStorage', { ...S, pausa: true, pausette: (S.pausette || 0) + 1, scheda: false }); else if (S.fase === 'gioco' && S.pausa && !altrove()) salva(); };
  let andata = false; // pagina lasciata: col tasto indietro torna visibile prima di pageshow, che deve ancora leggere il lotto
  // il segno che la pagina è stata lasciata davvero. Se è il telefono a scaricare la scheda dalla memoria pagehide non arriva: il segno manca e il lotto non è abbandonato
  const VIA_DA_QUI = 'caramelle-via', segnaVia = si => { try { const era = sessionStorage.getItem(VIA_DA_QUI) === '1'; si ? sessionStorage.setItem(VIA_DA_QUI, '1') : sessionStorage.removeItem(VIA_DA_QUI); return era; } catch { return false; } };
  addEventListener('pagehide', () => { andata = true; segnaVia(true); lascia(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) lascia(); else if (!andata && S.fase === 'gioco' && !S.pausa) try { sessionStorage.removeItem(LOTTO); } catch {} });
  const pausa = () => {
    if (S.fase !== 'gioco' || !S.n || (S.n >= TOT && !S.pausa) || !libera()) return; if (!S.pausa && manca() > 0) { aspetta = Date.now() + 5000; disegna(); return; }
    if (altrove()) return sito();
    S.pausa = ascolta = !S.pausa; delete S.scheda; if (S.L) server.evento(S.L, S.pausa ? 'pausa' : 'riprendi');
    if (S.pausa) { S.pausette = (S.pausette || 0) + 1; salva(); } else scorda(); apriAudio(); if (S.pausa) { musica.prepara(); musica.carica(); } disegna();
  };
  $('bagna').onclick = e => { e.stopPropagation(); bagna(); }; $('pausa').onclick = pausa; $('scena').addEventListener('click', bagna); // click, non pointerdown: scorrere la pagina col dito sul disegno non bagna
  // in bassina la barra versa sempre, anche dopo un clic su un pulsante (i pulsanti si usano con Invio)
  addEventListener('keydown', e => { if (e.code !== 'Space' || S.fase !== 'gioco' && S.fase !== 'zuppa' || !tastoMio(e)) return; e.preventDefault(); const t = e.composedPath()[0]; if (t?.tagName === 'BUTTON') t.blur(); if (!e.repeat) bagna(); });
  addEventListener('keyup', e => { const t = e.composedPath()[0]; if (e.code === 'Space' && t?.tagName === 'BUTTON' && (S.fase === 'gioco' || S.fase === 'zuppa') && tastoMio(e)) e.preventDefault(); });
  setInterval(() => {
    const o = Date.now(), d = Math.max(0, (o - prima) / 1000 * VEL); prima = o; if (S.fase !== 'gioco') return;
    if (S.pausa) { S.fermo = (S.fermo || 0) + d; if (o - salvato > 5000) { if (altrove()) return sito(); salva(); } sonno(); return; } // in pausetta si ferma tutto: la durata si annota soltanto, non si vede nel gioco
    if (S.n) S.t += d; // il tempo parte dalla prima bagnata
    const da = S.t - (S.ultima ?? 0);
    if (S.n >= TOT && da >= attesa()) { S.t = S.ultima + attesa(); return finita(); }
    if (manca() === 0 && !suonato && S.n < TOT) { suonato = true; suona(); }
    if (o - segnato > 5000) { segnato = o; segna(); }
    allinea(); disegna();
  }, 100);

  // la fine
  const metti = (tag, txt, cl) => { const e = document.createElement(tag); if (txt != null) e.textContent = txt; e.className = cl || 'appare'; F.append(e); return e; };
  let nomi = []; // l'elenco approvato, chiesto al server a fine lotto
  const finita = () => {
    ferma(); S.fase = 'fine'; S.t += 60; scorda(); salva(); delete ricordo.ora; annota(); sonno(); aggiornaDisegno();
    // il server confronta il tempo con la sua ora: se non torna, al posto di È FATTA! arriva "Qualcosa non torna"
    if (S.L) {
      const L = S.L;
      server.evento(L, 'fine', { bagnate: S.n, extra: S.extra || 0, tempo: Math.round(S.t), pausetta: Math.round(S.fermo || 0), pausette: S.pausette || 0, tentativi: tentativi(), oreTutte: Math.round(oreTutte()) })
        .then(r => { if (r?.ok && typeof r.regolare === 'boolean' && S.L === L) { S.verdetto = r.regolare; if (S.fase === 'fine') salva(); } });
    }
    server.nomi().then(n => { nomi = n; });
    // i contatori arrivano a 30 ore, diventano arancioni, e sotto arriva la freccia, ma solo a scena finita: il finale non si può tagliare. Da lì È FATTA! arriva da sola dopo 3 secondi
    const dopoScena = () => {
      if (S.fase !== 'fine' || $('prosegui')) return; if (!libera()) return requestAnimationFrame(dopoScena);
      const b = nuovaFreccia(); $('gioco').append(b); b.onclick = () => prosegui(); passa(b, 500, 2500, dopoFinita);
    };
    requestAnimationFrame(dopoScena); sale(); dopo(1400, () => { $('conti').classList.add('finito'); suona(); });
  };
  const dopoFinita = () => S.verdetto === false ? nonTorna() : elenco();
  // l'elenco: i tempi sommati danno il totale
  const elencoSubito = () => {
    $('prosegui')?.remove(); vedi('fine'); $('conti').hidden = true; F.style.paddingTop = '24px'; F.replaceChildren(); metti('p', T('È FATTA!')).style.fontWeight = 700;
    metti('p', T('Sei riuscito a completare un lotto di confetti!')).classList.add('piccolo'); metti('p', T('Per farlo è stato necessario:')).classList.add('piccolo');
    const min = x => Math.floor(x / 60 + 1e-6), pausaMin = pauseTutte() >= 60 ? min(pauseTutte()) : 0, tot = min(oreTutte()) + pausaMin, g = Math.floor(tot / 1440), resto = tot % 1440;
    const Rr = [tentativi() > 1 && [tentativi(), T('tentativi')], [tempo(oreTutte()), T('di bassina')], pausaMin && [tempo(pauseTutte()), T('di pausetta'), 'riposo'],
      [(g ? g + T(g === 1 ? ' giorno' : ' giorni') : '') + (g && resto ? (resto % 60 && resto > 59 ? ', ' : T(' e ')) : '') + (resto ? parole(resto * 60) : ''), T('in tutto'), 'somma']].filter(Boolean);
    const l = metti('dl'); // tutto è già al suo posto e si scopre riga per riga: la pagina resta centrata e non si muove
    Rr.forEach(([n, t, c], i) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); d.className = 'appare ' + (c || ''); a.textContent = n; b.textContent = t; d.style.animationDelay = 1.5 + i * .45 + 's'; d.append(a, b); l.append(d); });
    const da = 1900 + Rr.length * 450, b = nuovaFreccia(); b.style.animationDelay = da + 'ms'; passa(b, da, 6000, coda);
  };
  // il tempo non torna con l'ora del server: niente titoli di coda e niente premio
  const nonTornaSubito = () => {
    $('prosegui')?.remove(); ferma(); vedi('fine'); $('conti').hidden = true; F.style.paddingTop = '24px'; F.replaceChildren();
    const h = metti('p', T('Qualcosa non torna')); h.style.fontWeight = 700; h.classList.add('titolo');
    poi(1, righe(T('Le scorciatoie non sempre portano dove dovrebbero.'), 'piccolo'));
    poi(2.2, righe(T('Mi spiace, ma c’è una discrepanza con il tempo che hai impiegato.'), 'piccolo'));
    poi(3.4, righe(T('Se ti va di riprovare, non esitare a farlo.'), 'piccolo')).classList.add('ultima');
    dimentica(); scorda();
  };
  // la freccia di Proviamo!, anche qui: si colora mentre si legge, poi si va avanti da soli. Tocco, barra o freccia destra: subito
  const nuovaFreccia = () => { const b = metti('button'); b.id = 'prosegui'; b.classList.add('freccia'); b.setAttribute('aria-label', T('Avanti')); b.append(...[...$('avanti').children].map(x => { const y = x.cloneNode(true); y.removeAttribute('id'); return y; })); b.lastElementChild.setAttribute('class', 'corsa'); return b; };
  const passa = (b, da, ms, avanti) => { ferma(); delete b.dataset.ok; const f = b.lastElementChild; f.setAttribute('class', 'corsa'); void b.offsetWidth; f.style.setProperty('--d', ms + 'ms'); b.prossimo = avanti; dopo(da, () => { b.dataset.ok = 1; f.setAttribute('class', 'corsa corre'); }); dopo(da + ms, () => avanti()); };
  const prosegui = () => { const b = $('prosegui'); if (b?.dataset.ok) b.prossimo(); };
  F.addEventListener('click', prosegui);
  // durante il finale la barra non fa niente, nemmeno scorrere la pagina
  addEventListener('keydown', e => { if (e.code === 'Space' && S.fase === 'fine' && !$('gioco').hidden && !$('prosegui') && tastoMio(e)) e.preventDefault(); });
  addEventListener('keydown', e => { if ($('prosegui') && tastoMio(e) && (e.code === 'Space' || e.key === 'ArrowRight')) { e.preventDefault(); if (!e.repeat) prosegui(); } });
  // ogni schermata è già composta e si scopre a tempo: niente si sposta
  const poi = (s, e) => { e.style.animationDelay = s + 's'; return e; };
  const righe = (t, cl) => { const e = metti('p', t); e.classList.add(cl, 'righe'); return e; };
  // COTILLON!: i dati per spedire il premio. Tutti servono, quindi finché ne manca uno il pulsante resta grigio
  const regaloSubito = () => {
    ferma(); F.classList.remove('firmato'); F.replaceChildren();
    const ti = metti('p', 'COTILLON!'); ti.style.fontWeight = 700; ti.classList.add('titolo');
    poi(.8, righe(T('Mi fa piacere farti provare\nciò per cui hai così duramente lavorato.'), 'piccolo'));
    const f = poi(2, metti('form')), C = [['d-nome', T('Nome e cognome'), 'name', 80], ['d-via', T('Indirizzo'), 'street-address', 120], ['d-cap', T('CAP'), 'postal-code', 12], ['d-citta', T('Città'), 'address-level2', 60], ['d-tel', T('Telefono'), 'tel', 25]];
    f.innerHTML = '<div class="dati">' + C.map(([i, t, c, m]) => `<input id="${i}" placeholder="${t}" aria-label="${t}" autocomplete="${c}" maxlength="${m}" required${i === 'd-tel' ? ' type="tel"' : ''}>`).join('') + '</div><button class="testo spenta"><span>' + T('Spediscimi qui il premio') + '</span></button>';
    f.noValidate = true;
    // il telefono accetta solo i segni che accetta il foglio (le lettere non si scrivono nemmeno) e vuole almeno 6 cifre
    const tel = $('d-tel'), pulisci = v => v.replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\s/g, ' ').replace(/[^0-9 +().\/-]/g, '');
    const buono = x => x === tel ? pulisci(x.value).replace(/\D/g, '').length >= 6 : !!x.value.trim();
    const campi = C.map(([i]) => $(i)), pieno = () => campi.every(buono), tasto = f.querySelector('.testo');
    let spedisce = false;
    const aspettaServer = si => { spedisce = si; campi.forEach(x => { x.readOnly = si; }); tasto.classList.toggle('spenta', si || !pieno()); f.setAttribute('aria-busy', si); };
    f.oninput = () => { const v = pulisci(tel.value); if (v !== tel.value) tel.value = v; tasto.classList.toggle('spenta', !pieno()); };
    f.onsubmit = e => {
      e.preventDefault(); if (spedisce) return; tel.value = pulisci(tel.value); if (!pieno()) { campi.find(x => !buono(x))?.focus(); return; }
      const [nome, via, cap, citta, numero] = campi.map(x => x.value.trim());
      // GRAZIE! solo quando i dati sono davvero nel foglio. Senza rete la coda riprova da sola, e intanto il modulo resta qui
      if (!S.L) return grazie();
      aspettaServer(true);
      server.evento(S.L, 'premio', { nome, via, cap, citta, tel: numero, tempo: Math.round(oreTutte()), tentativi: tentativi() })
        .then(r => { if (!f.isConnected) return; if (r?.ok) grazie(); else if (r?.errore === 'tempo') nonTorna(); else aspettaServer(false); });
    };
  };
  // chi ha finito prima, in ordine di arrivo
  const PRIMA = [['Silvio Frigero', 29 * 3600 + 59 * 60, '25/02/23']]; // un omaggio: resta sempre il primo. Gli altri arrivano dal foglio, solo se approvati
  const oggi = () => new Date().toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: '2-digit' });
  // titoli di coda: chi ha finito prima, in ordine di arrivo, e sotto l'ultimo la riga del giocatore. Firmando non si muove niente
  const codaSubito = () => {
    ferma(); F.replaceChildren(); let t = .6;
    const tutti = [...PRIMA, ...nomi.filter(x => x && typeof x.nome === 'string' && x.nome.trim()).map(x => [x.nome.trim().slice(0, 20), Number(x.sec) || 0, String(x.data || '').slice(0, 8)])];
    poi(t, righe(T(`Prima di te ${tutti.length === 1 ? 'ha' : 'hanno'} confettato`), 'piccolo')).classList.add('primadite'); t += 1;
    const l = metti('dl'); l.className = 'coda';
    const riga = (nome, ...resto) => { const d = document.createElement('div'), x = document.createElement('dt'); d.className = 'appare'; d.style.animationDelay = t + 's'; t += .8; x.append(nome); d.append(x, ...resto.map(r => { const y = document.createElement('dd'); y.textContent = r; return y; })); l.append(d); return d; };
    tutti.forEach(([n, s, g]) => riga(n, tempo(s), g)); // x.append(stringa) = solo testo, mai HTML
    const n = document.createElement('input'); n.id = 'tuo'; n.maxLength = 20; n.placeholder = T('Inserisci il tuo nome'); n.setAttribute('aria-label', T('Inserisci il tuo nome')); n.autocomplete = 'nickname'; n.setAttribute('form', 'firma');
    riga(n, tempo(oreTutte()), oggi()).classList.add('tua');
    const f = poi(t, metti('form')); f.id = 'firma'; f.innerHTML = '<button class="testo"><span>' + T('Firma') + '</span></button>';
    const b = f.querySelector('button');
    f.onsubmit = e => {
      e.preventDefault(); n.value = n.value.trim(); if (!n.value) return regalo(); // chi non lascia il nome non entra nell'elenco, ma il sacchetto è anche suo
      if (S.L) server.evento(S.L, 'firma', { nome: n.value, tempo: Math.round(oreTutte()) });
      const c = document.createElement('span'); c.textContent = n.value; c.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;font-size:' + getComputedStyle(n).fontSize; n.after(c); const w = c.getBoundingClientRect().width; c.remove(); n.style.transform = `translateX(${Math.max(0, (n.clientWidth - w) / 2)}px)`; // il nome firmato scivola in fila con gli altri
      n.readOnly = true; n.tabIndex = -1; n.blur(); n.scrollLeft = 0; b.disabled = true; F.classList.add('firmato'); dopo(2800, regalo);
    };
  };
  // l'ultima schermata
  const grazieSubito = () => {
    ferma(); dimentica(); scorda(); F.classList.remove('firmato'); F.replaceChildren(); const h = metti('p', T('GRAZIE!')); h.style.fontWeight = 700; h.classList.add('titolo');
    poi(1, righe(T('Dedicare il proprio tempo a qualcosa è il modo migliore per prendersene cura.'), 'piccolo')); const u = poi(2.4, righe(T('La confetteria lo sa insegnare con dolcezza.'), 'piccolo')); u.classList.add('ultima');
  };

  // 4. tra una schermata finale e l'altra il testo vecchio svanisce prima che arrivi il nuovo
  const elenco = () => sfuma(elencoSubito), nonTorna = () => sfuma(nonTornaSubito), regalo = () => sfuma(regaloSubito), coda = () => sfuma(codaSubito), grazie = () => sfuma(grazieSubito);

  const riapri = (cuffia = !subito) => {
    // niente da ritrovare (scheda chiusa senza pausetta, o primo arrivo): si riparte da zero, orologio e tentativi compresi
    const l = ritrova(); if (!l) { dimentica(); return intro(); } S = l; ascolta = cuffia && dalBottone(l); mostra.zuc = zucchero(); // chi aveva premuto Pausetta ritrova cuffietta e musica, chi ricarica il silenzio. Coi chili già giusti: in pausetta i contatori non salgono
    if (S.fase === 'fine') { allinea(); return S.verdetto === false ? nonTorna() : elenco(); }
    try { sessionStorage.removeItem(LOTTO); } catch {}
    if (S.dalla) { if (S.L) server.evento(S.L, 'pausa', {}, S.dalla); delete S.dalla; } // la pausetta è cominciata quando si è lasciata la pagina
    gioco(); salva();
  };
  // chi ricarica o torna indietro mentre è nel gioco ci rientra subito, in Pausetta: bassina già ferma e Simona che dorme.
  // Il disegno riparte pulito da apertura e fermo, così animazione.js lo compone già addormentato
  // Chi aveva premuto Pausetta e torna sul sito, anche dopo aver chiuso tutto, la ritrova con la cuffietta già messa
  const rientra = cuffia => {
    subito = true; ospite.classList.add('subito'); disegno.stato('apertura'); disegno.stato('fermo', false);
    if (cuffia) { disegno.silenzio(true); disegno.stato('pausetta', false); } // passa dal sonno, dove ha già il pentolino: così con Riprendi lo ritira fuori dalla tasca
    riapri(!!cuffia); if (cuffia) { for (let i = 0; i < 220; i++) disegno.quadro(.5); disegna(); } // la bassina è già ferma, la cuffietta già all'orecchio, e Riprendi è acceso
    subito = false; setTimeout(() => ospite.classList.remove('subito'), 150);
  };
  // dove si arriva aprendo la pagina: chi aveva premuto Pausetta di nuovo nel gioco con la cuffietta, chi ricarica nel gioco con Simona che dorme, gli altri sulla home
  // (la stessa domanda la fa index.html, per non mostrare la home mentre il gioco si carica)
  const arriva = (ricarico, resta = true) => { const l = ritrova(); !ricarico && dalBottone(l) ? rientra(true) : l && resta && eraDentro() ? rientra() : sito(); };
  // il tasto indietro del browser può riportare la pagina com'era
  addEventListener('pageshow', e => { andata = false; if (!e.persisted) return; segnaVia(false); abbandona(); arriva(false); });
  const ricarico = performance.getEntriesByType?.('navigation')[0]?.type === 'reload' || !!document.wasDiscarded;
  if (segnaVia(false) && !ricarico) abbandona();
  arriva(ricarico, ricaricata());
  segui();
}
