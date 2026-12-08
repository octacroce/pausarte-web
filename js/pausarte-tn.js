/* Pausarte en Tienda Nube (Ipanema): lo que la tienda nativa no trae. Vista previa del 7/12/2026 (NADA publicado).
   - Secciones propias de un producto: se ven solo en ESE producto (por la URL: /productos/<url>/).
   - Videos cortos mudos: se bajan y se reproducen recién cuando aparecen en pantalla.
   - Precios sin ",00" (Tienda Nube siempre muestra 2 decimales; esto cambia solo el texto que se ve).
   - Packs y diseños (7/12): un producto con UNA variante por diseño ("Diseño", 19). El pack (1 lámina, Pack x3, Pack x5)
     NO es una variante: se elige el pack y tantos diseños distintos como el pack, y "Agregar al carrito" suma cada diseño
     con el formulario nativo, de a uno (carrito, checkout y píxel de Tienda Nube). El precio del pack lo pone la
     promoción de Tienda Nube; acá se calcula igual (totalCarrito) con el precio real de la ficha (data-variants) y las
     reglas de [data-ic-promos] (= laminas_config.json = las promos del panel). Ver PACKS_19_DISENOS.md.
   - "Probalo acá": la lámina sin raspar en un canvas arriba de la terminada; se raspa con el dedo o el mouse.
   - Barra fija de compra en el celu, aviso de "agregado" con "Ver carrito", "Ayuda" en el menú y cookies como pastilla.
   - PAUSA (8/12, IC_CONFIG.pausa, sale de laminas_config.json → pausa): la tienda es vidriera. En la ficha, en lugar de
     los packs, el aviso ("La primera tanda está en camino", Instagram, WhatsApp) y los 19 diseños como muestra (sin
     agregar); la barra del celu lleva a Instagram; y cualquier envío del formulario de compra (o del carrito) se frena.
     El stock en 0 (pausa_stock_8-12.py) ya lo frena del lado de Tienda Nube: esto es la segunda llave.
   Se carga desde templates/layout/cart_drawer.json (todas las páginas). Lo copia armar_tienda_tn.py al repo público.
   Fuente: proyectos/pausarte/03_web/fuentes/pausarte.js (el prefijo "ic"/"IC_" quedó de la tienda anterior; no se ve). */
