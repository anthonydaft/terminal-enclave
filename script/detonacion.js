// Simulación de la explosión: fogonazo, bola de fuego, onda de choque y hongo.
//
// El hongo está hecho de cientos de bocanadas de humo. Las del sombrero giran
// alrededor de un anillo (como un anillo de humo real); las del tallo suben.
// Necesita humo.js y sonido.js.

const lienzo = document.getElementById('explosion');
const ctx = lienzo.getContext('2d');

// El humo se pinta en un lienzo aparte y más pequeño: como es difuso no se nota,
// y la animación va mucho más fluida
const lienzoHumo = document.createElement('canvas');
const humo = lienzoHumo.getContext('2d');
const ESCALA_HUMO = 0.6;
const MARGEN = 40;              // lo que puede desplazarse la imagen al temblar

const MOVIL = window.matchMedia('(max-width: 700px)').matches;
const SIN_MOVIMIENTO = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const CANTIDAD = MOVIL ? 0.5 : 1;

const detonacion = JSON.parse(sessionStorage.getItem('detonacion') || 'null') || {
    potencia: 1000, coordenadas: 'SIN REGISTRO', sector: 'DESCONOCIDO'
};

// Altura real de la nube (km) y tamaño en pantalla según la potencia (kilotones)
const NUBE = {
    100: { altura: 14, tamano: 0.78, nombre: '100 KT' },
    1000: { altura: 22, tamano: 0.9, nombre: '1 MT' },
    50000: { altura: 64, tamano: 1, nombre: '50 MT' }
}[detonacion.potencia];

const MOMENTO_CHOQUE = 2.4;     // segundos hasta que la onda llega al observador

let ancho, alto, suelo, unidad, centro;
let bocanadas, edificios, montanas, ceniza;
let inicio = 0;
let detalle = 1;                // parte de las bocanadas que se dibuja; baja si el equipo va lento


// Escenario
// ---------------------------------------------------------------------------

function crearBocanadas() {
    const crear = (tipo, cantidad, datos) =>
        Array.from({ length: Math.round(cantidad * CANTIDAD) }, () => ({
            tipo, variante: Math.floor(azar(0, 3)), giro: azar(0, Math.PI * 2), vueltas: azar(-0.12, 0.12),
            vuelta: azar(0, Math.PI * 2), tamano: azar(0.75, 1.3), desorden: azar(-1, 1), ...datos()
        }));

    bocanadas = [
        ...crear('sombrero', 520, () => ({ fase: azar(0, Math.PI * 2), hondura: Math.sqrt(azar(0.08, 1)), ritmo: azar(0.8, 1.2) })),
        ...crear('cupula', 130, () => ({ hondura: Math.sqrt(Math.random()) })),
        ...crear('tallo', 330, () => ({ altura: Math.random(), hondura: Math.sqrt(Math.random()), ritmo: azar(0.75, 1.25) })),
        ...crear('base', 300, () => ({ hondura: azar(0.35, 1), altura: Math.random() ** 2 }))
    ];
}

function crearEscenario() {
    montanas = [0, 1].map((capa) => {
        const puntos = [];
        let y = azar(0.3, 0.6);
        for (let i = 0; i <= 60; i++) {
            y = limitar(y + azar(-0.16, 0.16), 0.1, 1);
            puntos.push(y * (capa ? 0.05 : 0.1));
        }
        return puntos;
    });

    edificios = [];
    for (let x = -0.02; x < 1.02;) {
        const grueso = azar(0.008, 0.03);
        const lejosDelCentro = Math.abs(x + grueso / 2 - 0.5) * 2;
        edificios.push({
            x, grueso, alto: azar(0.03, 0.1) * (0.5 + lejosDelCentro * 0.9),
            queda: azar(0.18, 0.6), inclinacion: azar(-0.25, 0.25), antena: Math.random() < 0.25
        });
        x += grueso + (Math.random() < 0.3 ? azar(0.004, 0.02) : 0.001);
    }

    ceniza = Array.from({ length: Math.round(150 * CANTIDAD) }, () => ({
        x: Math.random(), y: Math.random(), caida: azar(0.02, 0.07), vaiven: azar(0, 6), tamano: azar(1, 3)
    }));
}

