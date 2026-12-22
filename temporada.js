/* Temporadas: cambian solas según la fecha de Guatemala.
   Para verlas antes de tiempo: ?temporada=halloween | navidad | valentin | madre | normal */
var TEMPORADAS = {
    navidad:   { saludo: 'Felices fiestas',          musica: 'musicaNavidad',   cae: [] },
    halloween: { saludo: 'Feliz Halloween',          musica: 'musicaHalloween', cae: ['calabaza', 'murcielago', 'hoja'] },
    valentin:  { saludo: 'Feliz San Valentín',       musica: 'musicaValentin',  cae: ['corazon', 'corazon2'] },
    madre:     { saludo: 'Feliz Día de la Madre',    musica: 'musicaMadre',     cae: ['petalo', 'petalo', 'flor'] }
};
function temporada(ms) {
    var d = new Date((ms || Date.now()) - 6 * 3600000), mes = d.getUTCMonth() + 1, dia = d.getUTCDate();   // Guatemala: UTC-6 todo el año
    if (mes === 12 || (mes === 1 && dia === 1)) return 'navidad';
    if (mes === 10 || (mes === 11 && dia === 1)) return 'halloween';
    return mes === 2 ? 'valentin' : mes === 5 ? 'madre' : '';
}
var temporadaActual = (function() {
    var m = /[?&]temporada=(\w+)/.exec(location.search);
    if (!m) return temporada();
    return TEMPORADAS.hasOwnProperty(m[1]) ? m[1] : '';
})();
if (temporadaActual) document.documentElement.dataset.temporada = temporadaActual;

function decorar() {
    if (!temporadaActual) return;
    var t = TEMPORADAS[temporadaActual], s = document.getElementById('saludo');
    s.textContent = t.saludo; s.hidden = false;
    var caja = document.createElement('div'), nieve = !t.cae.length, celular = window.innerWidth < 768;
    caja.className = 'cae'; caja.setAttribute('aria-hidden', 'true');
    var copos = ['❄', '❅', '❆', '✻', '✼', '❉'];
    for (var i = 0, n = nieve ? (celular ? 32 : 60) : (celular ? 14 : 26); i < n; i++) {
        var f = document.createElement('i'), tam = nieve ? Math.random() * 14 + 12 : Math.random() * 18 + 18;
        if (nieve) f.textContent = copos[i % copos.length];
        else f.style.backgroundImage = 'url(temporada/cae-' + t.cae[i % t.cae.length] + '.svg)';
        f.style.left = (Math.random() * 100) + '%';
        f.style.fontSize = tam + 'px';
        f.style.animationDuration = (Math.random() * 8 + (nieve ? 7 : 11)) + 's';
        f.style.animationDelay = (Math.random() * -19) + 's';
        f.style.opacity = (Math.random() * 0.25 + 0.75).toFixed(2);
        f.style.setProperty('--drift', ((Math.random() * 160) - 80) + 'px');
        caja.appendChild(f);
    }
    document.body.appendChild(caja);
}
