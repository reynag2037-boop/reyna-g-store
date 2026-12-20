import { Product } from '../types/store';

export function downloadSingleHtmlStore(products: Product[]) {
  const safeCatalogJson = JSON.stringify(
    products.map((p) => ({
      id: p.id,
      sku: p.sku,
      name: p.name,
      category: p.category,
      subcategory: p.subcategory,
      description: p.description,
      price: p.price,
      oldPrice: p.oldPrice,
      discount: p.discount,
      rating: p.rating,
      soldLabel: p.soldLabel,
      sizes: p.sizes,
      colors: p.colors,
      inStock: p.inStock,
      images: p.images.filter((u) => /^https?:\/\//i.test(u) || u.startsWith('/')),
    }))
  ).replace(/</g, '\\u003c');

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>REYNA G — Tienda Online Oficial</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: system-ui, -apple-system, sans-serif; background: #fff; color: #111; }
    .topbar { background: #000; color: #fff; text-align: center; padding: 8px 16px; font-size: 12px; font-weight: 600; letter-spacing: 0.4px; }
    header { position: sticky; top: 0; z-index: 20; background: #fff; border-bottom: 1px solid #e4e4e7; padding: 12px 20px; }
    .header-inner { max-width: 1280px; margin: 0 auto; display: flex; flex-wrap: wrap; align-items: center; gap: 16px; justify-content: space-between; }
    .logo { font-size: 24px; font-weight: 800; letter-spacing: 2px; }
    .search { flex: 1; min-width: 220px; max-width: 520px; display: flex; border: 1.5px solid #111; }
    .search input { flex: 1; border: 0; padding: 10px 12px; font-size: 14px; outline: none; }
    .search button { background: #111; color: #fff; border: 0; padding: 0 18px; font-weight: 700; cursor: pointer; }
    .cats { max-width: 1280px; margin: 0 auto; padding: 10px 20px; display: flex; gap: 18px; overflow-x: auto; border-bottom: 1px solid #f4f4f5; }
    .cat-btn { background: none; border: 0; font-size: 13px; font-weight: 600; padding-bottom: 4px; cursor: pointer; color: #52525b; border-bottom: 2px solid transparent; white-space: nowrap; }
    .cat-btn.active { color: #111; border-bottom-color: #111; }
    .banners { max-width: 1280px; margin: 16px auto; padding: 0 20px; display: grid; grid-template-columns: 2fr 1fr; gap: 12px; }
    .banner { padding: 28px; color: #fff; background: #111; display: flex; flex-direction: column; justify-content: center; }
    .banner.red { background: #e60023; }
    .grid { max-width: 1280px; margin: 20px auto; padding: 0 20px; display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
    @media (min-width: 1024px) { .grid { grid-template-columns: repeat(4, 1fr); } }
    @media (max-width: 768px) { .banners { grid-template-columns: 1fr; } }
    .card { cursor: pointer; }
    .thumb { aspect-ratio: 3/4; background: #f4f4f5; position: relative; display: flex; align-items: center; justify-content: center; overflow: hidden; font-weight: 700; color: #71717a; }
    .thumb img { width: 100%; height: 100%; object-fit: cover; }
    .badge { position: absolute; top: 8px; left: 0; background: #e60023; color: #fff; font-size: 11px; font-weight: 700; padding: 3px 8px; }
    .title { font-size: 13px; font-weight: 500; margin-top: 8px; }
    .price-row { display: flex; gap: 8px; align-items: baseline; margin-top: 4px; }
    .price { color: #e60023; font-weight: 800; font-size: 16px; }
    .old { color: #a1a1aa; text-decoration: line-through; font-size: 12px; }
    .meta { font-size: 11px; color: #71717a; margin-top: 2px; }
    .btn { background: #111; color: #fff; border: 0; padding: 10px 16px; font-weight: 700; cursor: pointer; font-size: 13px; }
    .modal-bg { position: fixed; inset: 0; background: rgba(0,0,0,.6); display: none; align-items: center; justify-content: center; z-index: 50; padding: 16px; }
    .modal-bg.open { display: flex; }
    .modal { background: #fff; max-width: 720px; width: 100%; padding: 24px; max-height: 90vh; overflow-y: auto; }
  </style>
</head>
<body>
  <div class="topbar">ENVÍO GRATIS EN PEDIDOS DESDE $1,500 MXN · CUPÓN REYNA20 (-20%)</div>
  <header>
    <div class="header-inner">
      <div class="logo">REYNA G</div>
      <div class="search">
        <input id="q" placeholder="Buscar vestidos, blusas, pantalones, conjuntos..." oninput="render()" />
        <button onclick="render()">Buscar</button>
      </div>
      <button class="btn" onclick="openCart()">Bolsa (<span id="cartCount">0</span>)</button>
    </div>
  </header>
  <nav class="cats" id="cats"></nav>
  <section class="banners">
    <div class="banner"><h2>OFERTA -50% TEMPORADA REYNA G</h2><p style="margin-top:6px;opacity:.85">Diseños exclusivos de nuestra marca</p></div>
    <div class="banner red"><h2>ENVÍO GRATIS</h2><p style="margin-top:6px">En compras mayores a $1,500 MXN</p></div>
  </section>
  <main class="grid" id="grid"></main>

  <div class="modal-bg" id="pdp" onclick="if(event.target===this)this.classList.remove('open')">
    <div class="modal" id="pdpBody"></div>
  </div>
  <div class="modal-bg" id="cartModal" onclick="if(event.target===this)this.classList.remove('open')">
    <div class="modal" id="cartBody"></div>
  </div>

  <script>
    const PRODUCTS = ${safeCatalogJson};
    const CATEGORIES = ['Todo','Ropa de mujer','Hombre','Niños','Zapatos','Accesorios','Hogar y cocina'];
    let activeCat = 'Todo';
    let cart = [];

    function esc(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function safeImg(u) {
      return (typeof u === 'string' && (u.startsWith('https://') || u.startsWith('http://') || u.startsWith('/'))) ? esc(u) : '';
    }

    function renderCats() {
      const nav = document.getElementById('cats');
      nav.innerHTML = '';
      CATEGORIES.forEach(c => {
        const b = document.createElement('button');
        b.className = 'cat-btn' + (c === activeCat ? ' active' : '');
        b.textContent = c;
        b.onclick = () => { activeCat = c; renderCats(); render(); };
        nav.appendChild(b);
      });
    }

    function render() {
      const q = document.getElementById('q').value.toLowerCase();
      const list = PRODUCTS.filter(p => (activeCat==='Todo' || p.category===activeCat || (activeCat==='Ropa de mujer' && p.category==='Mujer')) && (p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)));
      document.getElementById('grid').innerHTML = list.map(p => {
        const imgUrl = p.images && p.images[0] ? safeImg(p.images[0]) : '';
        return '<div class="card" onclick="openPdp(\\''+esc(p.id)+'\\')">' +
          '<div class="thumb">' +
            (imgUrl ? '<img src="'+imgUrl+'" alt="'+esc(p.name)+'" />' : '<span>'+esc(p.subcategory)+'</span>') +
            '<span class="badge">-'+Number(p.discount)+'%</span>' +
          '</div>' +
          '<div class="title">'+esc(p.name)+'</div>' +
          '<div class="price-row"><span class="price">$'+Number(p.price)+'</span><span class="old">$'+Number(p.oldPrice)+'</span></div>' +
          '<div class="meta">★ '+Number(p.rating)+' · '+esc(p.soldLabel)+'</div>' +
        '</div>';
      }).join('');
    }

    function openPdp(id) {
      const p = PRODUCTS.find(x => x.id === id);
      if (!p) return;
      document.getElementById('pdpBody').innerHTML =
        '<h2 style="margin-bottom:8px">'+esc(p.name)+'</h2>' +
        '<p style="color:#e60023;font-size:22px;font-weight:800">$'+Number(p.price)+' MXN <span style="color:#a1a1aa;font-size:14px;text-decoration:line-through">$'+Number(p.oldPrice)+'</span></p>' +
        '<p style="margin:12px 0;color:#52525b;font-size:14px">'+esc(p.description)+'</p>' +
        '<p style="font-size:13px;font-weight:700;margin-bottom:6px">Tallas: '+esc(p.sizes.join(', '))+'</p>' +
        '<div style="display:flex;gap:8px;margin-top:16px">' +
          '<button class="btn" onclick="addCart(\\''+esc(p.id)+'\\')">Agregar al carrito</button>' +
          '<button class="btn" style="background:#e4e4e7;color:#111" onclick="document.getElementById(\\'pdp\\').classList.remove(\\'open\\')">Cerrar</button>' +
        '</div>';
      document.getElementById('pdp').classList.add('open');
    }

    function addCart(id) {
      const p = PRODUCTS.find(x => x.id === id);
      if (!p) return;
      cart.push({ id: p.id, name: p.name, price: p.price });
      document.getElementById('cartCount').textContent = String(cart.length);
      document.getElementById('pdp').classList.remove('open');
      openCart();
    }

    function openCart() {
      const sub = cart.reduce((s, i) => s + i.price, 0);
      const ship = sub === 0 ? 0 : (sub >= 1500 ? 0 : 149);
      document.getElementById('cartBody').innerHTML =
        '<h2>Tu Bolsa REYNA G</h2>' +
        (cart.length === 0 ? '<p style="margin:16px 0">Tu bolsa está vacía.</p>' :
          '<ul style="margin:12px 0;padding-left:18px">' + cart.map(i => '<li style="margin:6px 0">'+esc(i.name)+' — $'+Number(i.price)+'</li>').join('') + '</ul>' +
          '<p>Subtotal: $'+sub+' MXN</p>' +
          '<p>Envío: '+(ship===0?'GRATIS':'$'+ship+' MXN')+'</p>' +
          '<p style="font-size:18px;font-weight:800;margin-top:8px">Total: $'+(sub+ship)+' MXN</p>') +
        '<button class="btn" style="margin-top:16px" onclick="document.getElementById(\\'cartModal\\').classList.remove(\\'open\\')">Cerrar</button>';
      document.getElementById('cartModal').classList.add('open');
    }

    renderCats();
    render();
  </script>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'reyna-g-tienda.html';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