(() => {
  "use strict";
  if (window.IC_LISTO) return;
  window.IC_LISTO = true;
  const C = window.IC_CONFIG || {};
  const WA = C.whatsapp || "5492215231153";
  const PAUSA = C.pausa || null;
  window.IC_PAUSA = !!PAUSA;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const limpio = s => (s || "").replace(/\s+/g, " ").trim();
  const raiz = document.documentElement;
  const dormir = ms => new Promise(r => setTimeout(r, ms));
  raiz.classList.add("ic-js");
  if (PAUSA) raiz.classList.add("ic-pausa");

  /* ---------- Producto actual -> secciones propias ---------- */
  function productoActual() {
    if (raiz.hasAttribute("data-ic-producto")) return;
    const de = texto => (texto || "").match(/\/productos\/([^/?#]+)/);
    const m = de(location.pathname) || de($('link[rel="canonical"]')?.getAttribute("href"));
    if (m) raiz.setAttribute("data-ic-producto", decodeURIComponent(m[1]).toLowerCase());
  }
  window.IC_PRODUCTO = () => raiz.getAttribute("data-ic-producto") || "";

  /* ---------- Precios sin ",00" ---------- */
  const CENTAVOS = /(\$\s?\d{1,3}(?:\.\d{3})*),00(?!\d)/g;
  const sinCentavos = s => (s || "").replace(CENTAVOS, "$1");
  function limpiarPrecios(nodo) {
    if (!nodo) return;
    if (nodo.nodeType === 3) {
      if (nodo.nodeValue.indexOf(",00") >= 0) {
        const nuevo = sinCentavos(nodo.nodeValue);
        if (nuevo !== nodo.nodeValue) nodo.nodeValue = nuevo;
      }
      return;
    }
    if (nodo.nodeType !== 1 && nodo.nodeType !== 9) return;
    const recorrido = document.createTreeWalker(nodo, NodeFilter.SHOW_TEXT);
    const lista = [];
    while (recorrido.nextNode()) {
      const n = recorrido.currentNode;
      if (n.nodeValue.indexOf(",00") >= 0 && !/^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentNode && n.parentNode.nodeName)) lista.push(n);
    }
    lista.forEach(limpiarPrecios);
  }
  window.IC_SIN_CENTAVOS = sinCentavos;

  /* ---------- Videos cortos (muted, playsinline, loop; el archivo va en data-src) ---------- */
  function videos() {
    const lista = $$("video[data-src]:not([data-ic-listo])");
    if (!lista.length) return;
    const quieto = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cargar = v => { if (!v.getAttribute("src")) { v.src = v.dataset.src; v.load(); } };
    const reproducir = v => {
      cargar(v);
      if (quieto) { v.controls = true; return; }
      const p = v.play();
      if (p && p.catch) p.catch(() => { v.controls = true; });
    };
    lista.forEach(v => { v.dataset.icListo = "1"; v.muted = true; });
    if (!("IntersectionObserver" in window)) { lista.forEach(reproducir); return; }
    const io = new IntersectionObserver(entradas => entradas.forEach(e => {
      if (e.isIntersecting) reproducir(e.target);
      else if (!e.target.paused) e.target.pause();
    }), { rootMargin: "200px 0px" });
    lista.forEach(v => io.observe(v));
  }

  /* ---------- Aparición suave (solo lo que todavía está más abajo de la pantalla) ---------- */
  function revelar() {
    if (!("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(entradas => entradas.forEach(e => {
      if (e.isIntersecting) { e.target.classList.remove("ic-espera"); io.unobserve(e.target); }
    }), { rootMargin: "0px 0px -8% 0px" });
    $$(".ic [data-revelar]:not([data-ic-visto])").forEach(el => {
      el.dataset.icVisto = "1";
      const r = el.getBoundingClientRect();
      if (r.height > 0 && r.top > window.innerHeight) { el.classList.add("ic-espera"); io.observe(el); }
    });
  }

  /* ---------- "Probalo acá": raspar con el dedo ----------
     La foto terminada queda abajo y la lámina sin raspar (líneas grises) se dibuja en un canvas encima; el dedo o el
     mouse borran el canvas (destination-out). Al aparecer, una pasada sola muestra la idea (sin animar si la persona
     pidió menos movimiento). touch-action: pan-y -> en el celu se raspa de costado y la página sigue bajando. */
  function rasca() {
    $$("[data-ic-rasca]:not([data-ic-listo])").forEach(fig => {
      const caja = $(".ic-rasca__lamina", fig), tapa = $(".ic-rasca__tapa-img", fig);
      if (!caja || !tapa) return;
      fig.dataset.icListo = "1";
      const lienzo = document.createElement("canvas");
      lienzo.setAttribute("aria-hidden", "true");
      caja.appendChild(lienzo);
      const ctx = lienzo.getContext("2d");
      let listo = false, trazos = 0, ultimo = null, dpr = 1;
      const imagen = new Image();
      imagen.decoding = "async";
      const tapar = () => {
        const r = caja.getBoundingClientRect();
        if (!r.width) return;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        lienzo.width = Math.round(r.width * dpr);
        lienzo.height = Math.round(r.height * dpr);
        ctx.globalCompositeOperation = "source-over";
        ctx.fillStyle = "#0D0C0A";
        ctx.fillRect(0, 0, lienzo.width, lienzo.height);
        if (imagen.complete && imagen.naturalWidth) ctx.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
        trazos = 0;
        fig.dataset.icTrazos = "0";
        listo = true;
      };
      const raspar = (x, y) => {
        const r = lienzo.getBoundingClientRect();
        const px = (x - r.left) * dpr, py = (y - r.top) * dpr;
        ctx.globalCompositeOperation = "destination-out";
        ctx.lineCap = ctx.lineJoin = "round";
        ctx.lineWidth = Math.max(14, r.width / 26) * dpr;
        ctx.beginPath();
        ctx.moveTo(ultimo ? ultimo[0] : px, ultimo ? ultimo[1] : py);
        ctx.lineTo(px, py);
        ctx.stroke();
        ultimo = [px, py];
        fig.dataset.icTrazos = String(++trazos);
      };
      lienzo.addEventListener("pointerdown", e => { if (!listo) return; ultimo = null; raspar(e.clientX, e.clientY); lienzo.setPointerCapture && lienzo.setPointerCapture(e.pointerId); });
      lienzo.addEventListener("pointermove", e => { if (listo && (e.buttons || e.pointerType === "touch")) raspar(e.clientX, e.clientY); });
      ["pointerup", "pointercancel", "pointerleave"].forEach(t => lienzo.addEventListener(t, () => { ultimo = null; }));
      $("[data-ic-rasca-tapar]", fig)?.addEventListener("click", () => { tapar(); });
      // la pasada sola: una franja en zigzag sobre la mitad izquierda
      const demo = () => {
        if (fig.dataset.icDemo) return;
        fig.dataset.icDemo = "1";
        const r = lienzo.getBoundingClientRect();
        const pasos = [];
        for (let i = 0; i <= 28; i++) {
          const t = i / 28;
          pasos.push([r.left + r.width * (0.06 + 0.36 * t), r.top + r.height * (0.2 + 0.6 * (i % 2 ? 0.95 : 0.05) * (0.4 + 0.6 * t))]);
        }
        const quieto = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
        ultimo = null;
        if (quieto) { pasos.forEach(p => raspar(p[0], p[1])); ultimo = null; return; }
        let i = 0;
        const paso = () => {
          const r2 = lienzo.getBoundingClientRect();
          const p = pasos[i++];
          if (!p) { ultimo = null; return; }
          raspar(p[0] - r.left + r2.left, p[1] - r.top + r2.top);
          setTimeout(paso, 28);
        };
        paso();
      };
      const arrancar = () => {
        tapar();
        if (!("IntersectionObserver" in window)) { demo(); return; }
        const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.disconnect(); setTimeout(demo, 250); } }), { threshold: 0.45 });
        io.observe(fig);
      };
      imagen.onload = arrancar;
      imagen.onerror = () => { tapa.style.display = "block"; lienzo.remove(); };
      imagen.src = tapa.currentSrc || tapa.getAttribute("src");
      let ancho = caja.getBoundingClientRect().width;
      window.addEventListener("resize", () => {
        const w = caja.getBoundingClientRect().width;
        if (Math.abs(w - ancho) > 2) { ancho = w; tapar(); }
      });
    });
  }

  /* ---------- Packs y diseños ---------- */
  const PARA = { 1: "Para probar", 3: "Para regalar y quedarte una", 5: "Para armar la colección" };
  const plata = n => "$" + Math.round(n).toLocaleString("es-AR");
  const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
  const esc = s => String(s).replace(/[&<>"]/g, c => ESC[c]);
  const numero = v => {
    if (typeof v === "number") return v > 0 ? v : 0;
    const s = String(v || "").trim();
    const n = /^\d+(\.\d+)?$/.test(s) ? parseFloat(s) : parseFloat(s.replace(/[^\d,]/g, "").replace(",", "."));
    return isFinite(n) && n > 0 ? n : 0;
  };
  const json = (el, attr, porDefecto) => { try { return JSON.parse(el.getAttribute(attr) || "") || porDefecto; } catch (e) { return porDefecto; } };
  const nombreDe = b => limpio((b.querySelector("[data-name]") || b).getAttribute("data-name") || b.getAttribute("title"));
  const visibles = sel => $$(sel).filter(el => getComputedStyle(el.closest(".ic") || el).display !== "none");

  /* Como Tienda Nube: de las promos por cantidad que aplican, SOLO la de mayor descuento.
     lleva_paga: "Llevá X, pagá Y" (regala las más baratas). porcentaje: % sobre todo, desde N unidades. */
  function descuento(precios, p) {
    const n = precios.length;
    if (p.tipo === "lleva_paga") {
      const gratis = Math.floor(n / p.lleva) * (p.lleva - p.paga);
      return precios.slice().sort((a, b) => a - b).slice(0, gratis).reduce((a, b) => a + b, 0);
    }
    if (p.tipo === "porcentaje") return n >= p.desde ? precios.reduce((a, b) => a + b, 0) * p.pct / 100 : 0;
    return 0;
  }
  function totalCarrito(precios, promos) {
    const mejor = Math.max(0, ...(promos || []).map(p => descuento(precios, p)));
    return Math.round((precios.reduce((a, b) => a + b, 0) - mejor) * 100) / 100;
  }
  const promoDe = (precios, promos) => {
    let mejor = null, d = 0;
    (promos || []).forEach(p => { const x = descuento(precios, p); if (x > d) { d = x; mejor = p; } });
    return mejor;
  };
  window.IC_TOTAL_CARRITO = totalCarrito;

  const est = { ctx: null, n: 0, elegidos: [], aviso: "", alerta: false, agregando: false, pasar: false, usuario: false, origen: null };
  window.IC_ESTADO = est;

  function contextoPacks() {
    const ficha = $("#single-product[data-variants]");
    const caja = visibles("[data-ic-packs]")[0];
    if (!ficha || !caja) return null;
    let vs = [];
    try { vs = JSON.parse(ficha.getAttribute("data-variants")) || []; } catch (e) { return null; }
    const fuente = $$("[data-ic-disenos]").find(ul => getComputedStyle(ul.closest(".ic") || ul).display !== "none");
    if (!fuente) return null;
    const disenos = $$("[data-diseno]", fuente).map(li => {
      const img = $("img", li);
      return { nombre: li.getAttribute("data-diseno"), grupo: li.getAttribute("data-grupo") || "", img: img ? (img.getAttribute("src") || "") : "" };
    });
    const nombres = new Set(disenos.map(d => d.nombre));
    const grupoD = $$(".js-product-variants-group", ficha).find(g => {
      const bs = $$(".js-variant-button", g);
      return bs.length > 0 && bs.every(b => nombres.has(nombreDe(b)));
    });
    if (!grupoD) return null;
    const precio = {}, ok = {};
    vs.forEach(v => { const n = limpio(String(v.option0 || "")); precio[n] = numero(v.price_number); ok[n] = v.available !== false; });
    const disponibles = disenos.filter(d => ok[d.nombre] && precio[d.nombre]);
    if (!disponibles.length) return null;
    const unidad = precio[disponibles[0].nombre];
    const packs = json(caja, "data-ic-packs-def", []).map(p => ({ n: p.unidades, nombre: p.nombre, para: p.para || PARA[p.unidades] || "" }));
    if (!packs.length) return null;
    const promos = json(caja, "data-ic-promos", []);
    const desde = numero(caja.getAttribute("data-ic-beneficios-desde"));
    const cuotas = parseInt(caja.getAttribute("data-ic-cuotas") || "0", 10);
    packs.forEach(p => {
      const lista = Array(p.n).fill(unidad);
      p.total = totalCarrito(lista, promos);
      p.cu = p.total / p.n;
      p.ahorro = Math.round(unidad * p.n - p.total);
      p.promo = promoDe(lista, promos);
      p.beneficios = desde > 0 && p.total >= desde;
      p.cuota = p.beneficios && cuotas > 1 ? p.total / cuotas : 0;
    });
    return { ficha, caja, form: $("#product_form", ficha), grupoD, disenos, orden: disenos.map(d => d.nombre), precio, ok,
             unidad, packs, porN: Object.fromEntries(packs.map(p => [p.n, p])), promos, cuotas, inicial: parseInt(caja.getAttribute("data-ic-pack-inicial") || "0", 10) };
  }

  const valorEn = g => { const s = g && $("select", g); return s ? limpio(s.value) : ""; };
  const tocar = (g, nombre) => {
    const b = g && $$(".js-variant-button", g).find(x => nombreDe(x) === nombre);
    if (b && !(b.classList.contains("selected") && valorEn(g) === nombre)) b.click();
  };
  const combo = (lista, orden) => orden.filter(d => lista.includes(d)).join(" + ");
  window.IC_COMBO = combo;
  const elegidos = () => est.elegidos.slice(0, est.n);
  const faltan = () => Math.max(0, est.n - elegidos().length);
  const packActual = () => est.ctx && est.ctx.porN[est.n];
  const totalElegido = () => {
    const ctx = est.ctx, p = packActual();
    if (!ctx || !p) return 0;
    const el = elegidos();
    // con los diseños completos, lo que cobra el carrito con sus precios reales; si faltan, el precio del pack
    return el.length === est.n ? totalCarrito(el.map(d => ctx.precio[d]), ctx.promos) : p.total;
  };
  const beneficios = p => p.beneficios
    ? `Envío gratis${p.cuota ? ` · ${est.ctx.cuotas} cuotas sin interés de ${plata(p.cuota)}` : ""}`
    : (est.ctx.packs.some(y => y.beneficios) ? "El envío lo ves antes de pagar" : "");

  function tarjetas(caja, claro) {
    if (caja.children.length) return;
    const ctx = est.ctx;
    caja.innerHTML = ctx.packs.map(p => {
      const extra = beneficios(p);
      return `<div class="ic-pack" data-ic-pack="${p.n}"><label class="ic-pack__cabeza">` +
        `<input type="radio" name="ic-pack-${claro ? "ficha" : "cierre"}" value="${p.n}"><span class="ic-pack__radio" aria-hidden="true"></span>` +
        `<span class="ic-pack__nombre">${esc(p.nombre)}</span><span class="ic-pack__precio">${plata(p.total)}</span>` +
        (p.para ? `<span class="ic-pack__para">${esc(p.para)}</span>` : "") +
        (p.n > 1 ? `<span class="ic-pack__cu">${plata(p.cu)} c/u</span>` : "") +
        (p.promo && p.promo.etiqueta ? `<span class="ic-pack__promo">${esc(p.promo.etiqueta)}</span>` : "") +
        (p.ahorro > 0 ? `<span class="ic-pack__ahorro">Ahorrás ${plata(p.ahorro)}</span>` : "") +
        (extra ? `<span class="ic-pack__extra${p.beneficios ? " ic-pack__extra--si" : ""}">${extra}</span>` : "") +
        "</label>" + (claro ? "" : '<div class="ic-pack__disenos"></div>') + "</div>";
    }).join("");
    caja.addEventListener("change", e => {
      if (!/^ic-pack-/.test(e.target.name || "")) return;
      if (e.isTrusted) est.usuario = true;
      elegirPack(parseInt(e.target.value, 10));
    });
  }

  function elegirPack(n) {
    if (!est.ctx || !est.ctx.porN[n]) return;
    est.n = n;
    if (est.elegidos.length > n) est.elegidos = est.elegidos.slice(0, n);   // se conserva hasta donde entra
    est.aviso = "";
    if (est.elegidos.length === n) est.alerta = false;
    pintar();
  }

  // la grilla de diseños: título, estado, los 19 agrupados y la aclaración
  function pintarDisenos(cont) {
    const ctx = est.ctx, n = est.n;
    const firma = ctx.orden.join("|");
    if (cont.getAttribute("data-ic-firma") !== firma) {
      cont.setAttribute("data-ic-firma", firma);
      const grupos = [];
      ctx.disenos.forEach(d => { let g = grupos.find(x => x.nombre === d.grupo); if (!g) grupos.push(g = { nombre: d.grupo, ds: [] }); g.ds.push(d); });
      cont.innerHTML = '<p class="ic-disenos-titulo"></p><p class="ic-disenos-estado" aria-live="polite"></p><div class="ic-disenos-grupos">' +
        grupos.map(g => '<div class="ic-disenos-grupo">' + (g.nombre ? `<p class="ic-disenos-grupo__t">${esc(g.nombre)}</p>` : "") +
          '<div class="ic-diseno-opciones">' + g.ds.map(d =>
            `<button type="button" class="ic-diseno-btn" aria-pressed="false" data-diseno="${esc(d.nombre)}"${ctx.ok[d.nombre] ? "" : " disabled"}>` +
            (d.img ? `<img src="${esc(d.img)}" alt="" width="160" height="160" loading="lazy" decoding="async">` : "") +
            `<span class="ic-diseno-btn__txt">${esc(d.nombre)}</span></button>`).join("") + "</div></div>").join("") +
        '</div><p class="ic-disenos-nota">Imágenes ilustrativas: el diseño final puede variar.</p>';
    }
    const el = elegidos(), falta = n - el.length;
    const titulo = n === 1 ? "Elegí tu diseño" : `Elegí tus ${n} diseños`;
    const estado = est.aviso || (falta <= 0 ? `Listo: ${combo(el, ctx.orden)}`
      : el.length === 0 ? (n === 1 ? "Tocá el que más te guste." : `Tocá ${n} diseños distintos.`)
      : `Te ${falta === 1 ? "falta" : "faltan"} elegir ${falta}.`);
    const t = $(".ic-disenos-titulo", cont), s = $(".ic-disenos-estado", cont);
    if (t.textContent !== titulo) t.textContent = titulo;
    if (s.textContent !== estado) s.textContent = estado;
    s.classList.toggle("ic-falta", est.alerta && falta > 0);
    s.classList.toggle("ic-listo", falta <= 0 && !est.aviso);
    $$(".ic-diseno-btn", cont).forEach(b => {
      const si = String(el.includes(b.getAttribute("data-diseno")));
      if (b.getAttribute("aria-pressed") !== si) b.setAttribute("aria-pressed", si);
    });
  }

  function pintar() {
    const ctx = est.ctx;
    if (!ctx) return;
    const p = packActual();
    // ficha: el precio del pack en lugar del de una lámina, y los packs + la grilla en el formulario
    raiz.classList.add("ic-packs-activo");
    let precio = $(".ic-precio-pack", ctx.ficha);
    if (!precio) {
      precio = document.createElement("div");
      precio.className = "ic-precio-pack";
      precio.setAttribute("aria-live", "polite");
      precio.innerHTML = '<div class="ic-precio-pack__fila"><span class="ic-precio-pack__monto"></span><span class="ic-precio-pack__pack"></span></div><span class="ic-precio-pack__extra"></span>';
      const ancla = $(".js-price-container", ctx.ficha);
      if (ancla) ancla.after(precio); else ctx.form.before(precio);
    }
    const total = totalElegido();
    // solo si cambia: cada cambio dispara el MutationObserver, que vuelve a pintar
    const poner = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };
    poner($(".ic-precio-pack__monto", precio), plata(total));
    poner($(".ic-precio-pack__pack", precio), p.n === 1 ? "1 lámina" : `${p.nombre} · ${plata(p.cu)} c/u`);
    poner($(".ic-precio-pack__extra", precio), p.beneficios ? beneficios(p) : "");
    let compra = $(".ic-compra", ctx.ficha);
    if (!compra) {
      compra = document.createElement("div");
      compra.className = "ic-compra";
      compra.innerHTML = '<p class="ic-compra__t">¿Cuántas láminas?</p><div class="ic-packs ic-packs--claro" role="radiogroup" aria-label="Cuántas láminas"></div><div class="ic-disenos-cont"></div>';
      ctx.grupoD.after(compra);
      tarjetas($(".ic-packs", compra), true);
    }
    ctx.grupoD.classList.add("ic-oculto");
    pintarDisenos($(".ic-disenos-cont", compra));
    // las tarjetas de los packs (ficha y cierre)
    visibles("[data-ic-packs]").forEach(caja => tarjetas(caja, false));
    $$(".ic-packs").forEach(caja => {
      $$(".ic-pack", caja).forEach(card => {
        const si = parseInt(card.getAttribute("data-ic-pack"), 10) === est.n;
        card.classList.toggle("ic-elegido", si);
        const r = $("input", card);
        if (r.checked !== si) r.checked = si;
        const ds = $(".ic-pack__disenos", card);
        if (ds) {
          if (si) pintarDisenos(ds);
          else if (ds.children.length) { ds.innerHTML = ""; ds.removeAttribute("data-ic-firma"); }
        }
      });
    });
    $$("[data-ic-precio]").forEach(x => { const t = plata(total); if (x.textContent !== t) x.textContent = t; });
    $$(".ic-compra, .ic-cierre__compra").forEach(x => x.classList.toggle("ic-agregando", est.agregando));
  }

  /* ---------- PAUSA: el aviso en la ficha (donde iba la compra) y los diseños como muestra ---------- */
  const IG_SVG = '<svg class="ic-i" viewBox="0 0 24 24" aria-hidden="true"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/>' +
    '<path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><path d="M17.5 6.5h.01"/></svg>';
  const WA_CONSULTA = `https://wa.me/${WA}?text=${encodeURIComponent("¡Hola! Tengo una consulta sobre las láminas de Pausarte")}`;
  function pausaFicha() {
    const ficha = $("#single-product");
    if (!ficha) return;
    let caja = $(".ic-pausa-ficha", ficha);
    if (!caja) {
      caja = document.createElement("div");
      caja.className = "ic-pausa-ficha";
      caja.innerHTML = '<div class="ic-aviso">' +
        (PAUSA.etiqueta ? `<p class="ic-aviso__etiqueta">${esc(PAUSA.etiqueta)}</p>` : "") +
        `<p class="ic-aviso__t">${esc(PAUSA.titulo || "")} <span>${esc(PAUSA.titulo_oro || "")}</span></p>` +
        (PAUSA.texto ? `<p class="ic-aviso__x">${esc(PAUSA.texto)}</p>` : "") +
        '<div class="ic-aviso__acciones">' +
        `<a class="ic-btn ic-btn--oro" href="${esc(PAUSA.instagram || "https://www.instagram.com/pausarte.oficial/")}" target="_blank" rel="noopener">${IG_SVG}Seguinos en Instagram</a>` +
        `<a class="ic-link" href="${esc(WA_CONSULTA)}" target="_blank" rel="noopener">¿Una duda? Escribinos por WhatsApp</a>` +
        "</div></div>";
      const form = $("#product_form", ficha);
      const ancla = form || $(".js-price-container", ficha) || $(".js-product-name", ficha);
      if (!ancla) return;
      if (form) form.before(caja); else ancla.after(caja);
      // la descripción del producto (viene de Tienda Nube) cierra con la promo: en pausa no se puede usar
      $$(".js-product-description p", ficha).filter(p => /llevando\s+\d+\s*,?\s*pag[aá]s\s+\d+/i.test(p.textContent)).forEach(p => { p.style.display = "none"; });
    }
    // la muestra: los 19 diseños de la lista escondida del cierre (solo en la ficha de las láminas)
    if ($(".ic-muestra-ficha", caja)) return;
    const fuente = $$("[data-ic-disenos]").find(ul => getComputedStyle(ul.closest(".ic") || ul).display !== "none");
    if (!fuente) return;
    const ds = $$("[data-diseno]", fuente).map(li => ({ nombre: li.getAttribute("data-diseno"), grupo: li.getAttribute("data-grupo") || "",
                                                       img: ($("img", li) || { getAttribute: () => "" }).getAttribute("src") || "" }));
    if (!ds.length) return;
    const grupos = [];
    ds.forEach(d => { let g = grupos.find(x => x.nombre === d.grupo); if (!g) grupos.push(g = { nombre: d.grupo, ds: [] }); g.ds.push(d); });
    caja.insertAdjacentHTML("beforeend", `<div class="ic-muestra-ficha"><p class="ic-disenos-titulo">Los ${ds.length} diseños</p><div class="ic-disenos-grupos">` +
      grupos.map(g => '<div class="ic-disenos-grupo">' + (g.nombre ? `<p class="ic-disenos-grupo__t">${esc(g.nombre)}</p>` : "") +
        '<div class="ic-diseno-opciones">' + g.ds.map(d => `<figure class="ic-diseno-fig" data-diseno="${esc(d.nombre)}">` +
          (d.img ? `<img src="${esc(d.img)}" alt="Lámina ${esc(d.nombre)}" width="160" height="160" loading="lazy" decoding="async">` : "") +
          `<figcaption>${esc(d.nombre)}</figcaption></figure>`).join("") + "</div></div>").join("") +
      '</div><p class="ic-disenos-nota">Imágenes ilustrativas: el diseño final puede variar.</p></div>');
  }

  function packs() {
    if (PAUSA) return pausaFicha();
    if (est.agregando) return;
    const ctx = contextoPacks();
    if (!ctx) return;
    const primera = !est.ctx;
    est.ctx = ctx;
    if (primera || !ctx.porN[est.n]) est.n = ctx.porN[ctx.inicial] ? ctx.inicial : ctx.packs[0].n;
    est.elegidos = est.elegidos.filter(d => ctx.ok[d]);
    pintar();
  }

  // tocar un diseño (en la ficha o en el cierre): se marca o se desmarca; con 1 lámina, reemplaza al anterior
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest(".ic-diseno-btn");
    if (!b || !est.ctx || est.agregando) return;
    e.preventDefault();
    if (e.isTrusted) est.usuario = true;
    const d = b.getAttribute("data-diseno"), n = est.n;
    let el = elegidos();
    est.aviso = "";
    if (el.includes(d)) { if (n > 1) el = el.filter(x => x !== d); }
    else if (n === 1) el = [d];
    else if (el.length < n) el = el.concat(d);
    else est.aviso = `Ya elegiste ${n}. Tocá uno elegido para cambiarlo.`;
    est.elegidos = el;
    if (el.length === n) est.alerta = false;
    pintar();
  });

  /* ---------- Agregar al carrito: cada diseño con el formulario nativo, de a uno ----------
     El botón nativo, el del cierre y el de la barra pasan por acá. Si faltan diseños, avisa y lleva a la grilla. Si no,
     para cada diseño: elige la variante nativa, pone cantidad 1, toca el botón nativo (Tienda Nube agrega por ajax) y
     espera a que el carrito sume (el número del ícono del carrito). Al final abre el carrito. */
  const contarCarrito = () => parseInt(limpio($(".js-cart-widget-amount")?.textContent) || "0", 10) || 0;
  const esperar = async (cond, ms) => { const fin = Date.now() + ms; while (Date.now() < fin) { if (cond()) return true; await dormir(80); } return cond(); };

  async function agregarUno(ctx, nombre) {
    tocar(ctx.grupoD, nombre);
    if (!await esperar(() => valorEn(ctx.grupoD) === nombre, 4000)) {
      tocar(ctx.grupoD, nombre);
      if (!await esperar(() => valorEn(ctx.grupoD) === nombre, 4000)) return false;
    }
    const cant = $(".js-quantity-input", ctx.form);
    if (cant && cant.value !== "1") {
      cant.value = "1";
      cant.dispatchEvent(new Event("input", { bubbles: true }));
      cant.dispatchEvent(new Event("change", { bubbles: true }));
    }
    const boton = $("input.js-addtocart, button.js-addtocart", ctx.form);
    if (!boton || boton.disabled) return false;
    const antes = contarCarrito();
    est.pasar = true;
    try { boton.click(); } finally { est.pasar = false; }
    return esperar(() => contarCarrito() > antes, 12000);
  }

  function abrirCarrito() {
    const b = $('.js-cart-container [data-target="#modal-cart"]') || $(".js-cart-container .js-modal-open-private") || $(".js-cart-container a, .js-cart-container button");
    if (b) b.click();
  }

  async function comprar(origen) {
    const ctx = est.ctx;
    if (!ctx || est.agregando) return;
    const falta = faltan();
    if (falta > 0) {
      est.aviso = `Te ${falta === 1 ? "falta" : "faltan"} elegir ${falta} ${falta === 1 ? "diseño" : "diseños"} para agregar al carrito.`;
      est.alerta = true;
      pintar();
      const destino = origen === "cierre" ? $("[data-ic-packs] .ic-elegido .ic-pack__disenos") : $(".ic-compra .ic-disenos-cont");
      if (destino) destino.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const lista = elegidos();
    est.agregando = true;
    let bien = 0;
    for (let i = 0; i < lista.length; i++) {
      est.aviso = lista.length > 1 ? `Agregando ${i + 1} de ${lista.length}…` : "Agregando…";
      pintar();
      if (!await agregarUno(ctx, lista[i])) break;
      bien++;
    }
    est.agregando = false;
    est.aviso = bien === lista.length
      ? (bien === 1 ? "Listo: está en el carrito." : `Listo: las ${bien} están en el carrito.`)
      : `Se agregaron ${bien} de ${lista.length}. Revisá el carrito o escribinos por WhatsApp.`;
    est.ultimo = { pedidos: lista.slice(), agregados: bien };
    pintar();
    if (bien) abrirCarrito();
  }
  window.IC_COMPRAR = comprar;

  // el botón nativo (clic o Enter): si es nuestro (est.pasar) sigue; si no, pasa por comprar()
  const interceptar = e => {
    if (est.pasar || !est.ctx) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    comprar("nativo");
  };
  document.addEventListener("click", e => { if (e.target.closest && e.target.closest("#product_form .js-addtocart")) interceptar(e); }, true);
  document.addEventListener("submit", e => { if (e.target.id === "product_form") interceptar(e); }, true);
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest("[data-ic-agregar]");
    if (!a || !est.ctx) return;
    e.preventDefault();
    comprar("cierre");
  });

  // PAUSA: ningún "agregar" ni envío de compra o del carrito llega a Tienda Nube (el stock en 0 es la primera llave)
  if (PAUSA) {
    const frenar = e => { e.preventDefault(); e.stopImmediatePropagation(); };
    document.addEventListener("submit", e => {
      const f = e.target;
      if (f && f.nodeName === "FORM" && (f.id === "product_form" || f.classList.contains("js-product-form") || /\/comprar\/?(\?|$)/.test(f.getAttribute("action") || ""))) frenar(e);
    }, true);
    document.addEventListener("click", e => {
      if (e.target.closest && e.target.closest(".js-addtocart, .js-prod-submit-form, .js-quickshop-modal-open, .js-ajax-cart-submit")) frenar(e);
    }, true);
  }

  /* ---------- Barra fija de compra (celu) ---------- */
  const botonNativo = () => $("#product_form .js-addtocart");
  const precioNativo = () => sinCentavos(limpio($("#price_display")?.textContent));
  // PAUSA: la barra dice el aviso y "Seguinos" lleva a Instagram; aparece al pasar el aviso de arriba
  function barraPausa() {
    if (!$("#single-product") || $(".ic-barra")) return;
    const barra = document.createElement("div");
    barra.className = "ic-barra ic-barra--pausa";
    barra.setAttribute("aria-hidden", "true");
    barra.innerHTML = `<div class="ic-barra__texto"><strong>${esc(limpio($(".js-product-name")?.textContent) || "Pausarte")}</strong>` +
      `<span>${esc(PAUSA.barra || "")}</span></div>` +
      `<a class="ic-barra__btn" href="${esc(PAUSA.instagram || "https://www.instagram.com/pausarte.oficial/")}" target="_blank" rel="noopener" tabindex="-1">Seguinos</a>`;
    document.body.appendChild(barra);
    const btn = $(".ic-barra__btn", barra);
    let espera = false;
    const revisar = () => {
      espera = false;
      const aviso = $(".ic-pausa-ficha .ic-aviso");
      const ra = aviso && aviso.getBoundingClientRect();
      const arriba = !!ra && ra.bottom < 0;
      const otro = $$(".ic-pausa-cierre, .section-footer").some(el => {
        const r = el.getBoundingClientRect();
        return r.height > 0 && r.top < window.innerHeight && r.bottom > 0;
      });
      const ver = arriba && !otro;
      // el WhatsApp flotante se corre mientras se ve el aviso (ya trae su link)
      document.body.classList.toggle("ic-wa-espera", !!ra && window.innerWidth < 980 && ra.bottom > 0 && ra.top < window.innerHeight);
      barra.classList.toggle("ic-visible", ver);
      barra.setAttribute("aria-hidden", String(!ver));
      btn.tabIndex = ver ? 0 : -1;
      document.body.classList.toggle("ic-con-barra", ver);
    };
    window.addEventListener("scroll", () => { if (!espera) { espera = true; requestAnimationFrame(revisar); } }, { passive: true });
    window.addEventListener("resize", revisar);
    revisar();
  }

  function barraFija() {
    if (PAUSA) return barraPausa();
    const boton = botonNativo();
    if (!boton || $(".ic-barra")) return;
    const barra = document.createElement("div");
    barra.className = "ic-barra";
    barra.setAttribute("aria-hidden", "true");
    barra.innerHTML = '<div class="ic-barra__texto"><strong></strong><span></span></div>' +
      '<button type="button" class="ic-barra__btn" tabindex="-1">Agregar al carrito</button>';
    document.body.appendChild(barra);
    $(".ic-barra__btn", barra).addEventListener("click", () => { if (est.ctx) comprar("barra"); else boton.click(); });
    let espera = false;
    const revisar = () => {
      espera = false;
      const ancla = $(".ic-compra") || boton;
      const arriba = ancla.getBoundingClientRect().bottom < 0 && !boton.disabled;
      const otro = $$("[data-ic-packs], [data-ic-agregar], .section-footer").some(el => {
        const r = el.getBoundingClientRect();
        return r.height > 0 && r.top < window.innerHeight && r.bottom > 0;
      });
      const ver = arriba && !otro;
      const form = $("#product_form"), rf = form && form.getBoundingClientRect();
      document.body.classList.toggle("ic-wa-espera", !!rf && window.innerWidth < 980 && rf.bottom > 0 && rf.top < window.innerHeight);
      if (ver) {
        const p = packActual();
        $("strong", barra).textContent = p ? `${limpio($(".js-product-name")?.textContent)} · ${p.nombre}` : limpio($(".js-product-name")?.textContent);
        $("span", barra).textContent = p ? plata(totalElegido()) : precioNativo();
      }
      barra.classList.toggle("ic-visible", ver);
      barra.setAttribute("aria-hidden", String(!ver));
      document.body.classList.toggle("ic-con-barra", ver);
    };
    window.addEventListener("scroll", () => { if (!espera) { espera = true; requestAnimationFrame(revisar); } }, { passive: true });
    window.addEventListener("resize", revisar);
    revisar();
  }

  /* ---------- Aviso de "agregado": "Ver carrito" ---------- */
  function verCarritoEnAviso() {
    const caja = $(".js-notification-cart .notification-info-container");
    if (!caja || $(".ic-ver-carrito", caja)) return;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ic-ver-carrito";
    b.textContent = "Ver carrito";
    b.addEventListener("click", () => {
      $(".js-cart-notification-close-private")?.click();
      abrirCarrito();
    });
    caja.appendChild(b);
  }

  /* ---------- Menú del celu: "Ayuda" ---------- */
  const FLECHA = '<svg class="ic-i-nativo" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  function menuAyuda() {
    const cuerpo = $("#nav-hamburger > .modal-body");
    if (!cuerpo || $(".ic-menu-extra", cuerpo)) return;
    cuerpo.insertAdjacentHTML("beforeend", '<div class="ic-menu-extra"><p>Ayuda</p>' +
      (PAUSA ? "" : `<a href="/#como-comprar">Cómo comprar ${FLECHA}</a>`) +
      `<a href="/#preguntas">Preguntas frecuentes ${FLECHA}</a>` +
      (PAUSA ? `<a href="${esc(PAUSA.instagram || "https://www.instagram.com/pausarte.oficial/")}" target="_blank" rel="noopener">Seguinos en Instagram ${FLECHA}</a>` : "") +
      `<a href="https://wa.me/${WA}" target="_blank" rel="noopener">Escribinos por WhatsApp ${FLECHA}</a></div>`);
  }

  /* ---------- Aviso de cookies (pastilla): no tapa la primera pantalla ni los botones de compra ---------- */
  function cookies() {
    let espera = null;
    const revisar = () => {
      espera = null;
      const zona = window.innerHeight - 70;
      const tapa = $$(".ic-hero .ic-botones, .ic-aviso__acciones, #product_form .product-actions, .ic-compra, .ic-cierre__compra").some(el => {
        const r = el.getBoundingClientRect();
        return r.height > 0 && r.bottom > zona && r.top < window.innerHeight;
      });
      raiz.classList.toggle("ic-cookies-espera", window.scrollY < window.innerHeight * 0.5 || tapa);
    };
    window.addEventListener("scroll", () => { if (!espera) espera = requestAnimationFrame(revisar); }, { passive: true });
    window.addEventListener("resize", revisar);
    revisar();
  }

  function todo() {
    packs();
    verCarritoEnAviso();
    menuAyuda();
    videos();
    rasca();
  }
  let pendiente = false;
  new MutationObserver(registros => {
    for (const r of registros) {
      if (r.type === "characterData") limpiarPrecios(r.target);
      else r.addedNodes.forEach(limpiarPrecios);
    }
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(() => { pendiente = false; todo(); });
  }).observe(document.body, { childList: true, subtree: true, characterData: true });

  productoActual();
  limpiarPrecios(document.body);
  todo();
  revelar();
  barraFija();
  cookies();
  window.IC_OK = true;
})();
