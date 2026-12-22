/* =========================================================
   TEMIRA — Tienda (los datos vienen de datos.json)
   ========================================================= */
var WHATSAPP = '50231073256';

/* ---------- Estado ---------- */
var productos = [];
var carrito = [];
try { carrito = JSON.parse(localStorage.getItem('temira_carrito')) || []; } catch (e) { carrito = []; }
var wishlist = [];
try { wishlist = JSON.parse(localStorage.getItem('temira_wishlist')) || []; } catch (e) { wishlist = []; }
var contenido = {};
var currentFilter = '';
var currentSort = 'recent';
var POR_PAGINA = 8;
var limite = POR_PAGINA;
var currentModalId = null;

var filterNames = {
    'ofertas': 'Ofertas', 'rebajas': 'Rebajas', 'nuevo': 'Novedades',
    'popular': 'Populares', 'favoritos': 'Favoritos', 'todo': 'Toda la colección',
    'aretes': 'Aretes', 'dijes': 'Dijes', 'cadenas': 'Cadenas',
    'anillos': 'Anillos', 'pulceras': 'Pulseras', 'juegos': 'Juegos'
};

var cartSVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>';
var heartSVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8Z"/></svg>';
var heartFilledSVG = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8Z"/></svg>';

/* ---------- Helpers ---------- */
function escapeHtml(s) {
    if (!s) return '';
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;');
}
function parsePrice(s) {
    if (!s) return 0;
    var n = parseFloat(String(s).replace(/[^0-9.]/g, ''));
    return isNaN(n) ? 0 : n;
}
function formatQ(v) {
    return 'Q' + Number(v).toLocaleString('es-GT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function normalizarTexto(v) {
    return String(v || '').toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}
function esNuevo(p) {
    if (p.nuevo === true) return true;
    if (p.fechaCreacion) return (Date.now() - p.fechaCreacion) < (7 * 24 * 60 * 60 * 1000);
    return false;
}
function showToast(message, type) {
    var c = document.getElementById('toastContainer');
    if (!c) return;
    var t = document.createElement('div');
    t.className = 'toast ' + (type || 'success');
    t.textContent = message;
    c.appendChild(t);
    setTimeout(function() {
        t.style.opacity = '0';
        t.style.transform = 'translateY(8px)';
        setTimeout(function(){ t.remove(); }, 250);
    }, 2600);
}
function handleImgError(img) {
    img.style.display = 'none';
    var el = document.createElement('div');
    el.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:var(--pink-100);color:var(--muted);';
    el.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" style="width:32px;height:32px;opacity:0.35" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg><span style="font-size:0.68rem;opacity:0.5;font-weight:300">Sin imagen</span>';
    img.parentElement.appendChild(el);
}

/* ---------- Datos ---------- */
function cargarDatos() {
    fetch('datos.json', { cache: 'no-cache' }).then(function(r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
    }).then(function(data) {
        productos = (data.productos || []).map(dosFotos);
        sincronizarCarrito();
        contenido = data.contenido || {};
        listo = true;
        pintarContenido();
        applyFilters();
        renderReviews(data.resenas || []);
        if (paginaActual === 'redes') cargarInstagram();
    }).catch(function(error) {
        console.error('Error cargando datos:', error);
        productos = [];
        document.getElementById('productsGrid').innerHTML = '<p class="vacio">No se pudo cargar el catálogo. Recarga la página.</p>';
        showToast('No se pudo cargar el catálogo.', 'error');
    });
}
/* El carrito vive en el navegador: precios y existencias se toman siempre del catálogo. */
function sincronizarCarrito() {
    var antes = carrito.length;
    carrito = carrito.map(function(i) {
        var p = productos.find(function(x){ return x.id === i.id; });
        if (!p || p.agotado) return null;
        return { id: p.id, nombre: p.nombre, imagen: p.imagen, precio: precioDe(p), cantidad: Math.max(1, Math.floor(Number(i.cantidad)) || 1) };
    }).filter(Boolean);
    guardarCarrito();
    actualizarCarritoUI();
    mostrarCarrito();
    if (carrito.length < antes) showToast('Quitamos del carrito piezas que ya no están disponibles.');
}
/* Si solo hay una foto (la 1 o la 2), esa es la principal y no hay cambio de imagen. */
function dosFotos(p) {
    var una = p.imagen || p.imagen2 || '', dos = p.imagen && p.imagen2 && p.imagen2 !== p.imagen ? p.imagen2 : '';
    return Object.assign({}, p, { imagen: una, imagen2: dos });
}
function precioDe(p) {
    return String(p.rebaja || '').trim() || String(p.precio || '').trim() || 'Consultar';
}
function renderReviews(resenas) {
    var lista = document.getElementById('reviewsList');
    lista.innerHTML = '';
    if (!resenas.length) {
        document.getElementById('resenasResumen').textContent = 'Aún no hay reseñas. ¡Sé la primera en dejar la tuya!';
        return;
    }
    var nota = function(r) { return Math.max(1, Math.min(5, Math.round(Number(r.estrellas)) || 5)); };
    var media = resenas.reduce(function(s, r){ return s + nota(r); }, 0) / resenas.length;
    document.getElementById('resenasResumen').textContent = media.toFixed(1) + ' de 5 en ' + resenas.length + (resenas.length === 1 ? ' reseña' : ' reseñas');
    resenas.slice().sort(function(a, b){ return (b.fecha || 0) - (a.fecha || 0); }).forEach(function(r) {
        var n = nota(r), card = crear('article', 'resena');
        var e = crear('div', 'estrellas', '★'.repeat(n) + '☆'.repeat(5 - n));
        e.setAttribute('role', 'img'); e.setAttribute('aria-label', n + ' de 5 estrellas');
        card.appendChild(e);
        card.appendChild(crear('p', '', r.texto || ''));
        card.appendChild(crear('strong', '', r.nombre || 'Anónimo'));
        lista.appendChild(card);
    });
}

/* ---------- Contenido editable desde el panel ---------- */
var listo = false;
function crear(tag, clase, texto) {
    var n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
}
function archivo(v) { return /^(img|video|audio)\/[\w.-]+$/.test(v || '') ? v : ''; }
function pintarBloque(caja, titulo, texto, imagen, vTitulo, vTexto, vImagen) {
    document.getElementById(titulo).textContent = vTitulo || '';
    document.getElementById(titulo).hidden = !vTitulo;
    document.getElementById(texto).textContent = vTexto || '';
    var img = document.getElementById(imagen), src = archivo(vImagen);
    img.parentElement.hidden = !src;
    if (src) img.src = src;
    var c = document.getElementById(caja);
    var hayTexto = !!(vTitulo || vTexto);
    c.querySelector('.bloque-texto').hidden = !hayTexto;
    c.classList.toggle('bloque-solo', !src || !hayTexto);
    c.hidden = !src && !hayTexto;
}
function pintarContenido() {
    var c = contenido, portada = document.getElementById('portada');
    portada.innerHTML = '';
    [c.portada1, c.portada2, c.portada3].map(archivo).filter(Boolean).forEach(function(src) {
        var i = crear('img'); i.src = src; i.alt = ''; portada.appendChild(i);
    });
    portada.hidden = !portada.children.length;
    document.getElementById('lema').textContent = c.lema || 'TEMIRA';
    pintarBloque('bloque1', 'titulo1', 'texto1', 'imagen1', c.titulo1, c.texto1, c.imagen1);
    pintarBloque('bloque2', 'titulo2', 'texto2', 'imagen2', c.titulo2, c.texto2, c.imagen2);
    var caja = document.getElementById('videoCaja'), v = archivo(c.video);
    caja.innerHTML = ''; caja.hidden = !v;
    var tv = document.getElementById('videoTitulo');
    tv.textContent = c.videoTitulo || ''; tv.hidden = !v || !c.videoTitulo;
    if (v) {
        var el = crear('video');
        el.controls = true; el.muted = true; el.loop = true; el.playsInline = true; el.preload = 'metadata'; el.src = v;
        el.setAttribute('aria-label', 'Video de TEMIRA');
        el.onvolumechange = el.onplay = function(){ if (!el.muted && !el.paused) pararMusica(); };   // que no suenen los dos
        caja.appendChild(el);
        moverVideo();
    }
    prepararMusica();
}
function moverVideo() {
    var v = document.querySelector('#videoCaja video');
    if (!v) return;
    if (paginaActual !== 'inicio') v.pause();
    else if (!matchMedia('(prefers-reduced-motion: reduce)').matches) v.play().catch(function(){});
}

/* ---------- Instagram: recuadro oficial, se actualiza solo ---------- */
function cargarInstagram() {
    var caja = document.getElementById('instagram');
    if (!listo || caja.children.length) return;
    var post = String(contenido.instagramPost || '').match(/^https:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?(p|reel)\/([\w-]+)/);
    var marcos = [];
    if (post) marcos.push(['https://www.instagram.com/' + post[1] + '/' + post[2] + '/embed/', 'Publicación destacada de Instagram', 640]);
    marcos.push(['https://www.instagram.com/temira_plata/embed/', 'Últimas publicaciones de @temira_plata', 480]);
    marcos.forEach(function(m) {
        var f = crear('iframe'); f.src = m[0]; f.title = m[1]; f.height = m[2]; f.allowFullscreen = true;
        caja.appendChild(f);
    });
}
window.addEventListener('message', function(e) {
    if (e.origin !== 'https://www.instagram.com') return;
    var d; try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (x) { return; }
    var alto = d && d.type === 'MEASURE' && d.details && Number(d.details.height);
    if (!(alto > 100 && alto < 2000)) return;
    document.querySelectorAll('#instagram iframe').forEach(function(f){ if (f.contentWindow === e.source) f.height = Math.ceil(alto) + 4; });
});

/* ---------- Apartados: cada uno se muestra por separado ---------- */
var PAGINAS = { inicio: 'Joyería en Plata 925', catalogo: 'Catálogo', resenas: 'Reseñas', redes: 'Redes sociales' };
var ANTIGUAS = { productos: 'catalogo', categorias: 'catalogo', testimonios: 'resenas', contacto: 'inicio' };
var paginaActual = 'inicio';
function mostrarPagina(primera) {
    var partes = location.hash.slice(1).split('/');
    var pagina = ANTIGUAS[partes[0]] || partes[0];
    if (!Object.prototype.hasOwnProperty.call(PAGINAS, pagina)) pagina = 'inicio';
    paginaActual = pagina;
    Object.keys(PAGINAS).forEach(function(p){ document.getElementById('p-' + p).hidden = p !== pagina; });
    document.querySelectorAll('.menu a').forEach(function(a) {
        if (a.getAttribute('href') === '#' + pagina) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
    });
    document.title = pagina === 'inicio' ? 'TEMIRA | Joyería en Plata 925' : PAGINAS[pagina] + ' | TEMIRA';
    if (document.getElementById('cartPanel').classList.contains('active')) toggleCart();
    if (currentModalId) closeProductModal();
    if (pagina === 'catalogo') {
        currentFilter = Object.prototype.hasOwnProperty.call(filterNames, partes[1] || '') ? partes[1] : '';
        document.getElementById('searchInput').value = '';
        limite = POR_PAGINA;
        applyFilters();
    }
    if (pagina === 'redes') cargarInstagram();
    moverVideo();
    if (primera !== true) window.scrollTo(0, 0);
}

/* ---------- Catálogo ---------- */
var CATEGORIAS = ['aretes', 'dijes', 'cadenas', 'anillos', 'pulceras', 'juegos'];
var ESPECIALES = ['nuevo', 'rebajas', 'ofertas', 'popular'];
function tiene(v) { return !!(v && String(v).trim()); }
function cumple(p, f) {
    if (f === 'ofertas') return tiene(p.oferta);
    if (f === 'rebajas') return tiene(p.rebaja);
    if (f === 'nuevo') return esNuevo(p);
    if (f === 'popular') return !!p.popular;
    if (f === 'favoritos') return wishlist.indexOf(p.id) !== -1;
    if (CATEGORIAS.indexOf(f) !== -1) return p.categoria === f;
    return true;
}
function verMas() {
    var antes = limite;
    limite += POR_PAGINA; applyFilters();
    var c = document.querySelectorAll('#productsGrid .card-nombre')[antes];
    if (c) c.focus({ preventScroll: true });
}
function debouncedApplyFilters() {
    clearTimeout(window.__temiraTimer);
    window.__temiraTimer = setTimeout(function(){ limite = POR_PAGINA; applyFilters(); }, 180);
}
function applyFilters() {
    if (!listo) return;
    var busca = normalizarTexto(document.getElementById('searchInput').value.trim());
    var portadaCat = !currentFilter && !busca;
    var col = document.getElementById('colecciones'), chips = document.getElementById('chips'), grid = document.getElementById('productsGrid');
    col.hidden = !portadaCat; chips.hidden = portadaCat; grid.hidden = portadaCat;
    document.getElementById('sortSelect').hidden = portadaCat;
    col.innerHTML = ''; chips.innerHTML = ''; grid.innerHTML = '';
    var conPiezas = CATEGORIAS.concat(ESPECIALES).filter(function(f){ return productos.some(function(p){ return cumple(p, f); }); });
    var sub = document.getElementById('catalogoSub');
    document.getElementById('verMas').hidden = true;

    if (portadaCat) {
        document.getElementById('catalogoTitulo').textContent = 'Catálogo';
        sub.textContent = 'Elige una colección';
        var usadas = [];
        conPiezas.concat('todo').forEach(function(f) {
            var items = productos.filter(function(p){ return cumple(p, f); });
            var foto = items.slice().sort(function(a, b){ return (a.agotado ? 1 : 0) - (b.agotado ? 1 : 0) || (usadas.indexOf(a.id) !== -1 ? 1 : 0) - (usadas.indexOf(b.id) !== -1 ? 1 : 0) || Number(b.id) - Number(a.id); })[0];
            if (!foto) return;
            usadas.push(foto.id);
            var a = crear('a', 'coleccion'); a.href = '#catalogo/' + f;
            var img = crear('img'); img.src = archivo(contenido['cat_' + f]) || foto.imagen; img.alt = ''; img.loading = 'lazy';
            var t = crear('span', 'coleccion-texto');
            t.appendChild(crear('strong', '', filterNames[f]));
            t.appendChild(crear('span', '', items.length + (items.length === 1 ? ' pieza' : ' piezas')));
            a.appendChild(img); a.appendChild(t); col.appendChild(a);
        });
        return;
    }

    var atras = crear('a', 'chip chip-atras', '← Colecciones'); atras.href = '#catalogo'; chips.appendChild(atras);
    conPiezas.concat('todo').forEach(function(f) {
        var a = crear('a', 'chip', f === 'todo' ? 'Todo' : filterNames[f]); a.href = '#catalogo/' + f;
        if (f === currentFilter) a.setAttribute('aria-current', 'true');
        chips.appendChild(a);
    });

    var lista = productos.filter(function(p) {
        return cumple(p, currentFilter) && (!busca || normalizarTexto(p.nombre + ' ' + (p.descripcion || '')).indexOf(busca) !== -1);
    }).sort(function(a, b) {
        if (!!a.agotado !== !!b.agotado) return a.agotado ? 1 : -1;
        if (currentSort === 'price-asc') return parsePrice(precioDe(a)) - parsePrice(precioDe(b));
        if (currentSort === 'price-desc') return parsePrice(precioDe(b)) - parsePrice(precioDe(a));
        return (b.fechaCreacion || 0) - (a.fechaCreacion || 0) || (Number(b.id) || 0) - (Number(a.id) || 0);
    });
    document.getElementById('catalogoTitulo').textContent = filterNames[currentFilter] || 'Resultados';
    sub.textContent = lista.length + (lista.length === 1 ? ' pieza' : ' piezas');
    if (!lista.length) {
        grid.appendChild(crear('p', 'vacio', currentFilter === 'favoritos' && !busca ? 'Aún no tienes favoritos. Toca el corazón de una pieza para guardarla.' : 'No encontramos esa pieza. Prueba con otro nombre o colección.'));
        return;
    }
    lista.slice(0, limite).forEach(function(p){ grid.appendChild(tarjeta(p)); });
    document.getElementById('verMas').hidden = lista.length <= limite;
}
function tarjeta(p) {
    var card = crear('article', 'card' + (p.agotado ? ' is-agotado' : ''));
    card.setAttribute('data-id', p.id);
    var foto = crear('div', 'card-img');
    var img = crear('img'); img.src = p.imagen; img.alt = p.nombre || ''; img.loading = 'lazy';
    img.onerror = function(){ handleImgError(this); };
    foto.appendChild(img);
    if (p.imagen2) {
        var img2 = crear('img', 'segunda'); img2.src = p.imagen2; img2.alt = ''; img2.loading = 'lazy';
        img2.onerror = function(){ this.remove(); };
        foto.appendChild(img2);
    }
    foto.onclick = function(){ openProductModal(p.id); };
    var marca = p.agotado ? 'Agotado' : tiene(p.oferta) ? p.oferta : tiene(p.rebaja) ? 'Rebaja' : esNuevo(p) ? 'Nuevo' : p.popular ? 'Popular' : '';
    if (marca) foto.appendChild(crear('span', 'marca', marca));
    card.appendChild(foto);
    var esFav = wishlist.indexOf(p.id) !== -1;
    var fav = crear('button', 'favorite-card-btn' + (esFav ? ' is-favorite' : ''));
    fav.type = 'button'; fav.innerHTML = esFav ? heartFilledSVG : heartSVG;
    fav.setAttribute('aria-label', 'Guardar ' + p.nombre + ' en favoritos');
    fav.onclick = function(){ toggleFavorite(p.id, fav); };
    card.appendChild(fav);
    var h = crear('h2'), n = crear('button', 'card-nombre', p.nombre);
    n.type = 'button'; n.onclick = function(){ openProductModal(p.id); };
    h.appendChild(n); card.appendChild(h);
    if (tiene(p.descripcion)) card.appendChild(crear('p', 'card-desc', p.descripcion));
    var precio = crear('p', 'precio');
    if (tiene(p.rebaja) && tiene(p.precio)) precio.appendChild(crear('s', '', p.precio));
    precio.appendChild(crear('span', '', precioDe(p)));
    card.appendChild(precio);
    if (!p.agotado) {
        var b = crear('button', 'card-cart-btn', 'Añadir al carrito');
        b.type = 'button'; b.setAttribute('data-product-id', p.id);
        b.onclick = function(){ agregarAlCarrito(p.id); };
        card.appendChild(b);
    }
    return card;
}

/* En el celular la segunda foto aparece mientras el dedo pasa sobre la pieza */
var fotoTocada = null, relojFoto;
function tocarFoto(e) {
    var t = e.touches[0], n = t && document.elementFromPoint(t.clientX, t.clientY), f = n && n.closest ? n.closest('.card-img') : null;
    clearTimeout(relojFoto);
    if (f === fotoTocada) return;
    if (fotoTocada) fotoTocada.classList.remove('ver-segunda');
    if (f) f.classList.add('ver-segunda');
    fotoTocada = f;
}
function soltarFoto() {
    clearTimeout(relojFoto);
    relojFoto = setTimeout(function(){ if (fotoTocada) fotoTocada.classList.remove('ver-segunda'); fotoTocada = null; }, 1200);
}
document.addEventListener('touchstart', tocarFoto, { passive: true });
document.addEventListener('touchmove', tocarFoto, { passive: true });
document.addEventListener('touchend', soltarFoto, { passive: true });
document.addEventListener('touchcancel', soltarFoto, { passive: true });

/* ---------- Favoritos ---------- */
function saveWishlist() {
    try { localStorage.setItem('temira_wishlist', JSON.stringify(wishlist)); } catch (e) {}
    updateWishlistUI();
}
function updateWishlistUI() {
    var c = document.getElementById('wishlistCounter');
    if (!c) return;
    if (wishlist.length > 0) {
        c.textContent = wishlist.length > 99 ? '99+' : wishlist.length;
        c.classList.add('visible');
    } else {
        c.classList.remove('visible');
    }
}
function toggleFavorite(id, btn) {
    var idx = wishlist.indexOf(id);
    if (idx === -1) wishlist.push(id);
    else wishlist.splice(idx, 1);
    saveWishlist();
    if (btn) {
        var isFav = wishlist.indexOf(id) !== -1;
        btn.classList.toggle('is-favorite', isFav);
        btn.innerHTML = isFav ? heartFilledSVG : heartSVG;
    }
    if (currentFilter === 'favoritos') applyFilters();
    showToast(wishlist.indexOf(id) !== -1 ? 'Añadido a favoritos' : 'Quitado de favoritos');
}

/* ---------- Carrito ---------- */
function toggleCart() {
    var panel = document.getElementById('cartPanel');
    var overlay = document.getElementById('cartOverlay');
    var open = !panel.classList.contains('active');
    panel.classList.toggle('active', open);
    overlay.classList.toggle('active', open);
    if (open) { mostrarCarrito(); document.body.style.overflow = 'hidden'; }
    else document.body.style.overflow = '';
}
function guardarCarrito() {
    try { localStorage.setItem('temira_carrito', JSON.stringify(carrito)); } catch (e) {}
}
function actualizarCarritoUI() {
    var c = document.getElementById('cartCounter');
    var total = carrito.reduce(function(s, i){ return s + (i.cantidad || 0); }, 0);
    if (total > 0) { c.textContent = total > 99 ? '99+' : total; c.classList.add('visible'); }
    else c.classList.remove('visible');
}
function agregarAlCarrito(id) {
    var p = productos.find(function(x){ return x.id === id; });
    if (!p || p.agotado) return;
    var ex = carrito.find(function(i){ return i.id === id; });
    if (ex) ex.cantidad += 1;
    else carrito.push({ id: id, nombre: p.nombre, imagen: p.imagen, precio: precioDe(p), cantidad: 1 });
    guardarCarrito();
    actualizarCarritoUI();
    showToast(p.nombre + ' añadido al carrito', 'success');
    var btn = document.querySelector('.card-cart-btn[data-product-id="' + id + '"]');
    if (btn) { btn.classList.add('just-added'); setTimeout(function(){ btn.classList.remove('just-added'); }, 800); }
}
function cambiarCantidad(id, delta) {
    var it = carrito.find(function(i){ return i.id === id; });
    if (!it) return;
    it.cantidad += delta;
    if (it.cantidad <= 0) carrito = carrito.filter(function(i){ return i.id !== id; });
    guardarCarrito();
    actualizarCarritoUI();
    mostrarCarrito();
}
function mostrarCarrito() {
    var c = document.getElementById('cartItems');
    var f = document.getElementById('cartFooter');
    c.innerHTML = '';
    if (carrito.length === 0) {
        c.innerHTML = '<div class="cart-empty"><svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="opacity:0.3"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg><p>Tu carrito está vacío</p></div>';
        f.style.display = 'none';
        return;
    }
    f.style.display = 'block';
    var total = 0;
    carrito.forEach(function(item) {
        var ip = parsePrice(item.precio);
        total += ip * item.cantidad;
        var d = document.createElement('div');
        d.className = 'cart-item';
        var im = document.createElement('img');
        im.src = item.imagen || '';
        im.alt = item.nombre || '';
        im.onerror = function() {
            this.src = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><rect fill="#fde4ec" width="60" height="60"/><text x="50%" y="50%" text-anchor="middle" dy=".3em" fill="#a07d94" font-size="10" font-family="sans-serif">TEMIRA</text></svg>');
        };
        var info = document.createElement('div'); info.className = 'cart-item-info';
        var h = document.createElement('h4'); h.textContent = item.nombre || ''; info.appendChild(h);
        var pr = document.createElement('div'); pr.className = 'cart-item-price'; pr.textContent = item.precio || ''; info.appendChild(pr);
        var q = document.createElement('div'); q.className = 'cart-qty';
        var m = document.createElement('button'); m.type='button'; m.textContent='−'; m.onclick=function(){ cambiarCantidad(item.id,-1); };
        var sp = document.createElement('span'); sp.textContent = item.cantidad;
        var pl = document.createElement('button'); pl.type='button'; pl.textContent='+'; pl.onclick=function(){ cambiarCantidad(item.id,1); };
        q.appendChild(m); q.appendChild(sp); q.appendChild(pl); info.appendChild(q);
        var rm = document.createElement('button');
        rm.className = 'cart-item-remove'; rm.innerHTML = '&times;';
        rm.onclick = function() {
            carrito = carrito.filter(function(x){ return x.id !== item.id; });
            guardarCarrito(); actualizarCarritoUI(); mostrarCarrito();
        };
        d.appendChild(im); d.appendChild(info); d.appendChild(rm);
        c.appendChild(d);
    });
    document.getElementById('cartTotalPrice').textContent = formatQ(total);
}
function vaciarCarrito() {
    if (carrito.length === 0) return;
    if (confirm('¿Vaciar el carrito?')) {
        carrito = [];
        guardarCarrito(); actualizarCarritoUI(); mostrarCarrito();
        showToast('Carrito vaciado');
    }
}
function enviarPedidoWhatsApp() {
    if (carrito.length === 0) { showToast('Tu carrito está vacío', 'error'); return; }
    var total = 0;
    var msg = '¡Hola TEMIRA! 💎 Quiero hacer el siguiente pedido:\n\n';
    carrito.forEach(function(item) {
        var pr = parsePrice(item.precio);
        var sub = pr * item.cantidad;
        total += sub;
        msg += '• ' + item.nombre + ' x' + item.cantidad + ' — ' + (pr ? formatQ(sub) : 'precio a consultar') + '\n';
    });
    msg += '\n*Total: ' + formatQ(total) + '*';
    window.open('https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(msg), '_blank');
}

/* ---------- Modal producto ---------- */
var volverA = null;
function openProductModal(id) {
    var p = productos.find(function(x){ return x.id === id; });
    if (!p) return;
    currentModalId = id;
    document.getElementById('modalImage').src = p.imagen || '';
    var minis = document.getElementById('modalFotos');
    minis.innerHTML = ''; minis.hidden = !p.imagen2;
    if (p.imagen2) [p.imagen, p.imagen2].forEach(function(src, n) {
        var b = crear('button'), i = crear('img'); b.type = 'button'; i.src = src; i.alt = '';
        b.setAttribute('aria-label', 'Ver foto ' + (n + 1)); b.setAttribute('aria-pressed', String(!n));
        b.appendChild(i); minis.appendChild(b);
        b.onmouseenter = b.onclick = function() {
            document.getElementById('modalImage').src = src;
            minis.querySelectorAll('button').forEach(function(x){ x.setAttribute('aria-pressed', String(x === b)); });
        };
    });
    document.getElementById('modalImage').alt = p.nombre || '';
    document.getElementById('modalCategory').textContent = (filterNames[p.categoria] || p.categoria || 'PIEZA').toUpperCase();
    document.getElementById('modalName').textContent = p.nombre || '';
    document.getElementById('modalDescription').textContent = p.descripcion || '';
    var priceEl = document.getElementById('modalPrice');
    priceEl.innerHTML = '';
    if (p.rebaja && String(p.rebaja).trim()) {
        var pa = document.createElement('span'); pa.className = 'price-antes'; pa.textContent = p.precio || ''; priceEl.appendChild(pa);
        priceEl.appendChild(document.createTextNode(p.rebaja));
    } else if (p.precio && String(p.precio).trim()) {
        priceEl.textContent = p.precio;
    } else {
        priceEl.textContent = 'Consultar';
    }
    var wa = document.getElementById('modalWhatsApp');
    wa.href = 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent('¡Hola! Me interesa ' + (p.mensaje || p.nombre));
    var addBtn = document.getElementById('modalAddBtn');
    if (p.agotado) { addBtn.disabled = true; addBtn.textContent = 'Agotado'; }
    else { addBtn.disabled = false; addBtn.textContent = 'Añadir al carrito'; }
    var favBtn = document.getElementById('modalFavorite');
    var isFav = wishlist.indexOf(id) !== -1;
    favBtn.classList.toggle('is-favorite', isFav);
    favBtn.textContent = isFav ? '♥ Guardado en favoritos' : '♡ Guardar en favoritos';
    volverA = document.activeElement;
    document.getElementById('productModal').classList.add('active');
    document.querySelector('#productModal .cerrar').focus();
    document.body.style.overflow = 'hidden';
}
function closeProductModal(e) {
    if (e && e.target && e.target !== e.currentTarget) return;
    document.getElementById('productModal').classList.remove('active');
    document.body.style.overflow = '';
    currentModalId = null;
    if (volverA && volverA.isConnected) volverA.focus({ preventScroll: true });
}
function addModalProductToCart() {
    if (!currentModalId) return;
    agregarAlCarrito(currentModalId);
    closeProductModal();
    toggleCart();
}
function toggleModalFavorite() {
    if (!currentModalId) return;
    var btn = document.getElementById('modalFavorite');
    var fakeBtn = null;
    toggleFavorite(currentModalId, fakeBtn);
    var isFav = wishlist.indexOf(currentModalId) !== -1;
    btn.classList.toggle('is-favorite', isFav);
    btn.textContent = isFav ? '♥ Guardado en favoritos' : '♡ Guardar en favoritos';
    document.querySelectorAll('.card').forEach(function(card) {
        if (card.getAttribute('data-id') === currentModalId) {
            var f = card.querySelector('.favorite-card-btn');
            if (f) {
                f.classList.toggle('is-favorite', isFav);
                f.innerHTML = isFav ? heartFilledSVG : heartSVG;
            }
        }
    });
}

/* ---------- Mini chat ---------- */
function toggleChat() {
    var chat = document.getElementById('chat'), b = document.getElementById('chatBoton');
    if (chat.hidden && !document.getElementById('consulta').hidden) toggleConsulta();
    chat.hidden = !chat.hidden;
    b.setAttribute('aria-expanded', String(!chat.hidden));
    b.setAttribute('aria-label', chat.hidden ? 'Abrir chat de WhatsApp' : 'Cerrar chat');
    if (chat.hidden) b.focus(); else document.getElementById('chatTexto').focus();
}
function enviarChat(e) {
    e.preventDefault();
    var t = document.getElementById('chatTexto').value.trim();
    if (!t) return;
    window.open('https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(t), '_blank', 'noopener');
    e.target.reset();
    toggleChat();
}

/* ---------- Reseñas ---------- */
function submitReview(e) {
    e.preventDefault();
    var nombre = document.getElementById('reviewName').value.trim();
    var estrellas = document.getElementById('reviewStars').value;
    var texto = document.getElementById('reviewText').value.trim();
    if (!nombre || !texto) { showToast('Por favor completa todos los campos', 'error'); return; }
    var msg = 'RESEÑA TEMIRA\nNombre: ' + nombre + '\nEstrellas: ' + estrellas + '\nReseña: ' + texto;
    window.open('https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(msg), '_blank', 'noopener');
    e.target.reset();
    showToast('Envía el mensaje en WhatsApp para que publiquemos tu reseña');
}
/* ---------- Cerrar con Escape ---------- */
document.addEventListener('keydown', function(e) {
    if (e.key !== 'Escape') return;
    if (currentModalId) closeProductModal();
    else if (document.getElementById('cartPanel').classList.contains('active')) toggleCart();
    else if (!document.getElementById('chat').hidden) toggleChat();
    else if (!document.getElementById('consulta').hidden) toggleConsulta();
});

/* =========================================================
   COPOS DE NIEVE — del 1 de diciembre al 1 de enero
   Sin banner, sin cambios de layout. Se retiran solos al
   terminar la temporada (hora de Guatemala).
   ========================================================= */
function initChristmasSnow() {
    if (!esNavidad()) return;
    if (document.getElementById('snowflakesContainer')) return;

    var container = document.createElement('div');
    container.className = 'snowflakes-container';
    container.id = 'snowflakesContainer';
    document.body.appendChild(container);

    var flakes = ['❄', '❅', '❆', '✻', '✼', '❉'];
    var count = window.innerWidth < 768 ? 32 : 60;

    for (var i = 0; i < count; i++) {
        var f = document.createElement('div');
        f.className = 'snowflake';
        f.textContent = flakes[Math.floor(Math.random() * flakes.length)];
        f.style.left = (Math.random() * 100) + '%';
        f.style.fontSize = (Math.random() * 14 + 12) + 'px';
        f.style.animationDuration = (Math.random() * 8 + 7) + 's';
        f.style.animationDelay = (Math.random() * -12) + 's';
        f.style.opacity = (Math.random() * 0.25 + 0.75).toFixed(2);
        f.style.setProperty('--drift', ((Math.random() * 80) - 40) + 'px');
        container.appendChild(f);
    }
}

/* ---------- Eventos (sin JavaScript dentro del HTML) ---------- */
var acciones = {
    toggleCart: toggleCart, toggleChat: toggleChat, toggleConsulta: function(){ toggleConsulta(); }, alternarMusica: alternarMusica, verMas: verMas, enviarPedidoWhatsApp: enviarPedidoWhatsApp, vaciarCarrito: vaciarCarrito,
    addModalProductToCart: addModalProductToCart, toggleModalFavorite: toggleModalFavorite,
    detener: function(x, e) { e.stopPropagation(); },
    closeProductModal: function(x, e) { closeProductModal(x ? e : undefined); }
};
function conectarEventos() {
    document.querySelectorAll('[data-click]').forEach(function(el) {
        el.addEventListener('click', function(e) {
            el.dataset.click.split(';').forEach(function(a) {
                var p = a.split(':');
                acciones[p[0]](p[1], e);
            });
        });
    });
    document.getElementById('sortSelect').addEventListener('change', function(){ currentSort = this.value; applyFilters(); });
    document.getElementById('searchInput').addEventListener('input', debouncedApplyFilters);
    document.getElementById('reviewForm').addEventListener('submit', submitReview);
    document.getElementById('chatForm').addEventListener('submit', enviarChat);
    document.getElementById('consultaForm').addEventListener('submit', enviarConsulta);
    document.getElementById('saltar').addEventListener('click', function(e){ e.preventDefault(); document.getElementById('contenido').focus(); });
    window.addEventListener('hashchange', mostrarPagina);
}

/* ---------- Init ---------- */
document.addEventListener('DOMContentLoaded', function() {
    var y = document.getElementById('currentYear');
    if (y) y.textContent = new Date().getFullYear();

    initChristmasSnow();

    conectarEventos();
    mostrarPagina(true);
    cargarDatos();

    actualizarCarritoUI();
    updateWishlistUI();
    mostrarCarrito();
});
