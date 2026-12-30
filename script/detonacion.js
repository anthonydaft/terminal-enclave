// Simulación de la explosión: fogonazo, bola de fuego, onda de choque y hongo.
//
// El hongo está hecho de cientos de bocanadas de humo. Las del sombrero giran
// alrededor de un anillo (como un anillo de humo real); las del tallo suben.
//
// Antes de la explosión se ve el lugar elegido de noche: una ciudad emblemática si el país
// la tiene en ciudades.js, una ciudad cualquiera si no, o el mar abierto.
// Necesita rendimiento.js, humo.js, ciudades.js, sonido.js y marca.js.

const lienzo = document.getElementById('explosion');
const ctx = lienzo.getContext('2d');

// El humo se pinta aparte y más pequeño que la pantalla: como es difuso no se nota
const pintor = new PintorDeHumo(1300);
const MARGEN = 40;              // lo que puede desplazarse la imagen al temblar

// Según el nivel de rendimiento: tamaño del lienzo de humo y parte de las bocanadas
const ESCALA_HUMO = pintor.rapido ? [0.8, 0.6, 0.4] : [0.6, 0.45, 0.3];
const DETALLE = [1, 0.8, 0.5];
const SEGUNDOS_CALMA = 25;      // después la nube casi no cambia: bastan 30 cuadros por segundo

const MOVIL = window.matchMedia('(max-width: 700px)').matches;
const SIN_MOVIMIENTO = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const CANTIDAD = MOVIL ? 0.5 : 1;

const detonacion = JSON.parse(sessionStorage.getItem('detonacion') || 'null') || {
    potencia: 1000, coordenadas: 'SIN REGISTRO', lugar: 'LUGAR DESCONOCIDO', codigo: 'NINGUNO'
};
const CIUDAD = CIUDADES[detonacion.codigo] ?? null;
const EN_EL_MAR = detonacion.codigo === null;
if (CIUDAD) Marca.destruir(detonacion.codigo);
const PRELUDIO = SIN_MOVIMIENTO ? 0 : CIUDAD ? 4.6 : 2.6;     // segundos antes de la explosión

// Altura real de la nube (km) y tamaño en pantalla según la potencia (kilotones)
const NUBE = {
    100: { altura: 14, tamano: 0.78, nombre: '100 KT' },
    1000: { altura: 22, tamano: 0.9, nombre: '1 MT' },
    50000: { altura: 64, tamano: 1, nombre: '50 MT' }
}[detonacion.potencia];

const MOMENTO_CHOQUE = 2.4;     // segundos hasta que la onda llega al observador

let ancho, alto, suelo, unidad, centro;
let bocanadas, edificios, montanas, ceniza;
let monumentos = [];
let noche = null;               // la escena nocturna, pintada una sola vez
let inicio = 0;
let escalaHumo = 1;
let cuadro = 0;


// Escenario
// ---------------------------------------------------------------------------

