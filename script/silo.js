// Silo Omega: mapa mundial táctico y simulación de lanzamiento.
// Necesita mapa.js (costas y fronteras), sonido.js, ventana.js, humo.js,
// despegue.js, mundo.js, rendimiento.js, paises.js y ciudades.js.

const ROJO = '247, 31, 31';
const SILO = { lon: -123.5, lat: 36.5 };      // plataforma Poseidón, frente a California
const LATITUD_NORTE = 83;
const LATITUD_SUR = -57;
const RADIO_TIERRA = 6371;                    // km
const SEGUNDOS_CUENTA_ATRAS = 5;
const TAMANO_IMPACTO = { 100: 34, 1000: 52, 50000: 80 };       // píxeles según los kilotones
const RAD = Math.PI / 180;

// Nombres de ficción para la zona más cercana al objetivo: [nombre, longitud, latitud]
const SECTORES = [
    ['ÁRTICO', -40, 78], ['BOREAL OESTE', -110, 60], ['YERMO CAPITAL', -85, 40],
    ['CARIBE', -75, 18], ['ANDINO', -72, -14], ['AMAZONAS', -55, -6], ['CONO SUR', -65, -38],
    ['ATLÁNTICO NORTE', -40, 38], ['ATLÁNTICO SUR', -15, -25], ['EUROPA', 12, 49],
    ['SAHARA', 10, 22], ['ÁFRICA AUSTRAL', 24, -18], ['ORIENTE MEDIO', 45, 29],
    ['ESTEPA CENTRAL', 70, 52], ['SIBERIA', 110, 63], ['ÍNDICO', 78, -18],
    ['SUBCONTINENTE', 78, 22], ['ASIA ORIENTAL', 108, 35], ['INSULAR', 118, -2],
    ['AUSTRAL', 134, -26], ['PACÍFICO NORTE', -165, 35], ['PACÍFICO SUR', -140, -25],
    ['PACÍFICO OESTE', 155, 20]
];

const mapa = document.getElementById('canvasMapa');
const ctx = mapa.getContext('2d');
const contenedor = document.querySelector('.contenedor-tactico');
const desplazamiento = document.querySelector('.desplazamiento-mapa');
const cuentaAtras = document.getElementById('cuentaAtras');
const btnLanzar = document.getElementById('btnLanzar');
const defcon = document.querySelectorAll('.defcon span');
const datos = Object.fromEntries(
    ['pais', 'coordenadas', 'sector', 'distancia', 'vuelo', 'estado'].map((id) => [id, document.getElementById(id)])
);

const fondo = document.createElement('canvas');   // mapa ya dibujado, para no repetirlo en cada cuadro
const trazosDePais = new Map();
let ancho = 0;
let alto = 0;

let mira = null;        // posición del puntero { lon, lat }
let objetivo = null;    // punto elegido { lon, lat, momento }
let fase = 'apuntar';   // apuntar | cuenta | vuelo | impacto
let misiles = [];
let impactos = [];
let posicionMapa = 0;   // desplazamiento horizontal del mapa en celulares


// Proyección de Miller: convierte grados en píxeles y al revés
// ---------------------------------------------------------------------------

const miller = (lat) => 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * lat * RAD));
const ARRIBA = miller(LATITUD_NORTE);
const ABAJO = miller(LATITUD_SUR);

function aPixel(lon, lat) {
    return {
        x: ((lon + 180) / 360) * ancho,
        y: ((ARRIBA - miller(lat)) / (ARRIBA - ABAJO)) * alto
    };
}

function aGrados(x, y) {
    const valor = ARRIBA - (y / alto) * (ARRIBA - ABAJO);
    return {
        lon: (x / ancho) * 360 - 180,
        lat: (Math.atan(Math.exp(valor / 1.25)) - Math.PI / 4) / 0.4 / RAD
    };
}


// Rutas sobre la esfera (círculo máximo)
// ---------------------------------------------------------------------------

function aVector({ lon, lat }) {
    return [
        Math.cos(lat * RAD) * Math.cos(lon * RAD),
        Math.cos(lat * RAD) * Math.sin(lon * RAD),
        Math.sin(lat * RAD)
    ];
}

