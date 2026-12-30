// Monitores de la página principal: cuatro escenas dibujadas por código
// (necesita rendimiento.js)

const ROJO_CAMARA = '247, 31, 31';
const CUADROS_POR_SEGUNDO = 14;     // pocos, como una cámara de seguridad vieja

const LINEAS_REGISTRO = [
    'PUERTA 04 ........ CERRADA', 'PRESIÓN SILO ..... 1.02 ATM', 'REACTOR B ........ 87 %',
    'ALFA-6 ........... EN RUTA', 'CHARLIE-9 ........ SIN SEÑAL', 'SECTOR 7 ......... ????',
    'FILTRO DE AIRE ... 61 %', 'RADIACIÓN EXT .... 14 RAD', 'PUERTA 07 ........ ABIERTA',
    'PUERTA 07 ........ CERRADA', 'MOVIMIENTO NIVEL 5'
];

const APARICION = localStorage.getItem('sector7_visto') ? 5 : 9.6;   // tras visitar el Sector 7 se deja ver más

const LADO_NIEVE = 60;
const nieve = { lienzo: document.createElement('canvas') };
nieve.lienzo.width = nieve.lienzo.height = LADO_NIEVE;
nieve.ctx = nieve.lienzo.getContext('2d', { willReadFrequently: true });
nieve.pixeles = nieve.ctx.createImageData(LADO_NIEVE, LADO_NIEVE);