function ajustarTamano() {
    const escala = Math.min(window.devicePixelRatio || 1, 1.5);
    ancho = window.innerWidth;
    alto = window.innerHeight;
    lienzo.width = ancho * escala;
    lienzo.height = alto * escala;
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    lienzoHumo.width = (ancho + MARGEN * 2) * ESCALA_HUMO;
    lienzoHumo.height = (alto + MARGEN * 2) * ESCALA_HUMO;
    suelo = alto * (alto > ancho ? 0.7 : 0.86);     // en vertical deja sitio al panel
    centro = ancho / 2;
    // La nube ocupa casi toda la pantalla sin salirse por los lados
    unidad = Math.min(alto * 0.74, ancho * 0.92) * NUBE.tamano;
}


// Forma de la nube en el segundo t
// ---------------------------------------------------------------------------

function formaDeLaNube(t) {
    const subida = suavizar(t - 0.5, 4.6);
    return {
        altura: unidad * (0.1 + 0.68 * subida),                       // centro del sombrero
        anillo: unidad * (0.05 + 0.3 * suavizar(t - 0.6, 5)),        // radio del anillo
        grosor: unidad * (0.07 + 0.135 * suavizar(t - 0.4, 3.8)),     // grosor del anillo
        base: unidad * (0.08 + 0.72 * suavizar(t - 0.9, 6)),          // polvo a ras de suelo
        calor: 0.3 + 0.7 * Math.exp(-Math.max(0, t - 1) / 7)    // nunca se apaga del todo
    };
}

function colocar(b, t, nube) {
    const lado = Math.cos(b.vuelta + t * 0.05);
    const fondo = Math.sin(b.vuelta + t * 0.05);   // > 0: cerca del observador
    let x, y, radio, calor;

    if (b.tipo === 'sombrero') {
        // El anillo gira hacia fuera por arriba y vuelve por abajo; cada vez más lento
        const angulo = b.fase - b.ritmo * 5.5 * suavizar(t, 7);
        const r = nube.grosor * b.hondura;
        const distancia = nube.anillo + Math.cos(angulo) * r;
        x = lado * distancia;
        y = nube.altura + Math.sin(angulo) * r * 0.86 - fondo * distancia * 0.13;
        radio = nube.grosor * 0.62 * b.tamano;
        calor = nube.calor * (1.12 - b.hondura * 0.5) - Math.sin(angulo) * 0.17 + 0.04;
    } else if (b.tipo === 'cupula') {
        const distancia = nube.anillo * 1.05 * b.hondura;
        x = lado * distancia;
        y = nube.altura + nube.grosor * (0.78 - 0.5 * b.hondura ** 2) + b.desorden * nube.grosor * 0.12;
        radio = nube.grosor * 0.6 * b.tamano;
        calor = nube.calor * 0.7 - 0.02;
    } else if (b.tipo === 'tallo') {
        const avance = (b.altura + t * 0.055 * b.ritmo) % 1;
        const perfil = 0.036 + 0.1 * Math.exp(-avance * 10) + 0.075 * avance ** 4;
        const ondas = 1 + 0.16 * Math.sin(avance * 14 + b.giro + t * 0.7);
        x = lado * unidad * perfil * b.hondura * ondas;
        y = avance * nube.altura;
        radio = unidad * (0.046 + 0.026 * avance) * b.tamano * suavizar(t - 0.3, 1.2);
        calor = nube.calor * (0.62 + 0.35 * avance) - 0.05 * b.hondura;
    } else {
        const distancia = nube.base * b.hondura;
        x = lado * distancia;
        y = b.altura * unidad * 0.085 * (1.3 - b.hondura) - fondo * distancia * 0.05;
        radio = unidad * 0.062 * b.tamano * suavizar(t - 0.9, 1.6);
        calor = nube.calor * 0.55 * (1 - b.hondura * 0.7);
    }
    return { b, x: centro + x, y: suelo - y, radio, calor, fondo };
}