function anguloEntre(a, b) {
    const [u, v] = [aVector(a), aVector(b)];
    return Math.acos(Math.min(1, Math.max(-1, u[0] * v[0] + u[1] * v[1] + u[2] * v[2])));
}

function puntoEnRuta(a, b, avance) {
    const angulo = anguloEntre(a, b) || 1e-6;
    const [u, v] = [aVector(a), aVector(b)];
    const pesoA = Math.sin((1 - avance) * angulo) / Math.sin(angulo);
    const pesoB = Math.sin(avance * angulo) / Math.sin(angulo);
    const [x, y, z] = u.map((valor, i) => pesoA * valor + pesoB * v[i]);
    return { lon: Math.atan2(y, x) / RAD, lat: Math.atan2(z, Math.hypot(x, y)) / RAD };
}


// Mapa de fondo
// ---------------------------------------------------------------------------

function trazar(lineas, cerrar) {
    const trazo = new Path2D();
    lineas.forEach((linea) => {
        for (let i = 0; i < linea.length; i += 2) {
            const { x, y } = aPixel(linea[i], linea[i + 1]);
            if (i === 0) trazo.moveTo(x, y);
            else trazo.lineTo(x, y);
        }
        if (cerrar) trazo.closePath();
    });
    return trazo;
}

function dibujarFondo(escala) {
    fondo.width = mapa.width;
    fondo.height = mapa.height;
    const f = fondo.getContext('2d');
    f.scale(escala, escala);

    // Océano
    const oceano = f.createRadialGradient(ancho / 2, alto / 2, 0, ancho / 2, alto / 2, ancho * 0.6);
    oceano.addColorStop(0, '#1a0505');
    oceano.addColorStop(1, '#050203');
    f.fillStyle = oceano;
    f.fillRect(0, 0, ancho, alto);

    // Paralelos y meridianos
    f.lineWidth = 1;
    f.font = '10px Courier New';
    for (let lon = -180; lon <= 180; lon += 15) {
        const { x } = aPixel(lon, 0);
        f.strokeStyle = `rgba(${ROJO}, ${lon % 45 === 0 ? 0.2 : 0.08})`;
        f.beginPath(); f.moveTo(x, 0); f.lineTo(x, alto); f.stroke();
    }
    for (let lat = -45; lat <= 75; lat += 15) {
        const { y } = aPixel(0, lat);
        f.strokeStyle = `rgba(${ROJO}, ${lat === 0 ? 0.35 : 0.1})`;
        f.beginPath(); f.moveTo(0, y); f.lineTo(ancho, y); f.stroke();
        f.fillStyle = `rgba(${ROJO}, 0.45)`;
        f.fillText(`${Math.abs(lat)}°${lat > 0 ? 'N' : lat < 0 ? 'S' : ''}`, 5, y - 4);
    }

    // Tierra: relleno, trama de puntos y costa con brillo
    const trazoTierra = trazar(COSTAS, true);
    trazosDePais.clear();
    const relleno = f.createLinearGradient(0, 0, 0, alto);
    relleno.addColorStop(0, '#5c0f0f');
    relleno.addColorStop(1, '#2e0707');
    f.fillStyle = relleno;
    f.fill(trazoTierra);

    f.save();
    f.clip(trazoTierra);
    f.fillStyle = `rgba(${ROJO}, 0.38)`;
    for (let y = 0; y < alto; y += 5) {
        for (let x = (y / 5) % 2 ? 2.5 : 0; x < ancho; x += 5) f.fillRect(x, y, 1.4, 1.4);
    }
    f.restore();

    f.strokeStyle = `rgba(${ROJO}, 0.3)`;
    f.stroke(trazar(FRONTERAS, false));
    f.strokeStyle = '#ff4a3d';
    f.lineWidth = 1.2;
    f.shadowColor = '#f71f1f';
    f.shadowBlur = 9;
    f.stroke(trazoTierra);
    f.shadowBlur = 0;

    Mundo.leer().forEach((lanzamiento) => dibujarCicatriz(f, lanzamiento));

    // Bordes oscuros
    const borde = f.createRadialGradient(ancho / 2, alto / 2, alto * 0.45, ancho / 2, alto / 2, ancho * 0.58);
    borde.addColorStop(0, 'rgba(0, 0, 0, 0)');
    borde.addColorStop(1, 'rgba(0, 0, 0, 0.75)');
    f.fillStyle = borde;
    f.fillRect(0, 0, ancho, alto);
}

