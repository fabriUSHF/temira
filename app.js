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
var currentFilter = 'all';
var currentSort = 'recent';
var filterTimeout;
var filtersOpen = false;
var featuredProductId = null;
var currentModalId = null;

var filterNames = {
    'ofertas': 'Ofertas', 'rebajas': 'Rebajas', 'nuevo': 'Nuevos',
    'popular': 'Populares', 'favoritos': 'Favoritos',
    'aretes': 'Aretes', 'dijes': 'Dijes', 'cadenas': 'Cadenas',
    'anillos': 'Anillos', 'pulceras': 'Pulseras', 'juegos': 'Juegos'
};

var cartSVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>';
var heartSVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8Z"/></svg>';
var heartFilledSVG = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8Z"/></svg>';

/* ---------- Preloader ---------- */
window.addEventListener('load', function() {
    setTimeout(function() {
        var p = document.getElementById('preloader');
        if (p) p.classList.add('hidden');
    }, 800);
});

/* ---------- Reveal / scroll ---------- */
var revealElements = document.querySelectorAll('.reveal');
function revealOnScroll() {
    revealElements.forEach(function(el) {
        if (el.getBoundingClientRect().top < window.innerHeight - 100) el.classList.add('active');
    });
}
window.addEventListener('scroll', revealOnScroll, { passive: true });
revealOnScroll();
window.addEventListener('scroll', function() {
    document.getElementById('navbar').classList.toggle('scrolled', window.scrollY > 50);
    document.getElementById('backToTop').classList.toggle('visible', window.scrollY > 400);
}, { passive: true });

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
        productos = data.productos || [];
        sincronizarCarrito();
        renderCategories();
        renderHeroFeatured();
        applyFilters();
        renderReviews(data.resenas || []);
    }).catch(function(error) {
        console.error('Error cargando datos:', error);
        productos = [];
        renderFilteredProducts([]);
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
function precioDe(p) {
    return String(p.rebaja || '').trim() || String(p.precio || '').trim() || 'Consultar';
}
function renderReviews(resenas) {
    var carousel = document.getElementById('reviewsCarousel');
    if (!carousel) return;
    carousel.innerHTML = '';
    if (!resenas.length) {
        carousel.innerHTML = '<p style="text-align:center;color:var(--muted);padding:40px;width:100%;">Aún no hay reseñas. ¡Sé la primera en dejar la tuya!</p>';
        return;
    }
    resenas.slice().sort(function(a, b){ return (b.fecha || 0) - (a.fecha || 0); }).forEach(function(review) {
        var rating = Math.max(1, Math.min(5, Math.round(Number(review.estrellas)) || 5));
        var card = document.createElement('div');
        card.className = 'testimonial-card';
        card.innerHTML = '<div class="testimonial-stars">' + '★'.repeat(rating) + '☆'.repeat(5 - rating) + '</div>' +
            '<p class="testimonial-text">"' + escapeHtml(review.texto || '') + '"</p>' +
            '<p class="testimonial-author">' + escapeHtml(review.nombre || 'Anónimo') + '</p>';
        carousel.appendChild(card);
    });
}

/* ---------- Categorías ---------- */
function renderCategories() {
    var rail = document.getElementById('categoryRail');
    if (!rail) return;
    var cats = [
        { key: 'aretes', name: 'Aretes' },
        { key: 'dijes', name: 'Dijes' },
        { key: 'cadenas', name: 'Cadenas' },
        { key: 'anillos', name: 'Anillos' },
        { key: 'pulceras', name: 'Pulseras' },
        { key: 'juegos', name: 'Juegos' }
    ];
    rail.innerHTML = '';
    cats.forEach(function(cat) {
        var items = productos.filter(function(p){ return p.categoria === cat.key; });
        if (!items.length) return;
        var img = items[0].imagen || '';
        var tile = document.createElement('button');
        tile.className = 'category-tile';
        tile.type = 'button';
        tile.setAttribute('aria-label', 'Ver ' + cat.name);
        tile.onclick = function() {
            filterSelection(cat.key);
            document.getElementById('productos').scrollIntoView({ behavior: 'smooth' });
        };
        tile.innerHTML =
            '<div class="category-tile-image"><img src="' + escapeHtml(img) + '" alt="' + escapeHtml(cat.name) + '" loading="lazy"></div>' +
            '<span class="category-tile-name">' + escapeHtml(cat.name) + '</span>' +
            '<span class="category-tile-count">' + items.length + ' pieza' + (items.length !== 1 ? 's' : '') + '</span>';
        rail.appendChild(tile);
    });
}

/* ---------- Hero featured ---------- */
function renderHeroFeatured() {
    var disponible = productos.find(function(p){ return !p.agotado; });
    if (!disponible) return;
    featuredProductId = disponible.id;
    var img = document.getElementById('heroFeatureImage');
    if (img && disponible.imagen) {
        img.src = disponible.imagen;
        img.alt = disponible.nombre || '';
        img.onload = function(){ img.classList.add('loaded'); };
        img.onerror = function(){ img.classList.remove('loaded'); };
    }
    var name = document.getElementById('heroFeatureName');
    if (name) name.textContent = disponible.nombre || 'Descubre la colección';
    var price = document.getElementById('heroFeaturePrice');
    if (price) {
        var p = (disponible.rebaja && String(disponible.rebaja).trim()) ? disponible.rebaja : (disponible.precio || 'Diseños TEMIRA');
        price.textContent = p;
    }
}
function openFeaturedProduct() {
    if (featuredProductId) openProductModal(featuredProductId);
}

/* ---------- Filtros ---------- */
function toggleFiltrosPanel() {
    filtersOpen = !filtersOpen;
    var dd = document.getElementById('filtersDropdown');
    var btn = document.getElementById('btnFiltros');
    if (filtersOpen) { dd.classList.add('active'); btn.classList.add('open'); }
    else { dd.classList.remove('active'); btn.classList.remove('open'); }
}
function closeFiltrosPanel() {
    filtersOpen = false;
    document.getElementById('filtersDropdown').classList.remove('active');
    document.getElementById('btnFiltros').classList.remove('open');
}
document.addEventListener('click', function(e) {
    var dd = document.getElementById('filtersDropdown');
    var btn = document.getElementById('btnFiltros');
    if (filtersOpen && !dd.contains(e.target) && !btn.contains(e.target)) closeFiltrosPanel();
});

function filterSelection(filter) {
    currentFilter = filter;
    document.getElementById('btnTodo').classList.toggle('active', filter === 'all');
    document.querySelectorAll('[data-cat]').forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-cat') === filter); });
    document.querySelectorAll('.filter-dropdown-btn').forEach(function(b){ b.classList.toggle('active', b.getAttribute('data-filter') === filter); });
    document.querySelectorAll('[data-filter="favoritos"]').forEach(function(b){ b.classList.toggle('active', filter === 'favoritos'); });

    var fb = document.getElementById('btnFiltros');
    if (filter !== 'all') {
        fb.classList.add('has-filter');
        document.getElementById('activeFilterText').textContent = 'Filtrando por: ' + (filterNames[filter] || filter);
        document.getElementById('activeFilterLabel').classList.add('visible');
        var especiales = ['ofertas', 'rebajas', 'nuevo', 'popular'];
        if (especiales.indexOf(filter) !== -1 && !filtersOpen) toggleFiltrosPanel();
    } else {
        fb.classList.remove('has-filter');
        document.getElementById('activeFilterLabel').classList.remove('visible');
    }
    applyFilters();
}

function changeSort(val) { currentSort = val; applyFilters(); }
function debouncedApplyFilters() {
    clearTimeout(window.__temiraTimer);
    window.__temiraTimer = setTimeout(applyFilters, 180);
}
function applyFilters() {
    clearTimeout(filterTimeout);
    var grid = document.getElementById('productsGrid');
    if (!grid) return;
    grid.classList.add('grid-fading');
    filterTimeout = setTimeout(function() {
        doApplyFilters();
        grid.classList.remove('grid-fading');
    }, 300);
}

function doApplyFilters() {
    var grid = document.getElementById('productsGrid');
    grid.classList.remove('grid-view-ofertas');
    if (currentFilter === 'ofertas') grid.classList.add('grid-view-ofertas');

    var searchTerm = normalizarTexto(document.getElementById('searchInput').value.trim());

    var filtered = productos.filter(function(p) {
        if (currentFilter === 'ofertas') {
            if (!p.oferta || String(p.oferta).trim() === '') return false;
        } else if (currentFilter === 'rebajas') {
            if (!p.rebaja || String(p.rebaja).trim() === '') return false;
        } else if (currentFilter === 'nuevo') {
            if (!esNuevo(p)) return false;
        } else if (currentFilter === 'popular') {
            if (!p.popular) return false;
        } else if (currentFilter === 'favoritos') {
            if (wishlist.indexOf(p.id) === -1) return false;
        } else if (currentFilter !== 'all') {
            if (p.categoria !== currentFilter) return false;
        }
        if (searchTerm) {
            var nM = p.nombre && normalizarTexto(p.nombre).indexOf(searchTerm) !== -1;
            var dM = p.descripcion && normalizarTexto(p.descripcion).indexOf(searchTerm) !== -1;
            if (!nM && !dM) return false;
        }
        return true;
    });

    filtered.sort(function(a, b) {
        if (a.agotado && !b.agotado) return 1;
        if (!a.agotado && b.agotado) return -1;
        if (currentSort === 'price-asc') {
            return parsePrice(a.rebaja || a.precio) - parsePrice(b.rebaja || b.precio);
        }
        if (currentSort === 'price-desc') {
            return parsePrice(b.rebaja || b.precio) - parsePrice(a.rebaja || a.precio);
        }
        if (currentSort === 'popular') {
            if (!!b.popular !== !!a.popular) return b.popular ? 1 : -1;
        }
        return (b.fechaCreacion || 0) - (a.fechaCreacion || 0);
    });

    renderFilteredProducts(filtered);
}

function renderFilteredProducts(filtered) {
    var grid = document.getElementById('productsGrid');
    grid.innerHTML = '';
    if (filtered.length === 0) {
        var msg = (currentFilter === 'favoritos' && wishlist.length === 0)
            ? '<strong>Aún no tienes favoritos</strong><span style="color:var(--muted);font-size:.78rem;">Toca el corazón de una pieza para guardarla.</span>'
            : '<strong>No encontramos esa pieza</strong><span style="color:var(--muted);font-size:.78rem;">Prueba con otro nombre, categoría o filtro.</span>';
        grid.innerHTML = '<div class="empty-products">' + msg + '</div>';
        updateCounter(0);
        return;
    }

    filtered.forEach(function(product) {
        var card = document.createElement('div');
        card.className = 'card';
        card.setAttribute('data-id', product.id);
        if (product.agotado) card.classList.add('is-agotado');
        if (product.oferta && String(product.oferta).trim() !== '') card.classList.add('is-oferta');
        if (product.rebaja && String(product.rebaja).trim() !== '') card.classList.add('is-rebaja');
        if (esNuevo(product)) card.classList.add('is-nuevo');
        if (product.popular) card.classList.add('is-popular');

        var cardImg = document.createElement('div');
        cardImg.className = 'card-img';

        var b1 = document.createElement('span'); b1.className = 'badge-mini-rebaja'; b1.textContent = '%'; cardImg.appendChild(b1);
        var b2 = document.createElement('span'); b2.className = 'badge-mini-oferta'; b2.textContent = '🔥'; cardImg.appendChild(b2);
        var b3 = document.createElement('span'); b3.className = 'badge-mini-nuevo'; b3.textContent = 'NUEVO'; cardImg.appendChild(b3);
        var b4 = document.createElement('span'); b4.className = 'badge-mini-popular'; b4.textContent = '⭐ Popular'; cardImg.appendChild(b4);

        var img = document.createElement('img');
        img.src = product.imagen;
        img.alt = product.nombre || '';
        img.loading = 'lazy';
        img.onerror = function(){ handleImgError(this); };
        cardImg.appendChild(img);

        if (!product.agotado) {
            var overlay = document.createElement('div');
            overlay.className = 'card-overlay';
            var oLink = document.createElement('a');
            oLink.href = 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent('¡Hola! Me interesa ' + (product.mensaje || product.nombre));
            oLink.target = '_blank';
            oLink.rel = 'noopener noreferrer';
            oLink.className = 'overlay-btn';
            oLink.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>Consultar';
            oLink.onclick = function(e){ e.stopPropagation(); };
            overlay.appendChild(oLink);
            cardImg.appendChild(overlay);
        }

        var fav = document.createElement('button');
        fav.type = 'button';
        fav.className = 'favorite-card-btn' + (wishlist.indexOf(product.id) !== -1 ? ' is-favorite' : '');
        fav.innerHTML = wishlist.indexOf(product.id) !== -1 ? heartFilledSVG : heartSVG;
        fav.setAttribute('aria-label', 'Favorito');
        fav.onclick = function(e){ e.stopPropagation(); toggleFavorite(product.id, fav); };
        cardImg.appendChild(fav);

        var cartBtn = document.createElement('button');
        cartBtn.type = 'button';
        cartBtn.className = 'card-cart-btn';
        cartBtn.innerHTML = cartSVG;
        cartBtn.setAttribute('data-product-id', product.id);
        cartBtn.setAttribute('aria-label', 'Añadir al carrito');
        cartBtn.onclick = function(e){ e.stopPropagation(); agregarAlCarrito(product.id); };
        cardImg.appendChild(cartBtn);

        cardImg.onclick = function(e) {
            if (e.target.closest && e.target.closest('.card-cart-btn, .overlay-btn, .favorite-card-btn')) return;
            openProductModal(product.id);
        };

        card.appendChild(cardImg);

        var info = document.createElement('div');
        info.className = 'card-info';
        var h3 = document.createElement('h3'); h3.textContent = product.nombre || ''; info.appendChild(h3);
        if (product.descripcion && String(product.descripcion).trim()) {
            var desc = document.createElement('p');
            desc.className = 'desc';
            desc.textContent = product.descripcion;
            info.appendChild(desc);
        }
        if (product.rebaja && String(product.rebaja).trim()) {
            var pa = document.createElement('span'); pa.className = 'price-antes'; pa.textContent = product.precio || ''; info.appendChild(pa);
            var pr = document.createElement('span'); pr.className = 'price-rebaja'; pr.textContent = product.rebaja; info.appendChild(pr);
        } else if (product.precio && String(product.precio).trim()) {
            var pp = document.createElement('span'); pp.className = 'price'; pp.textContent = product.precio; info.appendChild(pp);
        } else {
            var pc = document.createElement('span'); pc.className = 'price'; pc.style.fontSize = '0.85rem'; pc.style.color = 'var(--muted)'; pc.textContent = 'Consultar'; info.appendChild(pc);
        }
        if (product.oferta && String(product.oferta).trim()) {
            var ot = document.createElement('span'); ot.className = 'offer-full-text'; ot.textContent = product.oferta; info.appendChild(ot);
        }
        var det = document.createElement('button');
        det.type = 'button';
        det.className = 'card-details-btn';
        det.textContent = product.agotado ? 'Ver detalles' : 'Ver detalles';
        det.onclick = function(e){ e.stopPropagation(); openProductModal(product.id); };
        info.appendChild(det);

        card.appendChild(info);
        grid.appendChild(card);
    });

    updateCounter(filtered.length);
}

function updateCounter(count) {
    var c = document.getElementById('productsCounter');
    if (count === 0 && productos.length > 0) {
        c.textContent = 'No se encontraron productos';
        c.style.display = 'block';
    } else if (count < productos.length) {
        c.textContent = 'Mostrando ' + count + ' producto' + (count !== 1 ? 's' : '') + ' de ' + productos.length;
        c.style.display = 'block';
    } else {
        c.style.display = 'none';
    }
}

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
    else if (!document.getElementById('mobileMenu').classList.contains('active')) {
        document.body.style.overflow = '';
    }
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
function openProductModal(id) {
    var p = productos.find(function(x){ return x.id === id; });
    if (!p) return;
    currentModalId = id;
    document.getElementById('modalImage').src = p.imagen || '';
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
    document.getElementById('productModal').classList.add('active');
    document.body.style.overflow = 'hidden';
}
function closeProductModal(e) {
    if (e && e.target && e.target !== e.currentTarget) return;
    document.getElementById('productModal').classList.remove('active');
    document.body.style.overflow = '';
    currentModalId = null;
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

/* ---------- Lightbox ---------- */
function openLightbox(src, alt) {
    document.getElementById('lightboxImg').src = src;
    document.getElementById('lightboxImg').alt = alt || '';
    document.getElementById('lightboxCaption').textContent = alt || '';
    document.getElementById('lightbox').classList.add('active');
    document.body.style.overflow = 'hidden';
}
function closeLightbox() {
    document.getElementById('lightbox').classList.remove('active');
    document.body.style.overflow = '';
}

/* ---------- Menú móvil / redes ---------- */
function toggleMobileMenu() {
    var menu = document.getElementById('mobileMenu');
    var overlay = document.getElementById('mobileOverlay');
    var hamburger = document.querySelector('.hamburger');
    var open = !menu.classList.contains('active');
    menu.classList.toggle('active', open);
    overlay.classList.toggle('active', open);
    if (hamburger) hamburger.setAttribute('aria-expanded', String(open));
    if (open) document.body.style.overflow = 'hidden';
    else if (!document.getElementById('cartPanel').classList.contains('active')) document.body.style.overflow = '';
}
function toggleSocials() {
    var floats = document.getElementById('socialFloats');
    var btn = document.getElementById('floatToggle');
    var open = !floats.classList.contains('active');
    floats.classList.toggle('active', open);
    btn.classList.toggle('active', open);
    btn.setAttribute('aria-expanded', String(open));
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
function scrollCarousel(dir) {
    var car = document.getElementById('reviewsCarousel');
    if (!car) return;
    var first = car.querySelector('.testimonial-card');
    var w = first ? first.offsetWidth : 300;
    car.scrollBy({ left: dir * (w + 24), behavior: 'smooth' });
}

/* ---------- Nav: cerrar con Escape ---------- */
document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
        closeLightbox();
        closeProductModal();
        if (document.getElementById('cartPanel').classList.contains('active')) toggleCart();
        if (document.getElementById('mobileMenu').classList.contains('active')) toggleMobileMenu();
    }
});

/* =========================================================
   COPOS DE NIEVE — solo del 1 al 31 de diciembre
   Sin banner, sin cambios de layout. Se retiran solos al
   terminar diciembre (recarga en enero = sin copos).
   ========================================================= */
function initChristmasSnow() {
    if (new Date().getMonth() !== 11) return; // 11 = diciembre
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
        f.style.fontSize = (Math.random() * 14 + 8) + 'px';
        f.style.animationDuration = (Math.random() * 8 + 7) + 's';
        f.style.animationDelay = (Math.random() * -12) + 's';
        f.style.opacity = (Math.random() * 0.5 + 0.4).toFixed(2);
        f.style.setProperty('--drift', ((Math.random() * 80) - 40) + 'px');
        container.appendChild(f);
    }
}

