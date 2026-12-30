// Globo terráqueo giratorio con las costas reales y los impactos
// (necesita mapa.js, mundo.js y rendimiento.js)

const globo = document.getElementById('globo3D');
const ctxGlobo = globo.getContext('2d');
const esfera = document.createElement('canvas');        // fondo de la esfera, se pinta una sola vez
const RAD = Math.PI / 180;
const INCLINACION = 18 * RAD;
const SENO_INCLINACION = Math.sin(INCLINACION);
const COSENO_INCLINACION = Math.cos(INCLINACION);
const GRADOS_POR_SEGUNDO = 9;

let anchoGlobo, altoGlobo, radioGlobo;

function ajustarGlobo() {
    const escala = Rendimiento.escala(1.5, 0.85);
    anchoGlobo = globo.offsetWidth;
    altoGlobo = globo.offsetHeight;
    globo.width = esfera.width = anchoGlobo * escala;
    globo.height = esfera.height = altoGlobo * escala;
    ctxGlobo.setTransform(escala, 0, 0, escala, 0, 0);
    radioGlobo = Math.min(anchoGlobo, altoGlobo) * 0.44;

    const c = esfera.getContext('2d');
    c.setTransform(escala, 0, 0, escala, 0, 0);
    const luz = c.createRadialGradient(
        anchoGlobo / 2 - radioGlobo * 0.35, altoGlobo / 2 - radioGlobo * 0.35, 0,
        anchoGlobo / 2, altoGlobo / 2, radioGlobo
    );
    luz.addColorStop(0, '#3a0a0a');
    luz.addColorStop(1, '#0a0303');
    c.fillStyle = luz;
    c.strokeStyle = '#f71f1f';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(anchoGlobo / 2, altoGlobo / 2, radioGlobo, 0, Math.PI * 2);
    c.fill();
    c.stroke();
}

// Convierte [lon, lat, lon, lat...] en puntos de una esfera [x, y, z, x, y, z...].
// Se hace una vez: después, girar el globo solo cuesta unas multiplicaciones
function aEsfera(linea) {
    const puntos = new Float32Array((linea.length / 2) * 3);
    for (let i = 0, k = 0; i < linea.length; i += 2) {
        const lon = linea[i] * RAD;
        const lat = linea[i + 1] * RAD;
        puntos[k++] = Math.cos(lat) * Math.sin(lon);
        puntos[k++] = Math.sin(lat);
        puntos[k++] = Math.cos(lat) * Math.cos(lon);
    }
    return puntos;
}

const REJILLA = [];
for (let lat = -60; lat <= 60; lat += 30) {
    REJILLA.push(aEsfera(Array.from({ length: 73 }, (_, i) => [i * 5 - 180, lat]).flat()));
}
for (let lon = -180; lon < 180; lon += 30) {
    REJILLA.push(aEsfera(Array.from({ length: 35 }, (_, i) => [lon, i * 5 - 85]).flat()));
}
const COSTAS_ESFERA = COSTAS.map(aEsfera);

// Dibuja la parte de las líneas que queda en la cara visible
function trazarLineas(lineas, seno, coseno) {
    const cx = anchoGlobo / 2;
    const cy = altoGlobo / 2;
    ctxGlobo.beginPath();
    for (const puntos of lineas) {
        let dibujando = false;
        for (let i = 0; i < puntos.length; i += 3) {
            const fondo = puntos[i + 2] * coseno - puntos[i] * seno;
            const y = puntos[i + 1];
            if (y * SENO_INCLINACION + fondo * COSENO_INCLINACION <= 0) { dibujando = false; continue; }
            const px = cx + radioGlobo * (puntos[i] * coseno + puntos[i + 2] * seno);
            const py = cy - radioGlobo * (y * COSENO_INCLINACION - fondo * SENO_INCLINACION);
            if (dibujando) ctxGlobo.lineTo(px, py);
            else ctxGlobo.moveTo(px, py);
            dibujando = true;
        }
    }
    ctxGlobo.stroke();
}

function dibujarSatelite(ahora, fase, inclinacion) {
    const angulo = ahora / 2600 + fase;
    const x = Math.cos(angulo) * radioGlobo * 1.18;
    const y = Math.sin(angulo) * radioGlobo * 0.32;
    if (Math.sin(angulo) < 0 && Math.abs(x) < radioGlobo) return;   // pasa por detrás
    ctxGlobo.save();
    ctxGlobo.translate(anchoGlobo / 2, altoGlobo / 2);
    ctxGlobo.rotate(inclinacion);
    ctxGlobo.fillStyle = '#ffffff';
    ctxGlobo.fillRect(x - 2.5, y - 2.5, 5, 5);
    ctxGlobo.fillStyle = '#f71f1f';
    ctxGlobo.fillRect(x - 11, y - 1.5, 6, 3);
    ctxGlobo.fillRect(x + 5, y - 1.5, 6, 3);
    ctxGlobo.restore();
}

const impactos = Mundo.leer().map(({ lon, lat, potencia }) => ({
    punto: aEsfera([lon, lat]), radio: { 100: 9, 1000: 14, 50000: 24 }[potencia] ?? 12
}));

function dibujarImpactos(ahora, seno, coseno) {
    const pulso = 0.6 + 0.4 * Math.sin(ahora / 350);
    impactos.forEach(({ punto, radio }) => {
        const fondo = punto[2] * coseno - punto[0] * seno;
        if (punto[1] * SENO_INCLINACION + fondo * COSENO_INCLINACION <= 0) return;
        const x = anchoGlobo / 2 + radioGlobo * (punto[0] * coseno + punto[2] * seno);
        const y = altoGlobo / 2 - radioGlobo * (punto[1] * COSENO_INCLINACION - fondo * SENO_INCLINACION);
        const brillo = ctxGlobo.createRadialGradient(x, y, 0, x, y, radio);
        brillo.addColorStop(0, `rgba(255, 230, 190, ${pulso})`);
        brillo.addColorStop(0.3, `rgba(255, 110, 40, ${pulso * 0.85})`);
        brillo.addColorStop(1, 'rgba(247, 31, 31, 0)');
        ctxGlobo.fillStyle = brillo;
        ctxGlobo.beginPath(); ctxGlobo.arc(x, y, radio, 0, Math.PI * 2); ctxGlobo.fill();
    });
}

function dibujarGlobo(ahora) {
    const giro = (ahora / 1000) * GRADOS_POR_SEGUNDO * RAD;
    const seno = Math.sin(giro);
    const coseno = Math.cos(giro);

    ctxGlobo.clearRect(0, 0, anchoGlobo, altoGlobo);
    ctxGlobo.drawImage(esfera, 0, 0, anchoGlobo, altoGlobo);

    ctxGlobo.strokeStyle = 'rgba(247, 31, 31, 0.22)';
    ctxGlobo.lineWidth = 1;
    trazarLineas(REJILLA, seno, coseno);
    ctxGlobo.strokeStyle = '#ff5a4a';
    ctxGlobo.lineWidth = 1.4;
    trazarLineas(COSTAS_ESFERA, seno, coseno);

    dibujarImpactos(ahora, seno, coseno);
    dibujarSatelite(ahora, 0, -0.35);
    dibujarSatelite(ahora, 2.4, 0.5);
}

alRedimensionar(globo, ajustarGlobo);
Rendimiento.alCambiar(ajustarGlobo);
ajustarGlobo();
animarVisible(globo, dibujarGlobo);

// Quien haya bajado al Sector 7 encontrará a alguien más en la lista
if (localStorage.getItem('sector7_visto')) {
    document.getElementById('personal').textContent = 'PERSONAL REGISTRADO: 10';
}