const escenas = {
    // Pasillo del búnker en perspectiva, con una lámpara que falla
    pasillo(c, w, h, t) {
        const cx = w / 2, cy = h * 0.47;
        const luz = Math.sin(t * 9) + Math.sin(t * 23) > 1.2 ? 0.35 : 1;
        for (let i = 0; i < 9; i++) {
            const lejos = 1 / (1 + ((i + 1 - (t * 0.35) % 1) * 0.55));
            const mw = w * 0.62 * lejos, mh = h * 0.6 * lejos;
            c.strokeStyle = `rgba(${ROJO_CAMARA}, ${lejos * 0.95 * luz})`;
            c.lineWidth = 1 + 2 * lejos;
            c.strokeRect(cx - mw, cy - mh, mw * 2, mh * 2);
            c.fillStyle = `rgba(255, 210, 190, ${lejos * 0.7 * luz})`;
            c.fillRect(cx - mw * 0.16, cy - mh + 2, mw * 0.32, 3 * lejos + 1);
        }
        c.strokeStyle = `rgba(${ROJO_CAMARA}, ${0.5 * luz})`;
        c.lineWidth = 1;
        [[0, 0], [w, 0], [w, h], [0, h]].forEach(([x, y]) => {
            c.beginPath(); c.moveTo(x, y); c.lineTo(cx + (x - cx) * 0.12, cy + (y - cy) * 0.12); c.stroke();
        });
        // Algo cruza el fondo de vez en cuando
        const paso = (t % 13) - 11;
        if (paso > 0) {
            c.fillStyle = '#000000';
            c.fillRect(cx - w * 0.09 + paso * w * 0.08, cy - h * 0.045, w * 0.022, h * 0.1);
        }
    },

    registros(c, w, h, t) {
        const alto = Math.max(11, h / 15);
        const inicio = 34;          // deja libre el rótulo de la cámara
        const primera = Math.floor(t * 1.4);
        // La línea más larga (30 letras) cabe siempre a lo ancho
        c.font = `${Math.min(alto * 0.72, (w - 20) / (30 * 0.6))}px Courier New`;
        for (let i = 0; i < Math.floor((h - inicio) / alto); i++) {
            const linea = LINEAS_REGISTRO[(primera + i) % LINEAS_REGISTRO.length];
            c.fillStyle = linea.includes('7') || linea.includes('SIN') ? '#ffffff' : `rgba(${ROJO_CAMARA}, 0.85)`;
            c.fillText(`> ${linea}`, 10, inicio + alto * (i + 0.7));
        }
    },

    // Exterior: páramo con antena y luz de búsqueda
    exterior(c, w, h, t) {
        const suelo = h * 0.72;
        const luz = w / 2 + Math.sin(t * 0.5) * w * 0.42;
        const haz = c.createLinearGradient(0, 0, 0, suelo);
        haz.addColorStop(0, `rgba(${ROJO_CAMARA}, 0.05)`);
        haz.addColorStop(1, `rgba(${ROJO_CAMARA}, 0.4)`);
        c.fillStyle = haz;
        c.beginPath(); c.moveTo(w * 0.8, h * 0.26); c.lineTo(luz - w * 0.13, suelo); c.lineTo(luz + w * 0.13, suelo); c.fill();
        c.strokeStyle = `rgba(${ROJO_CAMARA}, 0.9)`;
        c.lineWidth = 1.5;
        c.beginPath();
        for (let x = 0; x <= w; x += 6) {
            c.lineTo(x, suelo - Math.abs(Math.sin(x * 0.021) * 22 + Math.sin(x * 0.057) * 9));
        }
        c.stroke();
        c.beginPath();
        c.moveTo(w * 0.74, suelo); c.lineTo(w * 0.8, h * 0.24); c.lineTo(w * 0.86, suelo);
        for (let i = 1; i < 6; i++) {
            const y = h * 0.24 + (suelo - h * 0.24) * (i / 6);
            c.moveTo(w * 0.8 - w * 0.01 * i, y); c.lineTo(w * 0.8 + w * 0.01 * i, y);
        }
        for (let i = 0; i < 7; i++) {
            const y = suelo + (h - suelo) * (i / 7) ** 1.6;
            c.moveTo(0, y); c.lineTo(w, y);
        }
        c.stroke();
        if (Math.floor(t * 1.5) % 2) {
            c.fillStyle = '#ffffff';
            c.beginPath(); c.arc(w * 0.8, h * 0.23, 3, 0, Math.PI * 2); c.fill();
        }
    },

    // Cámara averiada: estática y, a ratos, una silueta
    estatica(c, w, h, t) {
        // La estática se calcula en un lienzo diminuto y se amplía
        const { data } = nieve.pixeles;
        for (let i = 0; i < data.length; i += 4) {
            data[i] = 247;
            data[i + 1] = data[i + 2] = 31;
            data[i + 3] = Math.random() * 107;
        }
        nieve.ctx.putImageData(nieve.pixeles, 0, 0);
        c.imageSmoothingEnabled = false;
        c.drawImage(nieve.lienzo, 0, 0, w, h);
        if (t % 11 > APARICION) {
            c.fillStyle = 'rgba(0, 0, 0, 0.8)';
            c.beginPath(); c.arc(w / 2, h * 0.42, w * 0.09, 0, Math.PI * 2); c.fill();
            c.beginPath(); c.ellipse(w / 2, h * 0.83, w * 0.21, h * 0.3, 0, 0, Math.PI * 2); c.fill();
        }
        c.fillStyle = '#ffffff';
        c.font = 'bold 14px Courier New';
        c.textAlign = 'center';
        if (Math.floor(t * 1.3) % 2) c.fillText('SEÑAL PERDIDA', w / 2, h * 0.94);
    }
};

document.querySelectorAll('[data-escena]').forEach((pantalla) => {
    const c = pantalla.getContext('2d');
    const escena = escenas[pantalla.dataset.escena];

    function ajustar() {
        pantalla.width = pantalla.offsetWidth;
        pantalla.height = pantalla.offsetHeight;
    }

    alRedimensionar(pantalla, ajustar);
    ajustar();
    animarVisible(pantalla, (ahora) => {
        c.clearRect(0, 0, pantalla.width, pantalla.height);
        c.textAlign = 'left';
        escena(c, pantalla.width, pantalla.height, ahora / 1000);
    }, CUADROS_POR_SEGUNDO);
});