// Dibujo
// ---------------------------------------------------------------------------

function dibujarCielo(t, nube) {
    const luz = Math.exp(-t / 3.2);
    const cielo = ctx.createLinearGradient(0, 0, 0, suelo);
    cielo.addColorStop(0, `rgb(${22 + 108 * luz}, ${4 + 32 * luz}, ${5 + 10 * luz})`);
    cielo.addColorStop(1, `rgb(${118 + 137 * luz}, ${26 + 106 * luz}, ${12 + 42 * luz})`);
    ctx.fillStyle = cielo;
    ctx.fillRect(-40, -40, ancho + 80, alto + 80);

    // Resplandor alrededor del fuego
    const y = suelo - nube.altura * 0.8;
    const alcance = unidad * (1.1 + 0.5 * luz);
    const halo = ctx.createRadialGradient(centro, y, 0, centro, y, alcance);
    halo.addColorStop(0, `rgba(255, 130, 50, ${0.25 + 0.65 * nube.calor})`);
    halo.addColorStop(0.45, `rgba(200, 40, 16, ${0.12 + 0.35 * nube.calor})`);
    halo.addColorStop(1, 'rgba(120, 10, 5, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(-40, -40, ancho + 80, alto + 80);
}

function dibujarMontanas(capa, color) {
    const puntos = montanas[capa];
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-40, suelo + 4);
    puntos.forEach((y, i) => ctx.lineTo(-40 + (i / 60) * (ancho + 80), suelo - y * alto));
    ctx.lineTo(ancho + 40, suelo + 4);
    ctx.fill();
}

function dibujarSuelo(t, nube) {
    const terreno = ctx.createLinearGradient(0, suelo, 0, alto);
    terreno.addColorStop(0, `rgb(${40 + 120 * nube.calor}, ${9 + 30 * nube.calor}, 8)`);
    terreno.addColorStop(1, '#080202');
    ctx.fillStyle = terreno;
    ctx.fillRect(-40, suelo - 1, ancho + 80, alto - suelo + 60);
}

