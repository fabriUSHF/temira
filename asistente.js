/* TEMIRA — Asistente de consultas.
   Responde con los datos reales del catálogo. Si IA_URL tiene una dirección, las preguntas
   abiertas y las recomendaciones pasan primero por la IA; si falla, responde este archivo. */
var IA_URL = 'https://temira-ia.temira-joyeria.workers.dev';
var historial = [];

var TIPOS = {
    aretes: /\b(arete|arito|argolla|huggie|pendiente|zarcillo)/, dijes: /\b(dije|colgante|medalla)/,
    pulceras: /\b(pulser|pulcer|esclava|brazalete)/, cadenas: /\b(cadena|collar)/,
    anillos: /\b(anillo|sortija)/, juegos: /\b(juegos?|sets?|conjuntos?)\b/
};
var MOTIVOS = [/corazon/, /\bcruz|crucifijo/, /mariposa/, /trebol/, /infinito/, /llave/, /flor|margarita/, /\bgota/, /lazo|mono/, /zirconia|circon|brillante|piedra/];
var EVENTOS = [
    { si: /boda|casamiento|quince|gala|elegante|formal|cena|graduacion|fiesta/, busca: /eternity|zirconia|glow|five stones|gota|estella l\b/, dice: 'Para una ocasión elegante te sugiero piezas con brillo' },
    { si: /bautizo|comunion|confirmacion|religios|iglesia/, busca: /cruz/, dice: 'Para una ocasión religiosa te sugiero' },
    { si: /novi[ao]|pareja|espos|aniversario|valentin|enamorad|amor|carino/, busca: /corazon|infinito|amor/, dice: 'Para un detalle con amor te sugiero' },
    { si: /mama|madre|abuela|suegra|\btia\b/, busca: /corazon|llave|flora|lazo/, dice: 'Para alguien tan especial te sugiero' },
    { si: /hombre|papa\b|padre|caballero|hermano|\bhijo/, busca: /cruz|carier/, dice: 'Para él te sugiero' },
    { si: /amiga|hermana|prima|\bhija/, busca: /duo|trebol|mariposa|margarita|corazon/, dice: 'Para ella te sugiero' },
    { si: /nina|bebe|pequen/, busca: /puffy s|estella s|huggies|mariposa/, dice: 'En tamaño pequeño y delicado te sugiero' },
    { si: /diario|trabajo|oficina|casual|sencill|discret|universidad|colegio/, busca: /estella|huggies|puffy|esclava/, dice: 'Para usar todos los días te sugiero', sencillo: true }
];
var INFO = [
    [/\benvio|envian|entrega|domicilio|mandan|departamento/, 'Hacemos envíos seguros a todo el país y puedes pagar contra entrega. Para saber el costo y el tiempo de entrega, escríbenos por WhatsApp.', true],
    [/\bpag(o|ar|as|an)\b|tarjeta|transferencia|efectivo|cuotas/, 'Puedes pagar contra entrega o por transferencia.'],
    [/empaque|envoltura|cajita|bolsa de regalo/, 'Cada pedido incluye empaque de regalo.'],
    [/garantia|autentic|original|plata 925|\breal(es)?\b|material|de que (es|son|esta)/, 'Nuestras piezas son de Plata 925, con garantía de autenticidad.'],
    [/horario|atienden|que hora|abren/, 'Atendemos de lunes a sábado.'],
    [/ubicacion|ubicad|direccion|donde estan|tienda fisica/, 'Estamos en Guatemala y enviamos a todo el país. Para más detalles, escríbenos por WhatsApp.', true],
    [/como (compro|comprar|pido|hago)|hacer un pedido|quiero comprar/, 'Toca "Añadir al carrito" en las piezas que te gusten, abre el carrito y pulsa "Enviar pedido por WhatsApp".'],
    [/personaliz|grabad[oa]|grabar|cambio|devoluc|reparaci|limpiar|limpieza/, 'Esa consulta la resuelve mejor una persona de nuestro equipo.', true],
    [/whatsapp|telefono|contacto|asesor|hablar con/, 'Con gusto te atendemos por WhatsApp.', true]
];
var GENERICAS = /^(arete|argolla|pendiente|dije|pulsera|pulcera|cadena|anillo|juego|gancho|calibre|amor)$/;

function palabras(t) {
    return normalizarTexto(t).split(/[^a-z0-9]+/).filter(Boolean).map(function(w){ return w.length > 3 ? w.replace(/s$/, '') : w; });
}
function valor(p) { return parsePrice(precioDe(p)); }
function textoDe(p) { return normalizarTexto(p.nombre + ' ' + (p.descripcion || '')); }