function crearBocanadas() {
    const crear = (tipo, cantidad, datos) =>
        Array.from({ length: Math.round(cantidad * CANTIDAD) }, () => ({
            tipo, sorteo: Math.random(), variante: Math.floor(azar(0, 3)), giro: azar(0, Math.PI * 2), vueltas: azar(-0.12, 0.12),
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

// Prepara las siluetas al tamaño de la pantalla. Lo que se rompe y hacia dónde cae se
// decide una vez, para que no cambie en cada cuadro
function crearMonumentos() {
    const base = Math.min(alto * 0.27, ancho * 0.31);
    const nitidez = Rendimiento.escala(1.5, 0.75);
    monumentos = (CIUDAD?.monumentos ?? []).map((m) => {
        const altura = base * m.alto;
        return {
            altura,
            grueso: altura * m.w / 100,
            x: m.x * ancho,
            lado: m.x < 0.5 ? -1 : 1,
            llegada: MOMENTO_CHOQUE * (0.5 + Math.abs(m.x - 0.5) * 1.1),
            firme: m.firme ?? false,
            corte: m.corte ?? azar(0.4, 0.58),
            dientes: Array.from({ length: 9 }, () => azar(-0.05, 0.05)),
            silueta: pintarMonumento(m, altura * nitidez, false),
            iluminado: pintarMonumento(m, altura * nitidez, true)
        };
    });
    noche = null;
}

function ajustarTamano() {
    const escala = Rendimiento.escala(1.5);
    ancho = window.innerWidth;
    alto = window.innerHeight;
    lienzo.width = ancho * escala;
    lienzo.height = alto * escala;
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    escalaHumo = ESCALA_HUMO[Rendimiento.nivel()];
    pintor.ajustar((ancho + MARGEN * 2) * escalaHumo, (alto + MARGEN * 2) * escalaHumo);
    suelo = alto * (alto > ancho ? 0.7 : 0.86);     // en vertical deja sitio al panel
    centro = ancho / 2;
    crearMonumentos();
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
    // Se guarda en la propia bocanada para no crear objetos nuevos en cada cuadro
    b.x = centro + x;
    b.y = suelo - y;
    b.radio = radio;
    b.calor = calor;
    b.fondo = fondo;
}


// Dibujo
// ---------------------------------------------------------------------------

const HALO = crearResplandor([
    [0, 'rgba(255, 130, 50, 1)'], [0.45, 'rgba(200, 40, 16, 0.515)'], [1, 'rgba(120, 10, 5, 0)']
]);
const FUEGO = crearResplandor([
    [0, 'rgba(255, 235, 200, 1)'], [0.35, 'rgba(255, 140, 50, 0.75)'], [1, 'rgba(200, 30, 10, 0)']
]);

function dibujarCielo(t, nube) {
    const luz = Math.exp(-t / 3.2);

    pintarCielo(ctx, -MARGEN, -MARGEN, ancho + MARGEN * 2, alto + MARGEN * 2, (c) => {
        const cielo = c.createLinearGradient(0, 0, 0, suelo);
        cielo.addColorStop(0, `rgb(${22 + 108 * luz}, ${4 + 32 * luz}, ${5 + 10 * luz})`);
        cielo.addColorStop(1, `rgb(${118 + 137 * luz}, ${26 + 106 * luz}, ${12 + 42 * luz})`);
        c.fillStyle = cielo;
        c.fillRect(-MARGEN, -MARGEN, ancho + MARGEN * 2, alto + MARGEN * 2);

        // Resplandor alrededor del fuego
        const y = suelo - nube.altura * 0.8;
        const alcance = unidad * (1.1 + 0.5 * luz);
        c.globalAlpha = 0.25 + 0.65 * nube.calor;
        c.drawImage(HALO, centro - alcance, y - alcance, alcance * 2, alcance * 2);
        c.globalAlpha = 1;
    });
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

function pintarHumo(t, nube) {
    const detalle = DETALLE[Rendimiento.nivel()];
    bocanadas.forEach((b) => colocar(b, t, nube));
    // De atrás hacia delante. El orden cambia muy despacio: no hace falta revisarlo siempre
    if (cuadro % 12 === 0) bocanadas.sort((a, b) => a.fondo - b.fondo);

    pintor.empezar();
    bocanadas.forEach((b) => {
        if (b.radio < 1 || b.sorteo > detalle) return;
        // Las de atrás quedan un poco más oscuras: da sensación de volumen
        const tono = limitar(b.calor + b.fondo * 0.08 + 0.12) * (TONOS - 1);
        const giro = Math.sin(b.giro) * 0.5 + b.vueltas * t * 0.4;
        pintor.agregar(
            (b.x + MARGEN) * escalaHumo, (b.y + MARGEN) * escalaHumo, b.radio * 1.45 * escalaHumo,
            giro, tono, b.variante, 0.92
        );
    });
    pintor.terminar();
}

function dibujarNube(t, nube) {
    // En equipos lentos el humo se renueva un cuadro sí y otro no
    if (Rendimiento.nivel() < 2 || cuadro % 2 === 0) pintarHumo(t, nube);
    ctx.drawImage(pintor.lienzo, -MARGEN, -MARGEN, ancho + MARGEN * 2, alto + MARGEN * 2);
}

function dibujarBrilloInterior(t, nube) {
    ctx.globalCompositeOperation = 'lighter';

    // Bola de fuego
    const y = suelo - nube.altura;
    const radio = unidad * (0.12 + 0.3 * suavizar(t, 1.4));
    ctx.globalAlpha = Math.exp(-t / 2.6);
    ctx.drawImage(FUEGO, centro - radio, y - radio, radio * 2, radio * 2);
    ctx.globalAlpha = 1;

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
    monumentos.forEach((m) => dibujarMonumento(m, t));
    monumentos.forEach((m) => dibujarPolvo(m, t));
    ctx.fillStyle = '#0b0303';
    ctx.fillRect(-40, suelo + alto * 0.034, ancho + 80, alto);
}

// La parte de arriba se parte y cae hacia fuera; la de abajo queda en pie con el borde roto
function dibujarMonumento(m, t) {
    const pie = suelo + alto * 0.036;
    const caida = m.firme ? 0 : suavizar(t - m.llegada, 0.8);
    ctx.save();
    ctx.translate(m.x - m.grueso / 2, pie);

    if (caida < 0.01) {
        ctx.drawImage(m.silueta, 0, -m.altura, m.grueso, m.altura);
        ctx.restore();
        return;
    }

    const borde = m.dientes.map((d, i) => [(i / 8) * m.grueso, -(m.corte + d) * m.altura]);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 2);
    borde.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.lineTo(m.grueso, 2);
    ctx.clip();
    ctx.drawImage(m.silueta, 0, -m.altura, m.grueso, m.altura);
    ctx.restore();

    if (caida < 0.985) {
        const [bisagra, corte] = [m.lado < 0 ? 0 : m.grueso, -m.corte * m.altura];
        ctx.globalAlpha = Math.min(1, (1 - caida) * 5);
        ctx.translate(bisagra + m.lado * caida * m.altura * 0.12, corte + caida ** 2 * m.corte * m.altura);
        ctx.rotate(m.lado * caida * 1.5);
        ctx.translate(-bisagra, -corte);
        ctx.beginPath();
        ctx.moveTo(0, -m.altura - 2);
        borde.forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.lineTo(m.grueso, -m.altura - 2);
        ctx.clip();
        ctx.drawImage(m.silueta, 0, -m.altura, m.grueso, m.altura);
    }
    ctx.restore();
}

// Polvo del derrumbe
function dibujarPolvo(m, t) {
    const edad = t - m.llegada;
    if (m.firme || edad <= 0 || edad > 3.4) return;
    ctx.globalAlpha = 0.75 * (1 - edad / 3.4);
    for (let i = 0; i < 5; i++) {
        const radio = m.altura * (0.16 + 0.24 * suavizar(edad, 1)) * (0.8 + (i % 3) * 0.2);
        const x = m.x + ((i - 2) / 4) * m.grueso * (0.7 + 0.4 * suavizar(edad, 1));
        const y = suelo - m.altura * (0.08 + 0.22 * suavizar(edad, 1.4)) * (1 + (i % 2) * 0.5);
        ctx.drawImage(IMAGENES[3][i % 3], x - radio * 1.4, y - radio * 1.4, radio * 2.8, radio * 2.8);
    }
    ctx.globalAlpha = 1;
}

// En mar abierto no hay suelo ni ciudad: solo agua que refleja el fuego
function dibujarMar(t, brillo) {
    const agua = ctx.createLinearGradient(0, suelo, 0, alto);
    agua.addColorStop(0, `rgb(${40 + 150 * brillo}, ${8 + 50 * brillo}, ${8 + 14 * brillo})`);
    agua.addColorStop(1, '#060203');
    ctx.fillStyle = agua;
    ctx.fillRect(-MARGEN, suelo - 1, ancho + MARGEN * 2, alto - suelo + MARGEN * 2);
    for (let i = 0; i < 46; i++) {
        const cerca = ((i * 0.618) % 1) ** 1.5;
        const y = suelo + 3 + cerca * (alto - suelo);
        const x = centro + Math.sin(i * 12.9 + t * 0.35) * ancho * (0.1 + 0.42 * ((i * 0.37) % 1));
        ctx.fillStyle = `rgba(255, ${120 + 70 * brillo}, ${80 + 40 * brillo}, ${(0.12 + 0.4 * brillo) * (0.6 + 0.4 * Math.sin(t * 2 + i))})`;
        ctx.fillRect(x, y, ancho * (0.02 + 0.09 * cerca), 1 + 2 * cerca);
    }
}


// Antes de la explosión
// ---------------------------------------------------------------------------

function pintarNoche() {
    noche = document.createElement('canvas');
    noche.width = lienzo.width;
    noche.height = lienzo.height;
    const c = noche.getContext('2d');
    c.setTransform(ctx.getTransform());

    const cielo = c.createLinearGradient(0, 0, 0, suelo);
    cielo.addColorStop(0, '#040102');
    cielo.addColorStop(0.6, '#1c0606');
    cielo.addColorStop(1, '#6b1d12');
    c.fillStyle = cielo;
    c.fillRect(0, 0, ancho, alto);
    for (let i = 0; i < 140; i++) {
        c.fillStyle = `rgba(255, 210, 200, ${azar(0.15, 0.8)})`;
        c.fillRect(azar(0, ancho), azar(0, suelo * 0.75), 1.4, 1.4);
    }
    if (EN_EL_MAR) return;

    c.fillStyle = '#160505';
    c.beginPath();
    c.moveTo(0, suelo + 4);
    montanas[0].forEach((y, i) => c.lineTo((i / 60) * ancho, suelo - y * alto));
    c.lineTo(ancho, suelo + 4);
    c.fill();

    const pie = suelo + alto * 0.036;
    edificios.forEach((e) => {
        const [x, grueso, altura] = [e.x * ancho, e.grueso * ancho, e.alto * alto];
        c.fillStyle = '#0b0303';
        c.fillRect(x, pie - altura, grueso + 0.5, altura);
        for (let y = pie - altura + 4; y < pie - 4; y += 6) {
            for (let v = x + 3; v < x + grueso - 3; v += 5) {
                if (Math.random() > 0.42) continue;
                c.fillStyle = `rgba(255, ${azar(150, 205)}, 110, ${azar(0.35, 0.95)})`;
                c.fillRect(v, y, 2, 2.6);
            }
        }
    });
    monumentos.forEach((m) => c.drawImage(m.iluminado, m.x - m.grueso / 2, pie - m.altura, m.grueso, m.altura));
    c.fillStyle = '#0b0303';
    c.fillRect(0, pie - 1, ancho, alto);
}

// t va de -PRELUDIO a 0: tres ojivas caen hacia el horizonte
function dibujarPreludio(t) {
    if (!noche) pintarNoche();
    ctx.drawImage(noche, 0, 0, ancho, alto);
    if (EN_EL_MAR) dibujarMar(t, 0);

    const caida = limitar(1 + t / Math.min(PRELUDIO, 3.2)) ** 1.7;
    if (caida <= 0) return;
    [[0.24, 0], [0.33, 0.07], [0.15, 0.13]].forEach(([desvio, retraso], i) => {
        const avance = limitar(caida - retraso);
        if (avance <= 0) return;
        const punto = (u) => [centro + (1 - u) * ancho * desvio + (i - 1) * 9 * u, -30 + (suelo + 20) * u];
        const [x, y] = punto(avance);
        const [cx, cy] = punto(Math.max(0, avance - 0.3));
        const estela = ctx.createLinearGradient(cx, cy, x, y);
        estela.addColorStop(0, 'rgba(255, 120, 70, 0)');
        estela.addColorStop(1, 'rgba(255, 235, 210, 0.95)');
        ctx.strokeStyle = estela;
        ctx.lineWidth = i ? 2 : 3.5;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();
        const radio = i ? 12 : 22;
        ctx.drawImage(FUEGO, x - radio, y - radio, radio * 2, radio * 2);
    });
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
    if (t < 0) {
        dibujarPreludio(t);
        return;
    }
    const nube = formaDeLaNube(t);
    const golpe = t > MOMENTO_CHOQUE ? Math.exp(-(t - MOMENTO_CHOQUE) / 1.1) : 0;
    const temblor = SIN_MOVIMIENTO ? 0 : 22 * golpe + 3 * Math.exp(-t / 6);

    ctx.save();
    ctx.translate(azar(-temblor, temblor), azar(-temblor, temblor) * 0.7);
    dibujarCielo(t, nube);
    if (EN_EL_MAR) {
        dibujarMar(t, nube.calor);
    } else {
        dibujarMontanas(0, `rgb(${34 + 90 * nube.calor}, 9, 8)`);
        dibujarMontanas(1, `rgb(${20 + 50 * nube.calor}, 6, 6)`);
        dibujarSuelo(t, nube);
    }
    dibujarOndaDeChoque(t);
    dibujarCondensacion(t, nube);
    dibujarNube(t, nube);
    dibujarBrilloInterior(t, nube);
    if (!EN_EL_MAR) dibujarCiudad(t);
    ctx.restore();
    dibujarCeniza(t);
    dibujarFogonazo(t);
}


// Textos en pantalla
// ---------------------------------------------------------------------------

const texto = (id) => document.getElementById(id);
texto('dato-potencia').textContent = NUBE.nombre;
texto('dato-coordenadas').textContent = detonacion.coordenadas;
const lugar = detonacion.lugar ?? 'LUGAR DESCONOCIDO';
texto('dato-lugar').textContent = CIUDAD ? `${CIUDAD.nombre}, ${lugar}` : lugar;
texto('aviso-impacto').textContent = `> DETONACIÓN CONFIRMADA: ${CIUDAD?.nombre ?? lugar}`;
texto('rotulo-ciudad').textContent = CIUDAD?.nombre ?? lugar;
texto('rotulo-pais').textContent = CIUDAD ? lugar : detonacion.coordenadas;

function actualizarTextos(t) {
    document.body.classList.toggle('en-preludio', t < 0);
    if (t < 0) {
        document.body.classList.remove('mostrar-textos');
        return;
    }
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
    noche = null;
    inicio = performance.now() + PRELUDIO * 1000;
    choqueSonado = false;
    // Sirenas en la ciudad y silbido de las ojivas al caer
    clearInterval(sirenas);
    if (PRELUDIO === 0) return;
    Sonido.sirena();
    sirenas = setInterval(() => {
        if (performance.now() < inicio - 900) Sonido.sirena();
        else clearInterval(sirenas);
    }, 1100);
    setTimeout(Sonido.silbido, Math.max(0, PRELUDIO - 2.2) * 1000);
}

let choqueSonado = false;
let sirenas = 0;
let ultimoCuadro = 0;

function animar(ahora) {
    if (!SIN_MOVIMIENTO) requestAnimationFrame(animar);
    Rendimiento.medir(ahora);

    const t = SIN_MOVIMIENTO ? 14 : (ahora - inicio) / 1000;
    const calma = Rendimiento.nivel() === 2 || t > SEGUNDOS_CALMA;
    if (calma && !SIN_MOVIMIENTO && ahora - ultimoCuadro < 1000 / 30 - 4) return;
    ultimoCuadro = ahora;

    if (t > MOMENTO_CHOQUE && !choqueSonado) {
        choqueSonado = true;
        Sonido.explosion();     // el sonido llega después que la luz
    }
    dibujarCuadro(t);
    actualizarTextos(t);
    cuadro++;
}

texto('btnRepetir').addEventListener('click', () => {
    reproducir();
    if (SIN_MOVIMIENTO) animar(performance.now());
});

window.addEventListener('resize', () => {
    ajustarTamano();
    if (SIN_MOVIMIENTO) animar(performance.now());
});
Rendimiento.alCambiar(ajustarTamano);

ajustarTamano();
reproducir();
requestAnimationFrame(animar);
