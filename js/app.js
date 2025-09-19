// app.js — versión mejorada con persistencia de productos, clase Cart, y panel de carrito
const API_PRODUCTS = "./data/products.json";

// --- Estado ---
let products = [];
class Cart {
  constructor() {
    this.items = [];
  }
  load() {
    const raw = localStorage.getItem("miTienda_cart");
    this.items = raw ? JSON.parse(raw) : [];
  }
  save() {
    localStorage.setItem("miTienda_cart", JSON.stringify(this.items));
  }
  add(product, qty = 1) {
    const find = this.items.find((i) => i.id === product.id);
    if (find) find.qty = Math.min(find.qty + qty, product.stock);
    else
      this.items.push({
        id: product.id,
        title: product.title,
        price: product.price,
        qty: Math.min(qty, product.stock),
      });
    this.save();
  }
  updateQty(id, qty) {
    const it = this.items.find((i) => i.id === id);
    if (it) {
      it.qty = Math.max(0, Math.min(qty, this.getProductStock(id)));
      if (it.qty === 0) this.remove(id);
      this.save();
    }
  }
  remove(id) {
    this.items = this.items.filter((i) => i.id !== id);
    this.save();
  }
  empty() {
    this.items = [];
    this.save();
  }
  total() {
    return this.items.reduce((s, i) => s + i.price * i.qty, 0);
  }
  count() {
    return this.items.reduce((s, i) => s + i.qty, 0);
  }
  getProductStock(id) {
    const p = products.find((x) => x.id === id);
    return p ? p.stock : 0;
  }
}

const cart = new Cart();
cart.load();

// --- Helpers DOM ---
const $ = (sel) => document.querySelector(sel);
function el(html) {
  const wrapper = document.createElement("div");
  wrapper.innerHTML = html;
  return wrapper.firstElementChild;
}

// --- Persistencia productos (simula DB) ---
function persistirProductos() {
  localStorage.setItem("miTienda_products", JSON.stringify(products));
}
function cargarProductosDesdeLocalSiExiste() {
  const raw = localStorage.getItem("miTienda_products");
  if (raw) {
    products = JSON.parse(raw);
    return true;
  }
  return false;
}

// --- Carga productos ---
async function cargarProductos() {
  try {
    if (cargarProductosDesdeLocalSiExiste()) {
      renderCatalogo(products);
      actualizarContador();
      return;
    }
    const res = await fetch(API_PRODUCTS);
    products = await res.json();
    renderCatalogo(products);
    persistirProductos();
    actualizarContador();
  } catch (err) {
    Swal.fire(
      "Error",
      "No se pudieron cargar los productos. Si abriste el archivo por file:// usa un servidor local (ej. npx http-server).",
      "error"
    );
  }
}

// --- Render catalogo ---
function renderCatalogo(lista) {
  const cont = $("#catalogo");
  cont.innerHTML = "";
  lista.forEach((p) => {
    const div = document.createElement("div");
    div.className = "card";
    div.innerHTML = `
      <img src="${p.img}" alt="${p.title}">
      <h3>${p.title}</h3>
      <p>$${p.price.toFixed(2)}</p>
      <p>Stock: ${p.stock}</p>
      <div class="actions">
        <button data-id="${p.id}" class="add">Agregar</button>
        <small>Disponible: ${p.stock}</small>
      </div>
    `;
    cont.appendChild(div);
  });
}

// --- Carrito UI ---
function actualizarContador() {
  $("#ver-carrito").textContent = `Carrito (${cart.count()})`;
  $("#cart-total").textContent = cart.total().toFixed(2);
}

function renderCartPanel() {
  const container = $("#cart-items");
  container.innerHTML = "";
  if (cart.items.length === 0) {
    container.innerHTML = "<p>Carrito vacío</p>";
    return;
  }
  cart.items.forEach((it) => {
    const div = document.createElement("div");
    div.className = "cart-item";
    div.innerHTML = `
      <div>
        <strong>${it.title}</strong><br>
        $${it.price.toFixed(2)} x <span class="item-qty">${it.qty}</span>
      </div>
      <div class="qty-controls">
        <button class="btn-decrease" data-id="${it.id}">-</button>
        <button class="btn-increase" data-id="${it.id}">+</button>
        <button class="btn-remove" data-id="${it.id}">Eliminar</button>
      </div>
    `;
    container.appendChild(div);
  });
  $("#cart-total").textContent = cart.total().toFixed(2);
}