/* Presupuesto: "hasta 200", "entre 100 y 150", "tengo Q200". Ignora medidas, tallas y "925". */
function presupuesto(q) {
    var t = q.replace(/plata\s*925|\b925\b/g, ' ').replace(/\b(talla|calibre)\s*\d+|\d+\s*(mm|cm|x\s*\d+)\b/g, ' ').replace(/(\d),(\d{3})\b/g, '$1$2');
    var n = '\\s*(?:de\\s+)?q?\\s*(\\d+(?:\\.\\d+)?)';
    var m = t.match(new RegExp('entre(?:\\s+los)?' + n + '\\s*(?:y|a)' + n));
    if (m) return { min: Math.min(+m[1], +m[2]), max: Math.max(+m[1], +m[2]) };
    m = t.match(new RegExp('(?:mas de|desde|arriba|mayor(?:es)? a|minimo)' + n));
    if (m) return { min: +m[1], max: Infinity };
    m = t.match(/\bq\s*(\d+(?:\.\d+)?)/) || t.match(/(\d+(?:\.\d+)?)\s*(?:quetzales|q\b)/) || t.match(new RegExp('(?:menos|hasta|maximo|presupuesto|tengo|debajo|con|por|menor(?:es)? a)' + n));
    return m ? { min: 0, max: +m[1] } : null;
}

/* Piezas nombradas en la pregunta */
function nombradas(q) {
    var w = palabras(q), mejor = 0, lista = [];
    productos.forEach(function(p) {
        var propias = palabras(p.nombre).filter(function(x){ return x.length > 2 && !/^\d+$/.test(x) && !GENERICAS.test(x); });
        var n = propias.filter(function(x){ return w.indexOf(x) !== -1; }).length;
        if (!n) return;
        var nota = n + n / propias.length / 10;
        lista.push({ p: p, n: n, total: propias.length, nota: nota });
        mejor = Math.max(mejor, n);
    });
    lista = lista.filter(function(x){ return x.n === mejor; });
    var tipo = tipoDe(q);
    if (tipo && lista.some(function(x){ return x.p.categoria === tipo; })) lista = lista.filter(function(x){ return x.p.categoria === tipo; });
    var talla = w.filter(function(x){ return /^(s|m|l|xl)$/.test(x); })[0];
    if (talla) {
        var conTalla = lista.filter(function(x){ return palabras(x.p.nombre).indexOf(talla) !== -1; });
        if (conTalla.length) lista = conTalla;
    }
    lista.sort(function(a, b){ return b.nota - a.nota; });
    return { piezas: lista.map(function(x){ return x.p; }), exacta: !!lista.length && (mejor >= 2 || lista[0].total === 1) };
}
function tipoDe(q) { return Object.keys(TIPOS).filter(function(k){ return TIPOS[k].test(q); })[0] || ''; }

