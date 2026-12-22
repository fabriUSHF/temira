/* Música de fondo: navideña del 1 de diciembre al 1 de enero, la normal el resto del año.
   Se define en el panel con un MP3 o un enlace de YouTube; si hay los dos, suena el MP3. */
function esNavidad(ms) {
    var d = new Date((ms || Date.now()) - 6 * 3600000);   // Guatemala: UTC-6 todo el año
    return d.getUTCMonth() === 11 || (d.getUTCMonth() === 0 && d.getUTCDate() === 1);
}
function idYoutube(url) {
    var m = String(url || '').match(/^https?:\/\/(?:(?:www|m|music)\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})(?![\w-])/);
    return m ? m[1] : '';
}
function elegirMusica(c, ms) {
    var campo = esNavidad(ms) ? 'musicaNavidad' : 'musica';
    var mp3 = archivo(c[campo]), yt = idYoutube(c[campo + 'Youtube']);
    return mp3 ? { mp3: mp3 } : yt ? { youtube: yt } : null;
}
var musica = null, sonido = null, cajaYoutube = null, musicaIniciada = false;
function prepararMusica() {
    pararMusica(); sonido = null;
    musica = elegirMusica(contenido);
    document.getElementById('musicaBoton').hidden = !musica;
    if (!musica) return;
    if (musica.mp3) { sonido = new Audio(); sonido.preload = 'none'; sonido.loop = true; sonido.volume = 0.35; sonido.src = musica.mp3; sonido.onplay = sonido.onpause = pintarMusica; }
    if (!musicaIniciada && localStorage.getItem('temira_musica') !== 'no') {
        // Los navegadores solo permiten sonido después del primer toque o tecla
        document.addEventListener('click', primerToque, true);
        document.addEventListener('keydown', primerToque, true);
    }
}
function primerToque(e) {
    if (e.target.closest && e.target.closest('#musicaBoton, #videoCaja')) return;
    if (e.type === 'keydown' && ['Escape', 'Tab', 'Shift', 'Control', 'Alt', 'Meta'].indexOf(e.key) >= 0) return;
    if (localStorage.getItem('temira_musica') !== 'no' && !musicaSuena()) sonarMusica();
    quitarEspera();
}
function quitarEspera() {
    musicaIniciada = true;
    document.removeEventListener('click', primerToque, true);
    document.removeEventListener('keydown', primerToque, true);
}
function musicaSuena() { return !!cajaYoutube || !!(sonido && !sonido.paused); }
function sonarMusica() {
    if (!musica) return;
    document.querySelectorAll('#videoCaja video').forEach(function(v){ v.muted = true; });
    if (sonido) sonido.play().catch(pintarMusica);
    else if (!cajaYoutube) abrirYoutube(musica.youtube);
    pintarMusica();
}
function pararMusica() {
    if (sonido) sonido.pause();
    if (cajaYoutube) { cajaYoutube.remove(); cajaYoutube = null; }
    pintarMusica();
}
function alternarMusica() {
    quitarEspera();
    var suena = musicaSuena();
    localStorage.setItem('temira_musica', suena ? 'no' : 'si');
    if (suena) pararMusica(); else sonarMusica();
}
function pintarMusica() {
    var b = document.getElementById('musicaBoton');
    b.setAttribute('aria-pressed', String(musicaSuena()));
}
/* YouTube suena de fondo, sin verse, y se repite */
var YT = 'https://www.youtube-nocookie.com';
function abrirYoutube(id) {
    var f = cajaYoutube = crear('iframe', 'musica-youtube');
    f.title = 'Música de fondo'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true');
    f.allow = 'autoplay; encrypted-media'; f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.onload = function(){ if (f.contentWindow) f.contentWindow.postMessage('{"event":"listening","id":1,"channel":"widget"}', YT); };
    f.src = YT + '/embed/' + id + '?autoplay=1&loop=1&playlist=' + id + '&playsinline=1&controls=0&disablekb=1&enablejsapi=1&origin=' + encodeURIComponent(location.origin);
    document.body.appendChild(f);
}
function ordenYoutube(func, args) {
    if (cajaYoutube) cajaYoutube.contentWindow.postMessage(JSON.stringify({ event: 'command', func: func, args: args || [] }), YT);
}
window.addEventListener('message', function(e) {
    if (e.origin !== YT || !cajaYoutube || e.source !== cajaYoutube.contentWindow) return;
    var d; try { d = JSON.parse(e.data); } catch (x) { return; }
    if (d.event === 'onReady') { ordenYoutube('setVolume', [35]); ordenYoutube('playVideo'); }
    else if (d.event === 'onError') pararMusica();   // video borrado o que no permite usarse en otras páginas
});
/* Al salir de la pestaña se pausa y al volver continúa */
var pausadaPorOcultar = false;
document.addEventListener('visibilitychange', function() {
    if (cajaYoutube) return ordenYoutube(document.hidden ? 'pauseVideo' : 'playVideo');
    if (!sonido) return;
    if (document.hidden) { pausadaPorOcultar = !sonido.paused; sonido.pause(); }
    else if (pausadaPorOcultar) { pausadaPorOcultar = false; sonido.play().catch(function(){}); }
});