// Zona arrasada por un lanzamiento anterior
function dibujarCicatriz(f, { lon, lat, potencia }) {
    const { x, y } = aPixel(lon, lat);
    const radio = (TAMANO_IMPACTO[potencia] ?? 52) * 0.8;
    const quemado = f.createRadialGradient(x, y, 0, x, y, radio);
    quemado.addColorStop(0, 'rgba(255, 120, 40, 0.85)');
    quemado.addColorStop(0.14, 'rgba(120, 20, 6, 0.95)');
    quemado.addColorStop(0.6, 'rgba(4, 1, 1, 0.92)');
    quemado.addColorStop(1, 'rgba(4, 1, 1, 0)');
    f.fillStyle = quemado;
    f.beginPath(); f.arc(x, y, radio, 0, Math.PI * 2); f.fill();

    f.strokeStyle = `rgba(${ROJO}, 0.7)`;
    f.lineWidth = 1;
    f.setLineDash([3, 5]);
    f.beginPath(); f.arc(x, y, radio * 0.85, 0, Math.PI * 2); f.stroke();
    f.setLineDash([]);
}

function ajustarTamano() {
    const escala = Rendimiento.escala(1.5, 0.85);
    ancho = mapa.offsetWidth;
    alto = mapa.offsetHeight;
    mapa.width = ancho * escala;
    mapa.height = alto * escala;
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    dibujarFondo(escala);
}


// Datos del panel
// ---------------------------------------------------------------------------

function textoCoordenadas({ lat, lon }) {
    const parte = (valor, positivo, negativo) =>
        `${Math.abs(valor).toFixed(3)}° ${valor >= 0 ? positivo : negativo}`;
    return `${parte(lat, 'N', 'S')} / ${parte(lon, 'E', 'O')}`;
}

function nombreSector(punto) {
    return SECTORES.reduce((mejor, [nombre, lon, lat]) => {
        const lejania = anguloEntre(punto, { lon, lat });
        return lejania < mejor.lejania ? { nombre, lejania } : mejor;
    }, { nombre: '', lejania: Infinity }).nombre;
}

function nombrePais(punto) {
    return paisEn(punto)?.nombre.toUpperCase() ?? 'AGUAS INTERNACIONALES';
}

// Contorno de un país en píxeles. Se guarda para no calcularlo en cada cuadro
function trazoDePais(pais) {
    if (!pais) return null;
    if (!trazosDePais.has(pais)) trazosDePais.set(pais, trazar(pais.contornos, true));
    return trazosDePais.get(pais);
}

function resaltarPais(pais, relleno, borde) {
    const trazo = trazoDePais(pais);
    if (!trazo) return;
    ctx.fillStyle = relleno;
    ctx.fill(trazo, 'evenodd');
    ctx.strokeStyle = borde;
    ctx.lineWidth = 1.5;
    ctx.stroke(trazo);
}

// Rótulo con fondo, siempre dentro del mapa
function rotular(texto, x, y) {
    ctx.font = 'bold 13px Courier New';
    const largo = ctx.measureText(texto).width + 14;
    const izquierda = Math.min(ancho - largo - 4, Math.max(4, x + largo + 26 > ancho ? x - largo - 22 : x + 22));
    const arriba = Math.max(4, y - 32);
    ctx.fillStyle = 'rgba(5, 2, 2, 0.85)';
    ctx.fillRect(izquierda, arriba, largo, 20);
    ctx.strokeStyle = '#f71f1f';
    ctx.lineWidth = 1;
    ctx.strokeRect(izquierda, arriba, largo, 20);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(texto, izquierda + 7, arriba + 14);
}

function mostrarDatos(punto) {
    const distancia = anguloEntre(SILO, punto) * RADIO_TIERRA;
    datos.pais.textContent = nombrePais(punto);
    datos.coordenadas.textContent = textoCoordenadas(punto);
    datos.sector.textContent = nombreSector(punto);
    datos.distancia.textContent = `${Math.round(distancia).toLocaleString('es')} km`;
    datos.vuelo.textContent = `${Math.round(6 + distancia / 420)} min`;
}

function ponerDefcon(nivel) {
    defcon.forEach((casilla) => casilla.classList.toggle('activo', Number(casilla.textContent) === nivel));
}