function responder(pregunta) {
    var q = normalizarTexto(pregunta), disp = productos.filter(function(p){ return !p.agotado; });
    var tipo = tipoDe(q), motivo = MOTIVOS.filter(function(m){ return m.test(q); })[0], rango = presupuesto(q);
    var evento = EVENTOS.filter(function(e){ return e.si.test(q); })[0];
    var recomienda = /recomiend|recomendac|suger|sugier|regal|aconsej|combina|que me pongo|cual (me|es mejor)|algo para|joya para|ocasion|evento|busco/.test(q) || !!evento;
    var base = disp.filter(function(p) {
        return (!tipo || p.categoria === tipo) && (!motivo || motivo.test(textoDe(p))) && (!rango || (valor(p) > 0 && valor(p) >= rango.min && valor(p) <= rango.max));
    });
    var nombreTipo = tipo ? filterNames[tipo].toLowerCase() : 'piezas';
    var porPrecio = function(l, baja) { return l.filter(valor).sort(function(a, b){ return baja ? valor(b) - valor(a) : valor(a) - valor(b); }); };

    if (/^(hola|buen[oa]s?|que tal|hey|saludos)\b[\w\s!¡.,]{0,22}$/.test(q) && !tipo) return { texto: '¡Hola! Dime qué buscas: un precio, la pieza más económica o una joya para una ocasión especial.' };
    if (/^(muchas )?gracias|^(ok|perfecto|listo|adios)\b/.test(q)) return { texto: '¡Con gusto! Si te gustó una pieza, tócala para ver sus detalles o añadirla al carrito.' };

    var noCaro = /\bno\b[\w\s]{0,14}\bcar[oa]/.test(q);
    var baratas = /barat|economic|menor precio|menos cuesta|cuesta menos|accesible/.test(q), caras = !noCaro && /\bcar[oa]s?\b|costos|mayor precio|cuesta mas|mas cuesta|mas valios/.test(q);
    if (((baratas && !evento) || caras) && !/envio/.test(q)) {
        if (!base.length) return sinPiezas(tipo, rango);
        var orden = porPrecio(base, caras && !baratas), a = orden[0], z = orden[orden.length - 1];
        if (!a) return sinPiezas(tipo, rango);
        if (baratas && caras) return { texto: 'La más económica es ' + a.nombre + ' (' + precioDe(a) + ') y la de mayor precio es ' + z.nombre + ' (' + precioDe(z) + ').', piezas: a === z ? [a] : [a, z] };
        return { texto: (baratas ? 'La opción más económica' : 'La de mayor precio') + (tipo ? ' en ' + nombreTipo : '') + ' es ' + a.nombre + ', a ' + precioDe(a) + '.' + (orden.length > 1 ? ' También te muestro las siguientes:' : ''), piezas: orden.slice(0, 3) };
    }
    if (/rebaj|ofert|descuent|promoc/.test(q)) {
        var reb = disp.filter(function(p){ return (tiene(p.rebaja) || tiene(p.oferta)) && (!tipo || p.categoria === tipo); });
        return reb.length ? { texto: 'Estas piezas tienen rebaja u oferta:', piezas: reb.slice(0, 4) } : { texto: 'Por ahora no hay rebajas' + (tipo ? ' en ' + nombreTipo : '') + '. Puedo mostrarte las piezas más económicas si quieres.' };
    }
    var nom = nombradas(q);
    if (nom.exacta && (!recomienda || /precio|cuanto|cuesta|vale/.test(q))) {
        if (nom.piezas.length === 1) {
            var p = nom.piezas[0];
            return { texto: p.nombre + ' cuesta ' + precioDe(p) + (tiene(p.rebaja) && tiene(p.precio) ? ' (antes ' + p.precio + ')' : '') + '.' + (tiene(p.descripcion) ? ' Detalle: ' + p.descripcion + '.' : '') + (p.agotado ? ' En este momento está agotada.' : ' Está disponible.'), piezas: [p] };
        }
        return { texto: 'Encontré estas piezas:', piezas: nom.piezas.slice(0, 4) };
    }
    if (!recomienda || /envio|envian|\bpag/.test(q)) {
        for (var i = 0; i < INFO.length; i++) if (INFO[i][0].test(q)) return { texto: INFO[i][1], whatsapp: INFO[i][2] };
    }
    if (recomienda) {
        if (!base.length) return sinPiezas(tipo, rango);
        var ideales = evento ? base.filter(function(p){ return evento.busca.test(textoDe(p)); }) : [];
        var lista = (ideales.length ? ideales : base).slice().sort(function(a, b){ return (b.popular ? 1 : 0) - (a.popular ? 1 : 0) || (noCaro || baratas || (evento && evento.sencillo) ? valor(a) - valor(b) : evento || rango ? valor(b) - valor(a) : (Number(b.id) || 0) - (Number(a.id) || 0)); }).slice(0, 3);
        return { abierta: true, texto: (evento && ideales.length ? evento.dice : 'Te sugiero') + (rango && rango.max < Infinity ? ', dentro de tu presupuesto' : '') + ':', piezas: lista };
    }
    if (tipo || motivo || rango) {
        if (!base.length && motivo && nom.piezas.length) return { texto: 'Esa pieza está agotada por ahora. Escríbenos y te decimos cuándo vuelve.', piezas: nom.piezas.slice(0, 2), whatsapp: true };
        if (!base.length) return sinPiezas(tipo, rango);
        var o = porPrecio(base), max = o[o.length - 1];
        return { texto: 'Tenemos ' + base.length + (base.length === 1 ? ' pieza disponible' : ' piezas disponibles') + (tipo ? ' en ' + nombreTipo : '') + (o.length > 1 ? ', de ' + precioDe(o[0]) + ' a ' + precioDe(max) : '') + (base.length > 4 ? '. Estas son algunas:' : ':'), piezas: (o.length ? o : base).slice(0, 4) };
    }
    if (nom.piezas.length) return { texto: 'Esto es lo más parecido que encontré:', piezas: nom.piezas.slice(0, 3) };
    return { abierta: true, texto: 'No estoy seguro de haber entendido. Prueba con "¿cuál es la más barata?", "aretes de menos de Q150" o "algo para una boda". Si prefieres, te atiende una persona:', whatsapp: true };
}
function sinPiezas(tipo, rango) {
    var cerca = productos.filter(function(p){ return !p.agotado && valor(p) && (!tipo || p.categoria === tipo); });
    if (!cerca.length && tipo) return { texto: 'Por ahora no tenemos ' + filterNames[tipo].toLowerCase() + ' disponibles. Escríbenos y te avisamos cuando haya.', whatsapp: true };
    var meta = rango ? (rango.max < Infinity ? rango.max : rango.min) : 0;
    cerca.sort(function(a, b){ return Math.abs(valor(a) - meta) - Math.abs(valor(b) - meta); });
    return { texto: 'No tengo una pieza exactamente así. Estas son las más cercanas:', piezas: cerca.slice(0, 3) };
}

