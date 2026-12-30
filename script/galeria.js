// Radares de la galería. Cada botón abre una ventana propia y cambia su radar
// (necesita ventana.js y sonido.js).

const ROJO_RADAR = '247, 31, 31';
const VUELTA = Math.PI * 2;

const ORDENES = {
    norte: {
        titulo: 'ANCLAJE - SECTOR NORTE',
        lineas: ['FIJANDO COORDENADAS EN BÚNKER ALPHA...', 'CORRIGIENDO DERIVA ORBITAL...'],
        resultado: 'SECTOR A ANCLADO', efecto: 'anclar'
    },
    este: {
        titulo: 'ANCLAJE - SECTOR ESTE',
        lineas: ['FIJANDO COORDENADAS EN ALMACÉN NUCLEAR...', 'DETECTADAS 3 FUENTES DE CALOR NO REGISTRADAS.'],
        resultado: 'SECTOR B ANCLADO', efecto: 'anclar'
    },
    barrido: {
        titulo: 'BARRIDO OBLICUO',
        lineas: ['SINCRONIZANDO ESPECTRO ELECTROMAGNÉTICO...', 'SILO CENTRAL EN EL HAZ PRINCIPAL.'],
        resultado: 'BARRIDO ACELERADO', efecto: 'acelerar'
    },
    lente: {
        titulo: 'CALIBRACIÓN TÉRMICA',
        lineas: ['ENFRIANDO SENSOR INFRARROJO...', 'AJUSTANDO CONTRAMEDIDAS...'],
        resultado: 'LENTE CALIBRADA', efecto: 'enfocar'
    }
};

class Radar {
    constructor(lienzo) {
        this.lienzo = lienzo;
        this.ctx = lienzo.getContext('2d');
        this.angulo = Math.random() * VUELTA;
        this.velocidad = 0.9 + Math.random() * 0.5;     // radianes por segundo
        this.efecto = null;
        this.mensaje = '';
        this.ecos = Array.from({ length: 6 }, () => ({
            angulo: Math.random() * VUELTA, lejos: 0.2 + Math.random() * 0.7, deriva: (Math.random() - 0.5) * 0.05
        }));
    }

    aplicar(efecto, mensaje) {
        this.efecto = efecto;
        this.mensaje = mensaje;
        this.momento = performance.now();
        if (efecto === 'acelerar') this.velocidad = 4;
    }

    dibujar(segundos, ahora) {
        const { lienzo, ctx } = this;
        const lado = lienzo.width = lienzo.height = lienzo.offsetWidth;
        const centro = lado / 2;
        const radio = lado * 0.45;
        const nitidez = this.efecto === 'enfocar' ? 1.8 : 1;

        this.angulo = (this.angulo + this.velocidad * segundos) % VUELTA;
        ctx.translate(centro, centro);

        // Rejilla
        ctx.strokeStyle = `rgba(${ROJO_RADAR}, ${0.22 * nitidez})`;
        ctx.beginPath();
        [1, 0.66, 0.33].forEach((parte) => {
            ctx.moveTo(radio * parte, 0);
            ctx.arc(0, 0, radio * parte, 0, VUELTA);
        });
        ctx.moveTo(-radio, 0); ctx.lineTo(radio, 0);
        ctx.moveTo(0, -radio); ctx.lineTo(0, radio);
        ctx.stroke();

        // Barrido con estela de fósforo
        const estela = ctx.createConicGradient(this.angulo, 0, 0);
        estela.addColorStop(0, `rgba(${ROJO_RADAR}, 0)`);
        estela.addColorStop(0.72, `rgba(${ROJO_RADAR}, 0)`);
        estela.addColorStop(1, `rgba(${ROJO_RADAR}, 0.55)`);
        ctx.fillStyle = estela;
        ctx.beginPath(); ctx.arc(0, 0, radio, 0, VUELTA); ctx.fill();
        ctx.strokeStyle = '#f71f1f';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(this.angulo) * radio, Math.sin(this.angulo) * radio); ctx.stroke();

        // Ecos: brillan cuando pasa el barrido y se apagan poco a poco
        this.ecos.forEach((eco) => {
            eco.angulo += eco.deriva * segundos;
            const desdeElPaso = (this.angulo - eco.angulo + VUELTA * 2) % VUELTA;
            const brillo = Math.max(0, 1 - desdeElPaso / 4.4) * nitidez;
            ctx.fillStyle = `rgba(255, 150, 130, ${brillo})`;
            ctx.beginPath();
            ctx.arc(Math.cos(eco.angulo) * eco.lejos * radio, Math.sin(eco.angulo) * eco.lejos * radio, lado * 0.014, 0, VUELTA);
            ctx.fill();
        });

        if (this.efecto === 'anclar') this.dibujarMarco(radio, ahora);
        if (this.mensaje) {
            ctx.fillStyle = '#ffffff';
            ctx.font = `bold ${Math.max(10, lado * 0.052)}px Courier New`;
            ctx.textAlign = 'center';
            ctx.fillText(this.mensaje, 0, lado * 0.475);
        }
    }

    // Marco que se cierra sobre el primer eco
    dibujarMarco(radio, ahora) {
        const { ctx } = this;
        const eco = this.ecos[0];
        const cierre = Math.min(1, (ahora - this.momento) / 700);
        const lado = radio * (0.55 - 0.42 * cierre);
        ctx.save();
        ctx.translate(Math.cos(eco.angulo) * eco.lejos * radio, Math.sin(eco.angulo) * eco.lejos * radio);
        ctx.rotate((1 - cierre) * 2);
        ctx.strokeStyle = '#ffffff';
        ctx.strokeRect(-lado, -lado, lado * 2, lado * 2);
        ctx.restore();
    }
}

const radares = Array.from(document.querySelectorAll('.canvas-radar'), (lienzo) => new Radar(lienzo));
let anterior = performance.now();

function animarRadares(ahora) {
    const segundos = Math.min(0.1, Math.max(0, (ahora - anterior) / 1000));
    anterior = ahora;
    radares.forEach((radar) => radar.dibujar(segundos, ahora));
    requestAnimationFrame(animarRadares);
}
requestAnimationFrame(animarRadares);

document.querySelectorAll('[data-orden]').forEach((boton, i) => {
    boton.addEventListener('click', async () => {
        const orden = ORDENES[boton.dataset.orden];
        const respuesta = await abrirVentana({
            titulo: orden.titulo,
            lineas: orden.lineas,
            progreso: true,
            botones: [
                { texto: 'CANCELAR', valor: 'cancelar' },
                { texto: 'CONFIRMAR', valor: 'confirmar', principal: true }
            ]
        });

        if (respuesta === 'confirmar') {
            Sonido.fijar();
            radares[i].aplicar(orden.efecto, orden.resultado);
        }
    });
});
