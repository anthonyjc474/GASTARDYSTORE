// CONFIGURACIÓN DE SUPABASE
const SUPABASE_URL = 'https://optttbrpgqlwfybzlgnd.supabase.co';
const SUPABASE_KEY = 'sb_publishable_Jak7upcLtGE1xgvSntK1XA_r2ZRp0Rd'; 
const _supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let inventario = [], carrito = [];
const CLAVE_SECRETA = "27238524ac"; 

const categorias = {
    dama: ["franelas", "vestidos", "pantalones", "ropa interior", "carteras", "accesorios"],
    caballero: ["camisas", "pantalones", "short", "sueter", "boxer", "perfumes", "medias"],
    usado: ["ropa dama", "ropa caballero", "accesorios"]
};

// 1. INICIALIZACIÓN
async function iniciarApp() {
    generarMenus();
    const { data } = await _supabase.from('productos').select('*').order('created_at', { ascending: false });
    if (data) inventario = data;
}
iniciarApp();

// 2. GENERACIÓN DE MENÚS
function generarMenus() {
    ['dama', 'caballero', 'usado'].forEach(sec => {
        const drop = document.getElementById(`drop-${sec}`);
        if(drop) {
            drop.innerHTML = categorias[sec].map(cat => 
                `<button onclick="seleccionarYBloquear('${cat}', '${sec}', this)">${cat.toUpperCase()}</button>`
            ).join('');
        }
    });
}

// 3. FUNCIÓN DE BLOQUEO PERMANENTE (SOLUCIÓN AL BUGEO)
window.seleccionarYBloquear = (cat, sec, elemento) => {
    window.filtrar(cat, sec);
    elemento.blur();

    const menuDesplegable = elemento.closest('.dropdown-content');
    if (menuDesplegable) {
        // Bloqueo total inmediato
        menuDesplegable.style.setProperty('display', 'none', 'important');
        menuDesplegable.style.pointerEvents = 'none'; // Evita el "fantasma" del clic

        const desbloquear = () => {
            // Esperamos 300ms para que el móvil procese el fin del toque actual
            setTimeout(() => {
                menuDesplegable.style.removeProperty('display');
                menuDesplegable.style.pointerEvents = 'auto';
            }, 300);
            
            document.removeEventListener('click', desbloquear);
            document.removeEventListener('touchstart', desbloquear);
        };
        
        // Activamos la escucha para cuando el usuario toque CUALQUIER otra parte
        setTimeout(() => {
            document.addEventListener('click', desbloquear);
            document.addEventListener('touchstart', desbloquear);
        }, 100);
    }
};

// 4. FILTRADO DE PRODUCTOS
window.filtrar = (cat, sec) => {
    sessionStorage.setItem('ultimaCat', cat);
    sessionStorage.setItem('ultimaSec', sec);

    document.getElementById('portada-inicio').classList.add('hidden');
    document.getElementById('vista-productos').classList.remove('hidden');
    document.getElementById('titulo-categoria').innerText = cat.toUpperCase();
    
    const app = document.getElementById('app');
    const filtrados = inventario.filter(p => p.cat === cat && p.seccion === sec);
    const esAdmin = sessionStorage.getItem('gastardyAdmin') === 'true';
    
    app.innerHTML = filtrados.map(p => `
        <div class="product-card">
            ${esAdmin ? `<button class="btn-delete-admin" onclick="eliminarProducto(${p.id})" style="position:absolute; top:5px; right:5px; background:rgba(255,0,0,0.8); color:white; border:none; border-radius:50%; width:25px; height:25px; z-index:10; cursor:pointer;">✕</button>` : ''}
            <img src="${p.img}" loading="lazy" class="product-img-v2" onclick="ampliarImagen('${p.img}', '${p.nombre}', '${p.precio}', ${p.id})">
            <div class="product-info">
                <h4>${p.nombre}</h4>
                <span class="talla-tag">${p.talla ? 'Talla: ' + p.talla : ''}</span>
                <span class="price-tag">$${p.precio}</span>
                <button class="btn-add-inline" onclick="agregarAlCarrito(${p.id})">COMPRAR</button>
            </div>
        </div>`).join('') || `<p style="grid-column:1/-1;text-align:center;padding:50px;color:#444;">Sin stock.</p>`;
};

// 5. ELIMINACIÓN DE PRODUCTO
window.eliminarProducto = async (id) => { 
    if(confirm("¿Seguro que quieres borrar esta prenda?")) { 
        const { error } = await _supabase.from('productos').delete().eq('id', id); 
        if(error) alert("Error: " + error.message);
        else {
            inventario = inventario.filter(p => p.id !== id);
            window.filtrar(sessionStorage.getItem('ultimaCat'), sessionStorage.getItem('ultimaSec'));
            alert("Prenda eliminada.");
        }
    }
};

// 6. ADMINISTRACIÓN Y LOGIN
window.verificarClaveAdmin = () => {
    if(document.getElementById('admin-password-input').value === CLAVE_SECRETA) {
        sessionStorage.setItem('gastardyAdmin', 'true');
        document.getElementById('admin-login-section').classList.add('hidden');
        document.getElementById('admin-form-section').classList.remove('hidden');
        actualizarOpcionesCategoria();
        
        const c = sessionStorage.getItem('ultimaCat');
        const s = sessionStorage.getItem('ultimaSec');
        if(c) window.filtrar(c, s);
    } else alert("Clave incorrecta");
};

