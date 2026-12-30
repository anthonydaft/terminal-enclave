// Globo terráqueo giratorio con las costas reales y los impactos (necesita mapa.js y mundo.js)

const globo = document.getElementById('globo3D');
const ctxGlobo = globo.getContext('2d');
const RAD = Math.PI / 180;
const INCLINACION = 18 * RAD;
const GRADOS_POR_SEGUNDO = 9;

let anchoGlobo, altoGlobo, radioGlobo;

function ajustarGlobo() {
    const escala = Math.min(window.devicePixelRatio || 1, 2);
    anchoGlobo = globo.offsetWidth;
    altoGlobo = globo.offsetHeight;
    globo.width = anchoGlobo * escala;
    globo.height = altoGlobo * escala;
    ctxGlobo.setTransform(escala, 0, 0, escala, 0, 0);
    radioGlobo = Math.min(anchoGlobo, altoGlobo) * 0.44;
}

// Convierte longitud y latitud en un punto de la pantalla; z > 0 es la cara visible
function proyectar(lon, lat, giro) {
    const l = (lon + giro) * RAD;
    const x = Math.cos(lat * RAD) * Math.sin(l);
    const y = Math.sin(lat * RAD);
    const z = Math.cos(lat * RAD) * Math.cos(l);
    return {
        x: anchoGlobo / 2 + radioGlobo * x,
        y: altoGlobo / 2 - radioGlobo * (y * Math.cos(INCLINACION) - z * Math.sin(INCLINACION)),
        z: y * Math.sin(INCLINACION) + z * Math.cos(INCLINACION)
    };
}

function trazarLinea(puntos, giro) {
    let dibujando = false;
    for (let i = 0; i < puntos.length; i += 2) {
        const p = proyectar(puntos[i], puntos[i + 1], giro);
        if (p.z <= 0) { dibujando = false; continue; }
        if (dibujando) ctxGlobo.lineTo(p.x, p.y);
        else ctxGlobo.moveTo(p.x, p.y);
        dibujando = true;
    }
}

const REJILLA = [];
for (let lat = -60; lat <= 60; lat += 30) {
    REJILLA.push(Array.from({ length: 73 }, (_, i) => [i * 5 - 180, lat]).flat());
}
for (let lon = -180; lon < 180; lon += 30) {
    REJILLA.push(Array.from({ length: 35 }, (_, i) => [lon, i * 5 - 85]).flat());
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

const lanzamientos = Mundo.leer();

function dibujarImpactos(ahora, giro) {
    const pulso = 0.6 + 0.4 * Math.sin(ahora / 350);
    lanzamientos.forEach(({ lon, lat, potencia }) => {
        const { x, y, z } = proyectar(lon, lat, giro);
        if (z <= 0) return;
        const radio = { 100: 9, 1000: 14, 50000: 24 }[potencia] ?? 12;
        const brillo = ctxGlobo.createRadialGradient(x, y, 0, x, y, radio);
        brillo.addColorStop(0, `rgba(255, 230, 190, ${pulso})`);
        brillo.addColorStop(0.3, `rgba(255, 110, 40, ${pulso * 0.85})`);
        brillo.addColorStop(1, 'rgba(247, 31, 31, 0)');
        ctxGlobo.fillStyle = brillo;
        ctxGlobo.beginPath(); ctxGlobo.arc(x, y, radio, 0, Math.PI * 2); ctxGlobo.fill();
    });
}

function dibujarGlobo(ahora) {
    const giro = (ahora / 1000) * GRADOS_POR_SEGUNDO;
    ctxGlobo.clearRect(0, 0, anchoGlobo, altoGlobo);

    const esfera = ctxGlobo.createRadialGradient(
        anchoGlobo / 2 - radioGlobo * 0.35, altoGlobo / 2 - radioGlobo * 0.35, 0,
        anchoGlobo / 2, altoGlobo / 2, radioGlobo
    );
    esfera.addColorStop(0, '#3a0a0a');
    esfera.addColorStop(1, '#0a0303');
    ctxGlobo.fillStyle = esfera;
    ctxGlobo.strokeStyle = '#f71f1f';
    ctxGlobo.lineWidth = 2;
    ctxGlobo.beginPath();
    ctxGlobo.arc(anchoGlobo / 2, altoGlobo / 2, radioGlobo, 0, Math.PI * 2);
    ctxGlobo.fill();
    ctxGlobo.stroke();

    ctxGlobo.strokeStyle = 'rgba(247, 31, 31, 0.22)';
    ctxGlobo.lineWidth = 1;
    ctxGlobo.beginPath();
    REJILLA.forEach((linea) => trazarLinea(linea, giro));
    ctxGlobo.stroke();

    ctxGlobo.strokeStyle = '#ff5a4a';
    ctxGlobo.lineWidth = 1.4;
    ctxGlobo.beginPath();
    COSTAS.forEach((costa) => trazarLinea(costa, giro));
    ctxGlobo.stroke();

    dibujarImpactos(ahora, giro);
    dibujarSatelite(ahora, 0, -0.35);
    dibujarSatelite(ahora, 2.4, 0.5);

    requestAnimationFrame(dibujarGlobo);
}

window.addEventListener('resize', ajustarGlobo);
ajustarGlobo();
requestAnimationFrame(dibujarGlobo);

// Quien haya bajado al Sector 7 encontrará a alguien más en la lista
if (localStorage.getItem('sector7_visto')) {
    document.getElementById('personal').textContent = 'PERSONAL REGISTRADO: 10';
}