// --- Eventos ---
document.addEventListener("click", (e) => {
  if (e.target.matches(".add")) {
    const id = Number(e.target.dataset.id);
    const p = products.find((x) => x.id === id);
    if (!p) {
      Swal.fire("Error", "Producto no encontrado", "error");
      return;
    }
    if (p.stock <= 0) {
      Swal.fire("Sin stock", "Producto agotado", "warning");
      return;
    }
    const inCart = cart.items.find((i) => i.id === id);
    const newQty = (inCart ? inCart.qty : 0) + 1;
    if (newQty > p.stock) {
      Swal.fire(
        "Stock insuficiente",
        "No hay más unidades disponibles",
        "warning"
      );
      return;
    }
    cart.add(p, 1);
    actualizarContador();
    renderCartPanel();
    Swal.fire({
      toast: true,
      position: "top-end",
      showConfirmButton: false,
      timer: 900,
      title: "Agregado al carrito",
    });
  }

  if (e.target.matches("#ver-carrito")) {
    $("#cart-panel").classList.toggle("hidden");
  }

  if (e.target.matches(".btn-increase")) {
    const id = Number(e.target.dataset.id);
    const p = products.find((x) => x.id === id);
    const inCart = cart.items.find((i) => i.id === id);
    if (inCart.qty + 1 > p.stock) {
      Swal.fire(
        "Stock insuficiente",
        "No hay más unidades disponibles",
        "warning"
      );
      return;
    }
    cart.updateQty(id, inCart.qty + 1);
    renderCartPanel();
    actualizarContador();
  }

  if (e.target.matches(".btn-decrease")) {
    const id = Number(e.target.dataset.id);
    const inCart = cart.items.find((i) => i.id === id);
    if (!inCart) return;
    cart.updateQty(id, inCart.qty - 1);
    renderCartPanel();
    actualizarContador();
  }

  if (e.target.matches(".btn-remove")) {
    const id = Number(e.target.dataset.id);
    cart.remove(id);
    renderCartPanel();
    actualizarContador();
  }

  if (e.target.matches("#btn-vaciar")) {
    if (cart.items.length === 0) {
      Swal.fire("Carrito vacío", "No hay items para vaciar", "info");
      return;
    }
    Swal.fire({ title: "Vaciar carrito?", showCancelButton: true }).then(
      (res) => {
        if (res.isConfirmed) {
          cart.empty();
          renderCartPanel();
          actualizarContador();
        }
      }
    );
  }

  if (e.target.matches("#btn-checkout")) {
    if (cart.items.length === 0) {
      Swal.fire("Carrito vacío", "Agrega productos antes de continuar", "info");
      return;
    }
    $("#checkout").classList.remove("hidden");
    // precarga
    $("#nombre").value = "Juan Perez";
    $("#email").value = "juan.perez@example.com";
    $("#direccion").value = "Av. Siempreviva 742";
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (e.target.matches("#btn-cancel-checkout")) {
    $("#checkout").classList.add("hidden");
  }
});

// --- Checkout ---
function validarEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function procesarCompra(ev) {
  ev.preventDefault();
  const nombre = $("#nombre").value.trim();
  const email = $("#email").value.trim();
  const direccion = $("#direccion").value.trim();
  if (!nombre || !email || !direccion) {
    Swal.fire("Falta información", "Completa todos los campos", "warning");
    return;
  }
  if (!validarEmail(email)) {
    Swal.fire("Email inválido", "Ingresa un email válido", "warning");
    return;
  }

  Swal.fire({
    title: "Procesando pago...",
    allowOutsideClick: false,
    didOpen: () => {
      Swal.showLoading();
    },
  });
  await new Promise((r) => setTimeout(r, 1200));
  Swal.close();

  // Descontar stock
  cart.items.forEach((item) => {
    const p = products.find((x) => x.id === item.id);
    if (p) p.stock = Math.max(0, p.stock - item.qty);
  });
  persistirProductos();

  const total = cart.total();
  Swal.fire(
    "Compra confirmada",
    `Gracias ${nombre}. Total: $${total.toFixed(2)}`,
    "success"
  );

  // limpiar carrito
  cart.empty();
  renderCartPanel();
  actualizarContador();
  renderCatalogo(products);
  $("#checkout").classList.add("hidden");
}

// --- Search (simple) ---
$("#search")?.addEventListener("input", (e) => {
  const q = e.target.value.trim().toLowerCase();
  const filtered = products.filter((p) => p.title.toLowerCase().includes(q));
  renderCatalogo(filtered);
});

// listeners
$("#form-checkout").addEventListener("submit", procesarCompra);

// init
renderCartPanel();
actualizarContador();
cargarProductos();
