// Menú hamburguesa para celulares (necesita sonido.js)

const barraMenu = document.querySelector('nav');
const botonMenu = barraMenu.querySelector('.menu-boton');

function menuAbierto() {
    return barraMenu.classList.contains('abierto');
}

function cambiarMenu(abierto) {
    if (abierto === menuAbierto()) return;
    barraMenu.classList.toggle('abierto', abierto);
    botonMenu.setAttribute('aria-expanded', abierto);
    botonMenu.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
}

botonMenu.addEventListener('click', () => {
    Sonido.pitido();
    cambiarMenu(!menuAbierto());
});

// Se cierra al tocar fuera, con Escape o al pasar a una pantalla grande
document.addEventListener('pointerdown', (evento) => {
    if (!barraMenu.contains(evento.target)) cambiarMenu(false);
});
document.addEventListener('keydown', (evento) => {
    if (evento.key === 'Escape' && menuAbierto()) {
        cambiarMenu(false);
        botonMenu.focus();
    }
});
window.matchMedia('(min-width: 701px)').addEventListener('change', () => cambiarMenu(false));