function dibujarOndaDeChoque(t) {
    const avance = t / MOMENTO_CHOQUE;
    if (avance <= 0 || avance > 1.7) return;
    const radio = ancho * 0.62 * avance;
    ctx.strokeStyle = `rgba(255, 225, 190, ${0.85 * (1 - avance / 1.7)})`;
    ctx.lineWidth = 3 + 7 * avance;
    ctx.beginPath(); ctx.ellipse(centro, suelo, radio, radio * 0.09, 0, 0, Math.PI * 2); ctx.stroke();

    // Cúpula de aire comprimido
    ctx.strokeStyle = `rgba(255, 200, 160, ${0.3 * (1 - avance / 1.7)})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(centro, suelo, radio, Math.PI, 0); ctx.stroke();
}

// Anillos de vapor que se forman alrededor del tallo
function dibujarCondensacion(t, nube) {
    [[1.6, 0.52, 0.5], [2.6, 0.7, 0.36]].forEach(([momento, altura, tamano]) => {
        const edad = t - momento;
        if (edad <= 0 || edad > 5) return;
        const radio = unidad * tamano * suavizar(edad, 1.5);
        ctx.strokeStyle = `rgba(255, 214, 190, ${0.4 * Math.sin((edad / 5) * Math.PI)})`;
        ctx.lineWidth = unidad * 0.016;
        ctx.beginPath();
        ctx.ellipse(centro, suelo - nube.altura * altura, radio, radio * 0.14, 0, 0, Math.PI * 2);
        ctx.stroke();
    });
}

function dibujarNube(t, nube) {
    const visibles = bocanadas
        .filter((_, i) => (i * 0.618) % 1 < detalle)
        .map((b) => colocar(b, t, nube))
        .sort((a, b) => a.fondo - b.fondo);

    humo.resetTransform();
    humo.clearRect(0, 0, lienzoHumo.width, lienzoHumo.height);
    humo.globalAlpha = 0.92;

    visibles.forEach(({ b, x, y, radio, calor, fondo }) => {
        if (radio < 1) return;
        // Las de atrás quedan un poco más oscuras: da sensación de volumen
        const tono = Math.round(limitar(calor + fondo * 0.08 + 0.12) * (TONOS - 1));
        const giro = Math.sin(b.giro) * 0.5 + b.vueltas * t * 0.4;
        const coseno = Math.cos(giro) * ESCALA_HUMO;
        const seno = Math.sin(giro) * ESCALA_HUMO;
        humo.setTransform(coseno, seno, -seno, coseno, (x + MARGEN) * ESCALA_HUMO, (y + MARGEN) * ESCALA_HUMO);
        humo.drawImage(IMAGENES[tono][b.variante], -radio * 1.45, -radio * 1.45, radio * 2.9, radio * 2.9);
    });

    ctx.drawImage(lienzoHumo, -MARGEN, -MARGEN, ancho + MARGEN * 2, alto + MARGEN * 2);
}

function dibujarBrilloInterior(t, nube) {
    ctx.globalCompositeOperation = 'lighter';

    // Bola de fuego
    const y = suelo - nube.altura;
    const radio = unidad * (0.12 + 0.3 * suavizar(t, 1.4));
    const fuego = ctx.createRadialGradient(centro, y, 0, centro, y, radio);
    const fuerza = Math.exp(-t / 2.6);
    fuego.addColorStop(0, `rgba(255, 235, 200, ${fuerza})`);
    fuego.addColorStop(0.35, `rgba(255, 140, 50, ${0.75 * fuerza})`);
    fuego.addColorStop(1, 'rgba(200, 30, 10, 0)');
    ctx.fillStyle = fuego;
    ctx.beginPath(); ctx.arc(centro, y, radio, 0, Math.PI * 2); ctx.fill();

    // Relámpagos dentro del humo
    if (t > 4 && Math.sin(t * 2.3) + Math.sin(t * 5.1) > 1.55) {
        const x = centro + Math.sin(Math.floor(t * 2) * 7.7) * nube.anillo;
        const relampago = ctx.createRadialGradient(x, y, 0, x, y, unidad * 0.16);
        relampago.addColorStop(0, 'rgba(255, 170, 120, 0.28)');
        relampago.addColorStop(1, 'rgba(255, 80, 40, 0)');
        ctx.fillStyle = relampago;
        ctx.fillRect(x - unidad * 0.16, y - unidad * 0.16, unidad * 0.32, unidad * 0.32);
    }
    ctx.globalCompositeOperation = 'source-over';
}

function dibujarCiudad(t) {
    ctx.fillStyle = '#0b0303';
    edificios.forEach((e) => {
        // La onda llega antes a los edificios cercanos al centro
        const llegada = MOMENTO_CHOQUE * (0.45 + Math.abs(e.x - 0.5) * 1.1);
        const caida = suavizar(t - llegada, 0.55);
        const altura = e.alto * alto * (1 - caida * (1 - e.queda));
        const x = e.x * ancho;
        const grueso = e.grueso * ancho;
        const pie = suelo + alto * 0.035;

        ctx.save();
        ctx.translate(x, pie);
        ctx.transform(1, 0, -e.inclinacion * caida, 1, 0, 0);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -altura);
        ctx.lineTo(grueso * 0.35, -altura * (1 - 0.22 * caida));
        ctx.lineTo(grueso * 0.6, -altura * (1 + 0.04 * caida));
        ctx.lineTo(grueso, -altura * (1 - 0.35 * caida));
        ctx.lineTo(grueso, 0);
        ctx.fill();
        if (e.antena && caida < 0.5) ctx.fillRect(grueso / 2, -altura * 1.35, 1.5, altura * 0.4);
        ctx.restore();
    });
    ctx.fillRect(-40, suelo + alto * 0.034, ancho + 80, alto);
}

function dibujarCeniza(t) {
    const presencia = limitar((t - 5) / 4);
    if (presencia <= 0) return;
    ctx.fillStyle = `rgba(255, 150, 110, ${0.55 * presencia})`;
    ceniza.forEach((c) => {
        const y = ((c.y + t * c.caida) % 1) * alto;
        const x = ((c.x + Math.sin(t * 0.5 + c.vaiven) * 0.02 + 1) % 1) * ancho;
        ctx.fillRect(x, y, c.tamano, c.tamano);
    });
}

function dibujarFogonazo(t) {
    const fuerza = t < 0.35 ? 1 : Math.exp(-(t - 0.35) / 0.55);
    if (fuerza < 0.01) return;
    ctx.fillStyle = `rgba(255, ${Math.round(205 + 50 * fuerza)}, ${Math.round(150 + 105 * fuerza)}, ${fuerza})`;
    ctx.fillRect(-40, -40, ancho + 80, alto + 80);
}

function dibujarCuadro(t) {
    const nube = formaDeLaNube(t);
    const golpe = t > MOMENTO_CHOQUE ? Math.exp(-(t - MOMENTO_CHOQUE) / 1.1) : 0;
    const temblor = SIN_MOVIMIENTO ? 0 : 22 * golpe + 3 * Math.exp(-t / 6);

    ctx.save();
    ctx.translate(azar(-temblor, temblor), azar(-temblor, temblor) * 0.7);
    dibujarCielo(t, nube);
    dibujarMontanas(0, `rgb(${34 + 90 * nube.calor}, 9, 8)`);
    dibujarMontanas(1, `rgb(${20 + 50 * nube.calor}, 6, 6)`);
    dibujarSuelo(t, nube);
    dibujarOndaDeChoque(t);
    dibujarCondensacion(t, nube);
    dibujarNube(t, nube);
    dibujarBrilloInterior(t, nube);
    dibujarCiudad(t);
    ctx.restore();
    dibujarCeniza(t);
    dibujarFogonazo(t);
}


// Textos en pantalla
// ---------------------------------------------------------------------------

const texto = (id) => document.getElementById(id);
texto('dato-potencia').textContent = NUBE.nombre;
texto('dato-coordenadas').textContent = detonacion.coordenadas;
texto('dato-sector').textContent = detonacion.sector;

function actualizarTextos(t) {
    texto('dato-tiempo').textContent = `T+ ${t.toFixed(1).padStart(4, '0')} s`;
    texto('dato-altura').textContent = `${(NUBE.altura * suavizar(t - 0.5, 4.6)).toFixed(1)} km`;
    texto('dato-temperatura').textContent =
        `${Math.round(300 + 7700000 * Math.exp(-t / 0.55) + 6200 * Math.exp(-t / 5)).toLocaleString('es')} °C`;
    document.body.classList.toggle('mostrar-textos', t > 2.8);
}


// Reproducción
// ---------------------------------------------------------------------------

function reproducir() {
    crearBocanadas();
    crearEscenario();
    inicio = performance.now();
    choqueSonado = false;
    Sonido.pitido();
}

let choqueSonado = false;
let cuadros = 0;
let desde = 0;

// Cada 30 cuadros revisa la velocidad y, si hace falta, dibuja menos humo
function cuidarFluidez(ahora) {
    if (++cuadros < 30) return;
    const milisegundosPorCuadro = (ahora - desde) / cuadros;
    if (desde && milisegundosPorCuadro > 24 && !document.hidden) detalle = Math.max(0.45, detalle - 0.12);
    cuadros = 0;
    desde = ahora;
}

function animar(ahora) {
    const t = SIN_MOVIMIENTO ? 14 : Math.max(0, (ahora - inicio) / 1000);

    if (t > MOMENTO_CHOQUE && !choqueSonado) {
        choqueSonado = true;
        Sonido.explosion();     // el sonido llega después que la luz
    }
    cuidarFluidez(ahora);
    dibujarCuadro(t);
    actualizarTextos(t);
    if (!SIN_MOVIMIENTO) requestAnimationFrame(animar);
}

texto('btnRepetir').addEventListener('click', () => {
    reproducir();
    if (SIN_MOVIMIENTO) animar(performance.now());
});

window.addEventListener('resize', () => {
    ajustarTamano();
    if (SIN_MOVIMIENTO) animar(performance.now());
});

ajustarTamano();
reproducir();
requestAnimationFrame(animar);
