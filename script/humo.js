// Piezas comunes del despegue y de la explosión: números al azar y bocanadas de humo

const TONOS = 14;               // del humo frío al fuego blanco

const azar = (min, max) => min + Math.random() * (max - min);
const limitar = (valor, min = 0, max = 1) => Math.min(max, Math.max(min, valor));
const suavizar = (t, duracion) => 1 - Math.exp(-Math.max(0, t) / duracion);


// Bocanadas de humo ya pintadas, una por cada tono de temperatura
// ---------------------------------------------------------------------------

function colorDeTono(i) {
    const escala = [
        [20, 6, 7], [40, 11, 10], [68, 17, 13], [104, 25, 16], [150, 36, 18],
        [200, 56, 20], [240, 92, 28], [255, 142, 50], [255, 196, 104], [255, 240, 205]
    ];
    const posicion = (i / (TONOS - 1)) * (escala.length - 1);
    const base = Math.min(escala.length - 2, Math.floor(posicion));
    return escala[base].map((valor, k) => Math.round(valor + (escala[base + 1][k] - valor) * (posicion - base)));
}

function pintarBocanada(tono) {
    const lado = 128;
    const imagen = document.createElement('canvas');
    imagen.width = imagen.height = lado;
    const p = imagen.getContext('2d');
    const [r, g, b] = colorDeTono(tono);

    // Varios bultos con luz arriba a la izquierda le dan aspecto de coliflor
    for (let i = 0; i < 26; i++) {
        const angulo = azar(0, Math.PI * 2);
        const lejos = Math.sqrt(Math.random()) * lado * 0.27;
        const x = lado / 2 + Math.cos(angulo) * lejos;
        const y = lado / 2 + Math.sin(angulo) * lejos;
        const radio = azar(0.12, 0.2) * lado;
        const luz = 1.28 - (y / lado) * 0.62 + azar(-0.08, 0.08);
        const bulto = p.createRadialGradient(x - radio * 0.3, y - radio * 0.35, 0, x, y, radio);
        bulto.addColorStop(0, `rgba(${r * luz}, ${g * luz}, ${b * luz}, 0.55)`);
        bulto.addColorStop(0.6, `rgba(${r * luz * 0.86}, ${g * luz * 0.56}, ${b * luz * 0.34}, 0.34)`);
        bulto.addColorStop(1, `rgba(${r * 0.6}, ${g * 0.25}, ${b * 0.12}, 0)`);
        p.fillStyle = bulto;
        p.beginPath(); p.arc(x, y, radio, 0, Math.PI * 2); p.fill();
    }
    return imagen;
}

const IMAGENES = Array.from({ length: TONOS }, (_, tono) => [0, 1, 2].map(() => pintarBocanada(tono)));