/* IA opcional. Se descarta si menciona un precio que no existe en el catálogo ni en la pregunta. */
function preguntarIA(pregunta) {
    if (!IA_URL) return Promise.resolve(null);
    var control = new AbortController(), reloj = setTimeout(function(){ control.abort(); }, 12000);
    return fetch(IA_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: control.signal, body: JSON.stringify({ pregunta: pregunta, historial: historial.slice(-4) }) })
        .then(function(r){ if (!r.ok) throw new Error('IA ' + r.status); return r.json(); })
        .then(function(d) {
            var texto = String(d.texto || '').trim().slice(0, 900);
            var conocidos = productos.reduce(function(l, p){ return l.concat(parsePrice(p.precio), parsePrice(p.rebaja)); }, []).concat((pregunta.match(/\d+(\.\d+)?/g) || []).map(Number));
            var precios = (texto.match(/Q\s?\d[\d,]*(\.\d+)?/g) || []).map(parsePrice);
            if (!texto || !precios.every(function(n){ return conocidos.indexOf(n) !== -1; })) return null;
            var ids = (Array.isArray(d.ids) ? d.ids : []).map(String);
            return { texto: texto, piezas: productos.filter(function(p){ return ids.indexOf(p.id) !== -1 && !p.agotado; }).slice(0, 3) };
        })
        .catch(function(){ return null; })
        .finally(function(){ clearTimeout(reloj); });
}

/* ---------- Ventana ---------- */
function toggleConsulta() {
    var c = document.getElementById('consulta'), b = document.getElementById('consultaBoton');
    if (c.hidden && !document.getElementById('chat').hidden) toggleChat();
    c.hidden = !c.hidden;
    b.setAttribute('aria-expanded', String(!c.hidden));
    if (c.hidden) { b.focus(); return; }
    if (!document.getElementById('consultaMensajes').children.length) {
        burbuja('¡Hola! Soy el asistente virtual de TEMIRA. Pregúntame por precios, comparaciones o una joya para tu ocasión.');
        ['¿Cuál es la más barata?', '¿Qué me recomiendas para una boda?', 'Aretes de menos de Q150', 'Un regalo para mi mamá', '¿Hacen envíos?'].forEach(function(t) {
            var i = crear('button', '', t); i.type = 'button';
            i.onclick = function(){ consultar(t); };
            document.getElementById('consultaIdeas').appendChild(i);
        });
    }
    document.getElementById('consultaTexto').focus();
}
function burbuja(texto, mia) {
    var caja = document.getElementById('consultaMensajes'), b = crear('div', 'burbuja' + (mia ? ' burbuja-yo' : ''), texto);
    caja.appendChild(b);
    caja.scrollTop = caja.scrollHeight;
    return b;
}
var ocupado = false;
function consultar(texto) {
    if (ocupado) return;
    burbuja(texto, true);
    if (!listo || !productos.length) { burbuja('El catálogo todavía está cargando. Inténtalo en un momento.'); return; }
    ocupado = true;
    var r = responder(texto), espera = r.abierta && IA_URL ? burbuja('Pensando…') : null;
    (r.abierta ? preguntarIA(texto) : Promise.resolve(null)).then(function(ia) {
        if (espera) espera.remove();
        mostrarRespuesta(ia || r, texto);
    }).finally(function(){ ocupado = false; });
}
function mostrarRespuesta(r, pregunta) {
    var caja = document.getElementById('consultaMensajes'), b = burbuja(r.texto);
    if (r.whatsapp) {
        b.appendChild(document.createElement('br'));
        var a = crear('a', '', 'Escribir por WhatsApp'); a.target = '_blank'; a.rel = 'noopener noreferrer';
        a.href = 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent(pregunta);
        b.appendChild(a);
    }
    (r.piezas || []).forEach(function(p) {
        var m = crear('button', 'mini'); m.type = 'button';
        var img = crear('img'); img.src = p.imagen; img.alt = '';
        var t = crear('span'); t.appendChild(crear('strong', '', p.nombre)); t.appendChild(crear('span', '', precioDe(p) + (p.agotado ? ' · Agotado' : '')));
        m.appendChild(img); m.appendChild(t);
        m.onclick = function(){ openProductModal(p.id); };
        caja.appendChild(m);
    });
    caja.scrollTop = Math.max(0, b.offsetTop - caja.offsetTop - 60);
    historial.push({ rol: 'user', texto: pregunta }, { rol: 'assistant', texto: r.texto });
    historial = historial.slice(-8);
}
function enviarConsulta(e) {
    e.preventDefault();
    var i = document.getElementById('consultaTexto'), t = i.value.trim();
    if (!t || ocupado) return;
    i.value = '';
    consultar(t);
}
