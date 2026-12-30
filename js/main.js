/* Datos que cambian con cada cliente */
const CONFIG = {
  negocio: 'Candeal',
  whatsapp: '', // Con prefijo y sin espacios, p. ej. '34XXXXXXXXX'. Vacío = modo demostración.
  diaCerrado: 1, // 0 domingo, 1 lunes...
  horas: ['8:00', '9:00', '10:00', '11:00', '12:00', '13:00'],
  horasTarde: ['17:00', '18:00', '19:00'], // No se ofrecen en domingo
};

document.documentElement.classList.add('js');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const euros = (n) => n.toFixed(2).replace('.', ',') + ' €';

/* Menú móvil */
const abrir = $('.nav-abrir');
const menu = $('#menu');
const ponerMenu = (abierto) => {
  menu.classList.toggle('abierto', abierto);
  abrir.setAttribute('aria-expanded', abierto);
  abrir.textContent = abierto ? 'Cerrar' : 'Menú';
};
abrir.addEventListener('click', () => ponerMenu(!menu.classList.contains('abierto')));
menu.addEventListener('click', (e) => e.target.closest('a') && ponerMenu(false));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && menu.classList.contains('abierto')) { ponerMenu(false); abrir.focus(); }
});

/* Marquesina */
const pausa = $('.marquesina-pausa');
pausa.addEventListener('click', () => {
  const parada = $('.marquesina').classList.toggle('en-pausa');
  pausa.setAttribute('aria-pressed', parada);
});

/* Foto de cada hornada: cambia al pasar por su fila */
const verFoto = (h) => $$('[data-foto]').forEach((i) => i.classList.toggle('visible', i.dataset.foto === h));
verFoto('07:00');
$$('.horario li').forEach((f) => f.addEventListener('pointerenter', () => verFoto(f.dataset.hora)));
$('.horario').addEventListener('pointerleave', () => verFoto(($('.horario .activa') || $('.horario li')).dataset.hora));

/* Próxima hornada y horario de hoy */
function marcarHoy(ahora = new Date()) {
  const dia = ahora.getDay();
  const minutos = ahora.getHours() * 60 + ahora.getMinutes();
  $$('[data-dias]').forEach((f) => f.classList.toggle('hoy', f.dataset.dias.split(' ').includes(String(dia))));

  const filas = $$('.horario li');
  filas.forEach((f) => f.classList.remove('activa'));
  const estado = $('#estado');
  if (dia === CONFIG.diaCerrado) {
    estado.textContent = 'Hoy el horno descansa. Mañana volvemos a las 7:00.';
    return;
  }
  const proxima = filas.find((f) => {
    const [h, m] = f.dataset.hora.split(':').map(Number);
    return h * 60 + m > minutos && !(dia === 0 && 'noDomingo' in f.dataset);
  });
  if (!proxima) {
    const cierraManana = (dia + 1) % 7 === CONFIG.diaCerrado;
    estado.textContent = `Por hoy ya está todo horneado. ${cierraManana ? 'Volvemos pasado mañana' : 'Mañana volvemos'} a las 7:00.`;
    return;
  }
  proxima.classList.add('activa');
  if (!$('.horario li:hover')) verFoto(proxima.dataset.hora);
  estado.textContent = `Próxima hornada de hoy: ${$('h3', proxima).textContent.toLowerCase()}, a las ${$('time', proxima).textContent}.`;
}
marcarHoy();
setInterval(() => marcarHoy(), 60000);

/* Encargos: la lista sale del catálogo, así los precios se cambian en un solo sitio */
const productos = $$('[data-producto]').map((el) => ({
  el,
  nombre: $('[data-nombre]', el).textContent,
  precio: parseFloat($('[data-precio]', el).textContent.replace(',', '.')),
  cantidad: 0,
}));

const total = () => productos.reduce((s, p) => s + p.precio * p.cantidad, 0);