/* ---------- Eventos (sin JavaScript dentro del HTML) ---------- */
function irAProductos() { document.getElementById('productos').scrollIntoView({ behavior: 'smooth' }); }
function irArriba() { window.scrollTo({ top: 0, behavior: 'smooth' }); }
var acciones = {
    filterSelection: filterSelection, irAProductos: irAProductos, toggleCart: toggleCart, toggleMobileMenu: toggleMobileMenu, enviarPedidoWhatsApp: enviarPedidoWhatsApp, vaciarCarrito: vaciarCarrito, openFeaturedProduct: openFeaturedProduct, toggleFiltrosPanel: toggleFiltrosPanel, scrollCarousel: scrollCarousel, toggleSocials: toggleSocials, closeLightbox: closeLightbox, addModalProductToCart: addModalProductToCart, toggleModalFavorite: toggleModalFavorite, irArriba: irArriba,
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
    document.getElementById('sortSelect').addEventListener('change', function(){ changeSort(this.value); });
    document.getElementById('searchInput').addEventListener('input', debouncedApplyFilters);
    document.getElementById('reviewForm').addEventListener('submit', submitReview);
}

/* ---------- Init ---------- */
document.addEventListener('DOMContentLoaded', function() {
    var y = document.getElementById('currentYear');
    if (y) y.textContent = new Date().getFullYear();

    initChristmasSnow();

    conectarEventos();
    cargarDatos();

    actualizarCarritoUI();
    updateWishlistUI();
    mostrarCarrito();
});