function potenciaElegida() {
    return document.querySelector('input[name="potencia"]:checked').value;
}


// Dibujo de cada cuadro
// ---------------------------------------------------------------------------

function dibujarBarrido(ahora) {
    const x = ((ahora / 9000) % 1) * (ancho + 160);
    const estela = ctx.createLinearGradient(x - 160, 0, x, 0);
    estela.addColorStop(0, `rgba(${ROJO}, 0)`);
    estela.addColorStop(1, `rgba(${ROJO}, 0.22)`);
    ctx.fillStyle = estela;
    ctx.fillRect(x - 160, 0, 160, alto);
}

function dibujarSilo(ahora) {
    const { x, y } = aPixel(SILO.lon, SILO.lat);
    const pulso = (ahora / 1400) % 1;
    ctx.strokeStyle = `rgba(255, 255, 255, ${1 - pulso})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, 4 + pulso * 20, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x + 6, y + 5); ctx.lineTo(x - 6, y + 5); ctx.fill();
    ctx.font = 'bold 11px Courier New';
    ctx.fillText('SILO OMEGA', x - 32, y + 20);
}

function dibujarMira({ lon, lat, pais }) {
    if (pais !== objetivo?.pais) resaltarPais(pais, 'rgba(255, 90, 70, 0.3)', 'rgba(255, 150, 130, 0.9)');
    const { x, y } = aPixel(lon, lat);
    ctx.strokeStyle = `rgba(${ROJO}, 0.55)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, y); ctx.lineTo(x - 20, y); ctx.moveTo(x + 20, y); ctx.lineTo(ancho, y);
    ctx.moveTo(x, 0); ctx.lineTo(x, y - 20); ctx.moveTo(x, y + 20); ctx.lineTo(x, alto);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.stroke();
    rotular(mira.nombre, x, y);
}

function dibujarRuta(desde, hasta, inicio, fin, color, grosor, discontinua = false) {
    ctx.strokeStyle = color;
    ctx.lineWidth = grosor;
    ctx.setLineDash(discontinua ? [5, 6] : []);
    ctx.beginPath();
    let anterior = null;
    for (let i = 0; i <= 80; i++) {
        const punto = puntoEnRuta(desde, hasta, inicio + (fin - inicio) * (i / 80));
        const { x, y } = aPixel(punto.lon, punto.lat);
        // Si la ruta cruza el borde del mapa, el trazo continúa por el otro lado
        if (anterior === null || Math.abs(x - anterior) > ancho / 2) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        anterior = x;
    }
    ctx.stroke();
    ctx.setLineDash([]);
}

