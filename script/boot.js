// Secuencia de arranque: muestra los mensajes del destino y luego abre la página
// (necesita sonido.js)

const MENSAJES = {
    index: [
        '> INICIALIZANDO POSEIDON NETOS v4.02...',
        '> CONECTANDO CON EL SILO DE ACCESO CENTRAL...',
        '> ESTABLECIENDO ENLACE SATELITAL SEGURO...',
        '> CARGANDO INTERFAZ GRÁFICA DE LA TERMINAL...',
        '> REDIRECCIONANDO AL PANEL PRINCIPAL DEL ENCLAVE_'
    ],
    login: [
        '> INICIANDO PROTOCOLO DE SEGURIDAD DE RED...',
        '> ENCRIPTANDO CANALES DE ENTRADA ALFA-6...',
        '> ESCANEANDO FIRMAS BIOMÉTRICAS EN LA TERMINAL...',
        '> PROTEGIENDO ACCESO CONTRA INTRUSOS EXTERNOS...',
        '> REDIRECCIONANDO AL FORMULARIO DE LOGEO MILITAR_'
    ],
    articulos: [
        '> ACCEDIENDO A LOS ARCHIVOS CLASIFICADOS...',
        '> DESCIFRANDO ENTRADAS DE DIARIO DEL COMANDO...',
        '> EXTRAYENDO INFORMACIÓN ESTRATÉGICA MILITAR...',
        '> ACTUALIZANDO BASE DE DATOS DE LA RED MARIPOSA...',
        '> ABRIENDO SECCIÓN DE REPORTES Y ARTÍCULOS_'
    ],
    galeria: [
        '> CARGANDO MÓDULOS DE RECONOCIMIENTO VISUAL...',
        '> SINCRONIZANDO CÁMARAS PERIMETRALES DEL BÚNKER...',
        '> PROCESANDO PLANOS TÉCNICOS Y RECONOCIMIENTO...',
        '> DEPURANDO IMÁGENES DE SATÉLITE EN ALTA RESOLUCIÓN...',
        '> ABRIENDO BANCO DE ARCHIVOS MULTIMEDIA DESTACADOS_'
    ],
    silo: [
        '> CONECTANDO CON LOS SISTEMAS DE IGNICIÓN...',
        '> ABRIENDO COMPUERTAS HIDRÁULICAS DEL SILO OMEGA...',
        '> CARGANDO TELEMETRÍA DEL MAPA TÁCTICO MUNDIAL...',
        '> SINCRONIZANDO DIRECTRICES DE REPRESALIA DEFCON 1...',
        '> ACCESO AUTORIZADO AL PANEL DE LANZAMIENTO BALÍSTICO_'
    ],
    sector7: [
        '> NIVEL 5...',
        '> ESTE SECTOR NO FIGURA EN LOS PLANOS...',
        '> CONTANDO PERSONAL: 8... 9... 9...',
        '> LA PUERTA YA ESTABA ABIERTA_'
    ]
};

// El arranque completo solo sale la primera vez; después va mucho más rápido
const PRIMERA_VEZ = !sessionStorage.getItem('arranque_visto');
sessionStorage.setItem('arranque_visto', 'true');
Marca.visita();

function leerDestino() {
    const pedido = new URLSearchParams(window.location.search).get('destino');

    // Solo se aceptan páginas de la lista: así nadie puede usar el enlace
    // para mandar al visitante a otro sitio
    if (!Object.hasOwn(MENSAJES, pedido)) return 'index';

    // Al silo solo se entra después de iniciar sesión
    if (pedido === 'silo' && !sessionStorage.getItem('sesion_iniciada')) return 'login';

    // El Sector 7 se abre desde la radio de la galería
    if (pedido === 'sector7' && !sessionStorage.getItem('sector7_abierto')) return 'index';

    return pedido;
}

const destino = leerDestino();
const PAUSA_ENTRE_LINEAS = PRIMERA_VEZ || destino === 'sector7' ? 450 : 130;   // milisegundos
let terminado = false;
let haySonido = false;

function abrirDestino() {
    if (terminado) return;
    terminado = true;
    sessionStorage.setItem(`boot_${destino}`, 'true');

    // replace() quita el arranque del historial: "Atrás" vuelve a la página anterior
    window.location.replace(`${destino}.html`);
}

const contenedor = document.getElementById('boot-content');
const lineas = MENSAJES[destino];

lineas.forEach((texto, i) => {
    const linea = document.createElement('p');
    linea.className = 'boot-line';
    linea.textContent = texto;
    if (i === lineas.length - 1) linea.classList.add('blink');
    contenedor.append(linea);
    setTimeout(() => {
        linea.style.opacity = '1';
        if (haySonido) Sonido.teclear();
    }, i * PAUSA_ENTRE_LINEAS);
});

const DURACION = lineas.length * PAUSA_ENTRE_LINEAS + (PRIMERA_VEZ ? 700 : 350);
setTimeout(() => { if (haySonido) Sonido.apagarCrt(); }, DURACION - 230);
setTimeout(abrirDestino, DURACION);

Sonido.permitido().then((permitido) => {
    haySonido = permitido;
    if (permitido) Sonido.encenderCrt(DURACION / 1000);
});

// Se puede saltar con cualquier tecla o clic
document.addEventListener('keydown', abrirDestino);
document.addEventListener('pointerdown', abrirDestino);