$('#lista-encargo').append(...productos.map((p) => {
  const li = document.createElement('li');
  li.innerHTML = `<span></span><span class="precio">${euros(p.precio)}</span>
    <div class="cantidad"><button type="button" disabled>−</button><span aria-live="polite">0</span><button type="button">+</button></div>`;
  li.firstElementChild.textContent = p.nombre;
  const [menos, mas] = $$('button', li);
  menos.setAttribute('aria-label', `Quitar ${p.nombre}`);
  mas.setAttribute('aria-label', `Añadir ${p.nombre}`);
  const cambiar = (n) => {
    p.cantidad = Math.min(50, Math.max(0, p.cantidad + n));
    $('.cantidad span', li).textContent = p.cantidad;
    if (p.cantidad === 0 && document.activeElement === menos) mas.focus();
    menos.disabled = p.cantidad === 0;
    $('#total').textContent = euros(total());
    const piezas = productos.reduce((s, x) => s + x.cantidad, 0);
    $('.cuenta').textContent = ` (${piezas})`;
    $('.cuenta').hidden = piezas === 0;
    if (p.boton) p.boton.textContent = p.cantidad ? `En tu encargo: ${p.cantidad}. Añadir otra` : 'Añadir al encargo';
  };
  menos.addEventListener('click', () => cambiar(-1));
  mas.addEventListener('click', () => cambiar(1));
  if (p.el.matches('.pieza')) {
    const titulo = $('h3', p.el);
    titulo.id = `pieza-${productos.indexOf(p)}`;
    p.boton = document.createElement('button');
    p.boton.type = 'button';
    p.boton.className = 'pieza-anadir';
    p.boton.textContent = 'Añadir al encargo';
    p.boton.setAttribute('aria-describedby', titulo.id);
    p.boton.addEventListener('click', () => cambiar(1));
    $('.pieza-texto', p.el).append(p.boton);
  }
  return li;
}));

const form = $('#form-encargo');
const { nombre, dia, hora } = form.elements;
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const manana = new Date();
manana.setDate(manana.getDate() + 1);
dia.min = iso(manana);

const fechaElegida = () => (dia.value ? new Date(`${dia.value}T12:00`) : null);
function ponerHoras() {
  const f = fechaElegida();
  const previa = hora.value;
  const horas = f && f.getDay() === 0 ? CONFIG.horas : [...CONFIG.horas, ...CONFIG.horasTarde];
  hora.replaceChildren(...horas.map((h) => new Option(h, h)));
  if (horas.includes(previa)) hora.value = previa;
}
ponerHoras();
dia.addEventListener('change', ponerHoras);

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const elegidos = productos.filter((p) => p.cantidad);
  const fecha = fechaElegida();
  let fallo = null;
  if (!elegidos.length) fallo = ['Añade al menos una pieza al encargo.', $('#lista-encargo button:not(:disabled)')];
  else if (!nombre.value.trim()) fallo = ['Escribe a nombre de quién lo guardamos.', nombre];
  else if (!fecha || dia.value < dia.min) fallo = ['Elige un día de recogida, a partir de mañana.', dia];
  else if (fecha.getDay() === CONFIG.diaCerrado) fallo = ['Los lunes cerramos. Elige otro día.', dia];

  [nombre, dia].forEach((c) => c.removeAttribute('aria-invalid'));
  $('#error').textContent = fallo ? fallo[0] : '';
  $('#resumen').hidden = true;
  if (fallo) {
    if (fallo[1] === nombre || fallo[1] === dia) fallo[1].setAttribute('aria-invalid', 'true');
    fallo[1].focus();
    return;
  }

  const texto = [
    `Hola, ${CONFIG.negocio}. Quiero hacer un encargo:`,
    ...elegidos.map((p) => `${p.cantidad} x ${p.nombre}`),
    `Recogida: ${fecha.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}, ${hora.value}`,
    `Nombre: ${nombre.value.trim()}`,
    `Total aproximado: ${euros(total())}`,
  ].join('\n');

  if (CONFIG.whatsapp) {
    window.open(`https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
    return;
  }
  $('#resumen-aviso').textContent = 'Web de muestra: no se ha enviado nada. Este es el mensaje que recibiría la panadería.';
  $('#resumen-texto').textContent = texto;
  $('#resumen').hidden = false;
  $('#resumen').focus();
});
