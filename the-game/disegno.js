// ═══════════════════════════════════════════════════════════════
// 30 ore di confetti — IL DISEGNO (segnaposto)
//
// Questo file si sostituisce per intero con il disegno definitivo.
// Il gioco gli parla in un modo solo:
//
//     const d = creaDisegno(contenitore);
//     d.stato('asciuga');
//
// Gli stati sono sei:
//   attesa    confetti asciutti, si aspetta la bagnata (anche nel racconto iniziale)
//   versa     una bagnata: parte il gesto del versare. Si può chiamare di
//             nuovo mentre versa (bagnate di fila). Gli stati attesa/asciuga
//             chiamati subito dopo NON interrompono il gesto: lo lasciano finire
//   asciuga   confetti bagnati, si asciugano
//   pausetta  la bassina sola, senza Simona
//   zuppa     troppa acqua: tutto fermo
//   finito    lotto finito: tutto fermo
//
// Il gioco chiama stato() anche più volte al secondo con lo stesso valore:
// le chiamate uguali alla precedente non fanno niente.
// Il contenitore ha già le misure giuste: il disegno lo riempie (100% x 100%).
// Regole, tempi e salvataggi non dipendono da niente di quello che c'è qui.
// ═══════════════════════════════════════════════════════════════

const IMG = n => new URL('img/' + n, import.meta.url).href;

const CSS = `
.disegno{display:block;width:100%;height:100%}
/* in pausetta resta solo la bassina, ferma e al centro */
.simona{transition:opacity .5s}#macchina{transition:transform .6s cubic-bezier(.4,0,.2,1)}.riposa .simona{opacity:0}.riposa #macchina{transform:translateX(-95px)}
#braccio{transform-box:view-box;transform-origin:117px 256px;transition:transform .45s cubic-bezier(.4,0,.3,1)}
#pentola{transform-box:view-box;transform-origin:226px 322px;transition:transform .4s}
#braccio.su{transform:rotate(-72deg)}#braccio.su #pentola{transform:rotate(72deg)}
#braccio.versa #pentola{transform:rotate(127deg)}
#getto{opacity:0;transition:opacity .15s}#getto.on{opacity:1}
@media(min-width:900px){.riposa #macchina{transform:none}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
`;

const SVG = `
<svg class="disegno" viewBox="0 0 565 560" role="img" aria-label="Simona accanto alla bassina">
<image class="simona" href="${IMG('corpo.png')}" width="965" height="560"/>
<g id="macchina"><image href="${IMG('bassina.png')}" width="965" height="560"/><image id="rivoir" href="${IMG('rivoir.png')}" x="-385" y="42" width="965" height="560"/>
<g id="segni" fill="none" stroke="#000" stroke-width="5" stroke-linecap="round"><path/><path/><path/></g>
<g id="palline" fill="#fff" stroke="#000" stroke-width="3.5">${'<circle r="5.5"/>'.repeat(7)}</g></g>
<g id="getto"><path d="M280 224C287 232 285 244 286 264" fill="none" stroke="#000" stroke-width="13" stroke-linecap="round"/><path d="M280 224C287 232 285 244 286 264" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/></g>
<g class="simona"><g id="braccio"><g id="pentola" fill="#fff" stroke="#000" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"><path d="M222 318 246 312" stroke-width="9"/><path d="M243 298C243 318 246 332 252 338 264 342 280 342 290 338 296 330 299 316 299 298Z"/><ellipse cx="271" cy="298" rx="28" ry="7"/></g><image href="${IMG('braccio.png')}" x="93.33" y="233.33" width="150" height="133.33"/></g></g>
</svg>`;

export function creaDisegno(contenitore) {
  const stile = document.createElement('style');
  stile.textContent = CSS;
  const tmp = document.createElement('div');
  tmp.innerHTML = SVG.trim();
  const svg = tmp.firstElementChild;
  contenitore.replaceChildren(stile, svg);
  const q = s => svg.querySelector(s);
  const braccio = (...c) => q('#braccio').setAttribute('class', c.join(' '));
  const getto = on => q('#getto').setAttribute('class', on ? 'on' : '');

  // sul computer il disegno si vede intero; sul telefono solo Simona e la bassina
  const largo = matchMedia('(min-width:900px)');
  const inquadra = () => svg.setAttribute('viewBox', largo.matches ? '0 0 965 560' : '0 0 565 560');
  inquadra(); largo.addEventListener('change', inquadra);

  let attuale = null, timer = [], muove = false;
  const dopo = (ms, f) => timer.push(setTimeout(f, ms));
  const ferma = () => { timer.forEach(clearTimeout); timer = []; };

  // ogni colpo in più tiene la pentola inclinata: si può versare in fretta
  const versa = () => {
    ferma(); const gia = muove; muove = true; braccio('su', ...(gia ? ['versa'] : []));
    dopo(gia ? 0 : 420, () => { braccio('su', 'versa'); dopo(gia ? 0 : 250, () => getto(true)); });
    const f = gia ? 450 : 1150;
    dopo(f, () => { getto(false); braccio('su'); }); dopo(f + 250, () => braccio()); dopo(f + 650, () => { muove = false; });
  };
  const fermaTutto = () => { ferma(); muove = false; braccio(); getto(false); };

  // la bassina gira mentre si confetta
  const lento = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let ang = 0, ultimo = 0;
  const gira = ts => {
    const dt = Math.min(60, ts - ultimo); ultimo = ts;
    if ((attuale === 'attesa' || attuale === 'versa' || attuale === 'asciuga') && !lento) ang += dt * .0011;
    [...q('#segni').children].forEach((p, i) => { let d = ''; for (let k = 0; k <= 6; k++) { const a = ang + i * 2.09 + k * .07; d += (k ? 'L' : 'M') + (441 + 84 * Math.cos(a)).toFixed(1) + ' ' + (169 + 122 * Math.sin(a)).toFixed(1); } p.setAttribute('d', d); });
    [...q('#palline').children].forEach((c, i) => { const f = (ang * .35 + i / 7) % 1, x = 236 + f * 92; c.setAttribute('cx', x); c.setAttribute('cy', (262 + f * 8 + Math.abs(Math.sin(ang * 5 + i * 1.7)) * -9 + (i % 2) * 13).toFixed(1)); c.style.opacity = Math.min(1, f * 8, (1 - f) * 8); });
    requestAnimationFrame(gira);
  };
  requestAnimationFrame(gira);

  return {
    stato(s) {
      if (s === 'versa') { attuale = 'versa'; svg.classList.remove('riposa'); versa(); return; }
      if (s === attuale) return;
      attuale = s;
      svg.classList.toggle('riposa', s === 'pausetta');
      if (s === 'pausetta' || s === 'zuppa' || s === 'finito') fermaTutto();
    }
  };
}