function dibujarObjetivo(ahora) {
    if (fase !== 'impacto') resaltarPais(objetivo.pais, 'rgba(255, 255, 255, 0.2)', '#ffffff');
    const { x, y } = aPixel(objetivo.lon, objetivo.lat);
    const cierre = Math.min(1, (ahora - objetivo.momento) / 450);
    const lado = 60 - 42 * cierre;

    if (fase === 'apuntar' || fase === 'cuenta') {
        dibujarRuta(SILO, objetivo, 0, 1, 'rgba(255, 255, 255, 0.45)', 1, true);
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((1 - cierre) * Math.PI / 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([h, v]) => {
        ctx.beginPath();
        ctx.moveTo(h * lado, v * (lado - 9));
        ctx.lineTo(h * lado, v * lado);
        ctx.lineTo(h * (lado - 9), v * lado);
        ctx.stroke();
    });
    ctx.restore();

    if (Math.floor(ahora / 400) % 2) {
        ctx.fillStyle = '#f71f1f';
        ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    }
    rotular(objetivo.nombre, x, y);
}

// En celulares el mapa no cabe entero: se desplaza solo para seguir al misil
function seguirEnElMapa(x) {
    const sobrante = desplazamiento.scrollWidth - desplazamiento.clientWidth;
    if (sobrante <= 0) return;
    const meta = Math.min(sobrante, Math.max(0, x - desplazamiento.clientWidth / 2));
    posicionMapa += (meta - posicionMapa) * 0.09;
    desplazamiento.scrollLeft = posicionMapa;
}

function dibujarMisil(misil, ahora) {
    const avance = Math.min(1, (ahora - misil.inicio) / misil.duracion);
    if (avance <= 0) return;

    dibujarRuta(misil.desde, misil.hasta, 0, avance, `rgba(${ROJO}, 0.7)`, 2);
    dibujarRuta(misil.desde, misil.hasta, Math.max(0, avance - 0.12), avance, '#ffffff', 3);

    const punto = puntoEnRuta(misil.desde, misil.hasta, avance);
    const { x, y } = aPixel(punto.lon, punto.lat);
    if (misil.guia) seguirEnElMapa(x);
    const brillo = ctx.createRadialGradient(x, y, 0, x, y, 18);
    brillo.addColorStop(0, '#ffffff');
    brillo.addColorStop(0.3, 'rgba(255, 170, 90, 0.9)');
    brillo.addColorStop(1, `rgba(${ROJO}, 0)`);
    ctx.fillStyle = brillo;
    ctx.beginPath(); ctx.arc(x, y, 18, 0, Math.PI * 2); ctx.fill();

    if (avance >= 1 && !misil.terminado) {
        misil.terminado = true;
        misil.alLlegar(ahora);
    }
}

function dibujarImpacto(impacto, ahora) {
    const t = (ahora - impacto.inicio) / 1000;
    if (t < 0) return;
    const { x, y } = aPixel(impacto.lon, impacto.lat);
    const radio = impacto.radio * (1 - Math.exp(-t * 2.2));

    // Zona arrasada
    const zona = ctx.createRadialGradient(x, y, 0, x, y, radio);
    zona.addColorStop(0, `rgba(255, ${Math.round(240 * Math.exp(-t * 0.8))}, ${Math.round(200 * Math.exp(-t * 1.6))}, 0.95)`);
    zona.addColorStop(0.55, 'rgba(255, 70, 20, 0.6)');
    zona.addColorStop(1, `rgba(${ROJO}, 0)`);
    ctx.fillStyle = zona;
    ctx.beginPath(); ctx.arc(x, y, radio, 0, Math.PI * 2); ctx.fill();

    // Ondas de choque
    for (let i = 0; i < 3; i++) {
        const onda = t - i * 0.35;
        if (onda <= 0 || onda > 2.6) continue;
        ctx.strokeStyle = `rgba(255, ${200 - i * 60}, ${160 - i * 60}, ${1 - onda / 2.6})`;
        ctx.lineWidth = 4 - i;
        ctx.beginPath(); ctx.arc(x, y, impacto.radio * 1.1 * Math.sqrt(onda) + 4, 0, Math.PI * 2); ctx.stroke();
    }
}

const escenaDespegue = document.getElementById('escenaDespegue');
let mapaVisible = true;
let ultimoCuadro = 0;
new IntersectionObserver(([entrada]) => { mapaVisible = entrada.isIntersecting; }).observe(mapa);

function dibujar(ahora) {
    requestAnimationFrame(dibujar);
    if (!escenaDespegue.hidden) return;                     // el despegue tapa el mapa
    if (!mapaVisible && fase === 'apuntar') return;         // en pleno lanzamiento nunca se detiene
    Rendimiento.medir(ahora);
    if (Rendimiento.nivel() === 2 && ahora - ultimoCuadro < 1000 / 30 - 4) return;
    ultimoCuadro = ahora;

    ctx.drawImage(fondo, 0, 0, ancho, alto);
    dibujarBarrido(ahora);
    impactos.forEach((impacto) => dibujarImpacto(impacto, ahora));
    dibujarSilo(ahora);
    if (objetivo) dibujarObjetivo(ahora);
    misiles.forEach((misil) => dibujarMisil(misil, ahora));
    if (mira && fase === 'apuntar') dibujarMira(mira);
}


// Lanzamiento
// ---------------------------------------------------------------------------

// Añade al punto el país que le corresponde
function conPais({ lon, lat }) {
    return { lon, lat, pais: paisEn({ lon, lat }), nombre: nombrePais({ lon, lat }) };
}

function fijarObjetivo(punto) {
    objetivo = { ...conPais(punto), momento: performance.now() };
    mostrarDatos(objetivo);
    datos.estado.textContent = 'OBJETIVO FIJADO. LISTO PARA IGNICIÓN.';
    btnLanzar.disabled = false;
    ponerDefcon(3);
    Sonido.fijar();
}

function sacudir(clase) {
    if (movimientoReducido) return;
    contenedor.classList.remove(clase);
    void contenedor.offsetWidth;    // reinicia la animación
    contenedor.classList.add(clase);
}

async function contarAtras() {
    fase = 'cuenta';
    contenedor.scrollIntoView({ block: 'center', behavior: 'smooth' });
    contenedor.classList.add('en-alerta');
    cuentaAtras.hidden = false;
    for (let i = SEGUNDOS_CUENTA_ATRAS; i > 0; i--) {
        cuentaAtras.textContent = i;
        Sonido.sirena();
        await pausa(1000);
    }
    cuentaAtras.hidden = true;
}

function lanzarMisil() {
    fase = 'vuelo';
    posicionMapa = desplazamiento.scrollLeft;
    datos.estado.textContent = 'PROYECTIL EN RUTA. CONTRAMEDIDAS ENEMIGAS ANULADAS.';
    btnLanzar.textContent = 'EN VUELO...';
    Sonido.despegue();
    sacudir('sacudida-leve');

    const inicio = performance.now();
    const duracion = 2600 + anguloEntre(SILO, objetivo) * 1500;
    const separacion = puntoEnRuta(SILO, objetivo, 0.8);

    misiles.push({
        guia: true, desde: SILO, hasta: separacion, inicio, duracion: duracion * 0.8,
        alLlegar: separarOjivas
    });
}

// Cerca del objetivo, el misil se divide en tres ojivas
function separarOjivas(ahora) {
    const abertura = 3.2;
    const puntos = [
        objetivo,
        { lon: objetivo.lon - abertura, lat: Math.min(80, objetivo.lat + abertura * 0.7) },
        { lon: objetivo.lon + abertura, lat: Math.max(-55, objetivo.lat - abertura * 0.7) }
    ];
    const desde = misiles[0].hasta;
    misiles[0].guia = false;
    Sonido.pitido();

    puntos.forEach((hasta, i) => {
        misiles.push({
            guia: i === 0, desde, hasta, inicio: ahora, duracion: 1000 + i * 380,
            alLlegar: (momento) => impactar(hasta, momento, i)
        });
    });
}

function impactar(punto, momento, orden) {
    const tamano = TAMANO_IMPACTO[potenciaElegida()];
    impactos.push({ ...punto, inicio: momento, radio: (orden === 0 ? 1 : 0.65) * tamano });
    fase = 'impacto';
    Sonido.impacto();
    sacudir('sacudida-fuerte');

    if (orden === 0) {
        Mundo.registrar({
            lon: objetivo.lon, lat: objetivo.lat,
            lugar: objetivo.nombre, potencia: Number(potenciaElegida())
        });
        mostrarRegistro();
        datos.estado.textContent = 'IMPACTO CONFIRMADO. ZONA DE EXCLUSIÓN RADIACTIVA.';
        btnLanzar.textContent = 'SITUACIÓN RESUELTA';
        setTimeout(() => contenedor.classList.add('fundido-blanco'), 2300);
        setTimeout(() => { window.location.href = 'detonacion.html'; }, 3300);
    }
}

btnLanzar.addEventListener('click', async () => {
    if (!objetivo || fase !== 'apuntar') return;
    ponerDefcon(2);
    const respuesta = await abrirVentana({
        titulo: 'AUTORIZACIÓN DE LANZAMIENTO',
        alerta: true,
        lineas: [
            'ESTA ACCIÓN NO SE PUEDE DESHACER.',
            `OBJETIVO: ${datos.coordenadas.textContent}`,
            `PAÍS: ${objetivo.nombre}`,
            ...(CIUDADES[objetivo.pais?.codigo] ? [`CIUDAD: ${CIUDADES[objetivo.pais.codigo].nombre}`] : []),
            '¿GIRAR LA LLAVE?'
        ],
        botones: [
            { texto: 'ABORTAR', valor: 'abortar', principal: true },
            { texto: 'GIRAR LA LLAVE', valor: 'lanzar' }
        ]
    });

    if (respuesta !== 'lanzar') {
        ponerDefcon(3);
        datos.estado.textContent = 'LANZAMIENTO ABORTADO.';
        return;
    }

    btnLanzar.disabled = true;
    document.querySelectorAll('input[name="potencia"]').forEach((opcion) => { opcion.disabled = true; });
    sessionStorage.setItem('detonacion', JSON.stringify({
        potencia: Number(potenciaElegida()),
        coordenadas: datos.coordenadas.textContent,
        lugar: objetivo.nombre,
        codigo: objetivo.pais?.codigo ?? null
    }));
    ponerDefcon(1);
    datos.estado.textContent = 'SECUENCIA DE IGNICIÓN INICIADA.';
    await contarAtras();
    await reproducirDespegue();
    lanzarMisil();
});


// Selección del objetivo con ratón, dedo o teclado
// ---------------------------------------------------------------------------

function puntoDelEvento(evento) {
    const marco = mapa.getBoundingClientRect();
    return aGrados(evento.clientX - marco.left, evento.clientY - marco.top);
}

mapa.addEventListener('pointermove', (evento) => {
    if (fase !== 'apuntar') return;
    mira = conPais(puntoDelEvento(evento));
    if (!objetivo) mostrarDatos(mira);
});

mapa.addEventListener('pointerleave', () => { mira = null; });

mapa.addEventListener('click', (evento) => {
    if (fase === 'apuntar') fijarObjetivo(puntoDelEvento(evento));
});

mapa.addEventListener('keydown', (evento) => {
    const pasos = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, 3], ArrowDown: [0, -3] };
    if (fase !== 'apuntar') return;

    if (pasos[evento.key]) {
        evento.preventDefault();
        const [lon, lat] = pasos[evento.key];
        mira ??= { lon: 0, lat: 20 };
        mira = conPais({
            lon: Math.min(179, Math.max(-179, mira.lon + lon)),
            lat: Math.min(LATITUD_NORTE - 2, Math.max(LATITUD_SUR + 2, mira.lat + lat))
        });
        mostrarDatos(mira);
    } else if (evento.key === 'Enter' && mira) {
        fijarObjetivo(mira);
    }
});