// 7. GUARDAR PRODUCTO
window.guardarProducto = () => {
    const n = document.getElementById('admin-nombre').value, 
          p = document.getElementById('admin-precio').value, 
          s = document.getElementById('admin-seccion').value, 
          c = document.getElementById('admin-cat-select').value, 
          f = document.getElementById('admin-foto').files[0], 
          t = document.getElementById('admin-talla').value;

    if(!n || !p || !f) return alert("Faltan datos");

    const reader = new FileReader();
    reader.readAsDataURL(f);
    reader.onload = (event) => {
        const img = new Image();
        img.src = event.target.result;
        img.onload = async () => {
            const canvas = document.createElement('canvas');
            const MAX_WIDTH = 800;
            let width = img.width, height = img.height;
            if (width > MAX_WIDTH) { height *= MAX_WIDTH / width; width = MAX_WIDTH; }
            canvas.width = width; canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);
            const dataUrlComprimida = canvas.toDataURL('image/jpeg', 0.7);

            const { error } = await _supabase.from('productos').insert([{ 
                nombre: n, precio: parseFloat(p), talla: t, seccion: s, cat: c, img: dataUrlComprimida 
            }]);
            if(error) alert("Error: " + error.message);
            else { alert("¡Prenda subida!"); location.reload(); }
        };
    };
};

// 8. FUNCIONES DE VENTA Y CARRITO
window.ampliarImagen = (src, nom, pre, id) => {
    const modalImg = document.getElementById('img-ampliada');
    const infoPanel = document.getElementById('info-prenda-detalle');
    modalImg.src = src;
    const p = inventario.find(item => item.id == id);
    const tallaTexto = p && p.talla ? `<p style="color:#888; font-size:0.7rem; margin-bottom:10px;">Talla: ${p.talla}</p>` : '';

    infoPanel.innerHTML = `
        <h3 style="color:white; margin-bottom:5px; font-size:0.8rem;">${nom.toUpperCase()} - $${pre}</h3>
        ${tallaTexto}
        <button class="btn-modal-action btn-add-cart-modal" onclick="agregarAlCarrito(${id}); cerrarModal();">🛒 Añadir al Carrito</button>
        <button class="btn-modal-action btn-buy-now-modal" onclick="comprarDirecto('${nom}', '${pre}')">📱 WhatsApp</button>
    `;
    document.getElementById('modal-foto').style.display = "flex";
};

window.comprarDirecto = (nombre, precio) => {
    const msj = `¡Hola Gastardy Store! Me interesa comprar:\n- ${nombre} ($${precio})`;
    window.open(`https://wa.me/584269210039?text=${encodeURIComponent(msj)}`, '_blank');
};

window.agregarAlCarrito = (id) => {
    const p = inventario.find(prod => prod.id == id);
    if(p) { carrito.push({...p}); actualizarCarrito(); }
};

function actualizarCarrito() {
    const container = document.getElementById('cart-items-container');
    document.getElementById('cart-count').innerText = carrito.length;
    let total = 0;
    container.innerHTML = carrito.map((item, index) => {
        total += parseFloat(item.precio);
        return `<div style="display:flex;align-items:center;gap:10px;padding:8px;border-bottom:1px solid #111;">
            <img src="${item.img}" style="width:35px;height:35px;object-fit:cover;border-radius:4px;">
            <div style="flex:1;"><h4 style="font-size:0.6rem;color:white;">${item.nombre}</h4><span style="color:var(--gold);">$${item.precio}</span></div>
            <button onclick="eliminarDelCarrito(${index})" style="background:none;border:none;color:red;">✕</button>
        </div>`;
    }).join('');
    document.getElementById('cart-total').innerText = `$${total.toFixed(2)}`;
}

window.enviarPedidoWhatsapp = () => {
    if(carrito.length === 0) return alert("El carrito está vacío");
    let total = 0, msj = "¡Hola Gastardy Store! Mi pedido es:\n\n";
    carrito.forEach((item, i) => { msj += `${i+1}. ${item.nombre} - $${item.precio}\n`; total += parseFloat(item.precio); });
    msj += `\n*Total: $${total.toFixed(2)}*`;
    window.open(`https://wa.me/584269210039?text=${encodeURIComponent(msj)}`, '_blank');
};

// 9. UTILIDADES
window.actualizarOpcionesCategoria = () => {
    const s = document.getElementById('admin-seccion').value;
    document.getElementById('admin-cat-select').innerHTML = categorias[s].map(c => `<option value="${c}">${c.toUpperCase()}</option>`).join('');
};
window.abrirPanelAdmin = () => {
    document.getElementById('modal-admin').style.display = "flex";
    if(sessionStorage.getItem('gastardyAdmin') === 'true') {
        document.getElementById('admin-login-section').classList.add('hidden');
        document.getElementById('admin-form-section').classList.remove('hidden');
        actualizarOpcionesCategoria();
    }
};
window.cerrarPanelAdmin = () => document.getElementById('modal-admin').style.display = "none";
window.eliminarDelCarrito = (i) => { carrito.splice(i,1); actualizarCarrito(); };
window.cerrarModal = () => document.getElementById('modal-foto').style.display = "none";
window.toggleCart = () => document.getElementById('cart-panel').classList.toggle('active');
window.compartirWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent("¡Mira GASTARDY STORE! 🔥\n" + window.location.href)}`, '_blank');
};