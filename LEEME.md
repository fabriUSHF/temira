# Catálogo TEMIRA

## Contenido

- `index.html`: tienda pública.
- `admin.html`: alta, edición, búsqueda, descuentos y exportación del catálogo.
- `catalogo.json`: datos iniciales extraídos del PDF.
- `catalogo.js`: copia generada del catálogo para mostrar los productos inmediatamente al abrir las páginas.
- `assets/productos/`: las 35 fotografías que estaban incrustadas en el PDF, optimizadas a WebP.

El catálogo contiene 39 productos y las 35 imágenes incrustadas en el PDF. El documento reutiliza una misma foto para las tres cadenas y otra para los tres anillos; se conserva esa relación. Las descripciones quedan vacías cuando el PDF no las incluye; el texto de la columna «Medidas» se conserva tal como aparece. Se conserva además el precio de la columna «Rebaja» en `rebajaCatalogo`; solo se activa como descuento cuando es menor que el precio. Por ejemplo, el PDF indica Q175 para Argollas doble línea frente a un precio de Q165, así que ese valor se muestra como discrepancia y no se aplica automáticamente.

## Uso local

Abre el proyecto con un servidor local desde esta carpeta (por ejemplo, `python -m http.server 8000`) y visita `http://localhost:8000/`. Abrir los HTML directamente como archivos puede impedir que el navegador lea archivos locales.

En `admin.html`, usa **Conectar carpeta del proyecto** y selecciona la carpeta que contiene `catalogo.json`. Chrome y Edge permiten guardar directamente allí: los cambios se escriben en `catalogo.json`, en su copia de carga inmediata `catalogo.js` y las imágenes nuevas, optimizadas, en `assets/productos/`. **Guardar cambios** confirma la escritura. Los descuentos del PDF se precargan desde su columna «Rebaja» cuando son menores al precio; si no hay rebaja válida, el control sugiere un 10% editable, que no se aplica hasta pulsar el botón del producto. El respaldo JSON no incluye archivos de imagen; para persistir imágenes también hay que conectar la carpeta. La exportación PDF abre el diálogo de impresión del navegador; selecciona **Guardar como PDF**.

## Publicación y persistencia

La tienda estática usa el catálogo y las imágenes servidos desde el repositorio. GitHub Pages puede leerlos, pero no puede escribir archivos de vuelta en GitHub desde el navegador. El administrador solo escribe en la carpeta local que la persona elige expresamente; no usa `localStorage` ni afirma sincronizar con el repositorio remoto. Para que las ediciones aparezcan en la web hay que publicar `catalogo.json`, `catalogo.js` y `assets/productos/` en el repositorio. Automatizar esa publicación requiere credenciales/autorización para escribir en GitHub o un backend; no se guardan credenciales en esta página.

El sitio conserva la configuración existente de Firebase para reseñas y métricas de visitas. `catalogo.json` es la copia de datos editable/descargable; `catalogo.js` la refleja para que los productos estén disponibles de forma síncrona y el estado inicial no muestre un catálogo vacío mientras espera una petición de red.