// Registro de lanzamientos
// ---------------------------------------------------------------------------

const NOMBRE_POTENCIA = { 100: '100 KT', 1000: '1 MT', 50000: '50 MT' };
const btnReiniciar = document.getElementById('btnReiniciar');

function mostrarRegistro() {
    const lanzamientos = Mundo.leer();
    const filas = lanzamientos.toReversed().map(({ fecha, lugar, potencia, lat, lon }, i) => {
        const fila = document.createElement('tr');
        [
            `#${String(lanzamientos.length - i).padStart(2, '0')}`,
            new Date(fecha).toLocaleString('es', { dateStyle: 'short', timeStyle: 'short' }),
            lugar ?? nombrePais({ lat, lon }),
            NOMBRE_POTENCIA[potencia] ?? '---',
            textoCoordenadas({ lat, lon })
        ].forEach((texto) => fila.append(crearElemento('td', '', texto)));
        return fila;
    });

    document.getElementById('filasRegistro').replaceChildren(...filas);
    document.getElementById('registroVacio').hidden = lanzamientos.length > 0;
    document.getElementById('tablaRegistro').hidden = lanzamientos.length === 0;
    btnReiniciar.hidden = lanzamientos.length === 0;
    mostrarEstadoMundo();
}

btnReiniciar.addEventListener('click', async () => {
    if (fase !== 'apuntar') return;
    const respuesta = await abrirVentana({
        titulo: 'REINICIAR EL MUNDO',
        lineas: ['SE BORRARÁN TODOS LOS IMPACTOS Y EL REGISTRO.', 'OJALÁ FUERA ASÍ DE FÁCIL.'],
        botones: [
            { texto: 'CANCELAR', valor: 'cancelar' },
            { texto: 'REINICIAR', valor: 'reiniciar', principal: true }
        ]
    });
    if (respuesta !== 'reiniciar') return;
    Mundo.reiniciar();
    mostrarRegistro();
    ajustarTamano();
});

Rendimiento.alCambiar(ajustarTamano);
alRedimensionar(mapa, ajustarTamano);
ajustarTamano();
requestAnimationFrame(dibujar);
mostrarRegistro();

// En pantallas pequeñas el mapa empieza centrado en el Atlántico
desplazamiento.scrollLeft = (desplazamiento.scrollWidth - desplazamiento.clientWidth) * 0.35;
