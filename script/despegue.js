// Escena del despegue: se abren las compuertas, sale el misil y la cámara lo sigue.
// Necesita rendimiento.js, humo.js y sonido.js. Uso: await reproducirDespegue();

const SIN_ANIMACION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DURACION_DESPEGUE = 7.6;      // segundos
const SALIDA = 1.7;                 // el misil empieza a asomar
const IGNICION = 3.1;               // se enciende el motor
const MAXIMO_PARTICULAS = 420;
const HALO_MOTOR = crearResplandor([[0, 'rgba(255, 170, 90, 1)'], [1, 'rgba(200, 30, 10, 0)']]);
let pintorDespegue = null;          // se crea con el primer lanzamiento

function reproducirDespegue() {
    const escena = document.getElementById('escenaDespegue');
    const lienzo = escena.querySelector('canvas');
    const ctx = lienzo.getContext('2d');
    const escala = Rendimiento.escala(1.5);
    const escalaHumo = Math.min(escala, 0.8) * (Rendimiento.nivel() === 2 ? 0.8 : 1);
    pintorDespegue ??= new PintorDeHumo(MAXIMO_PARTICULAS);
    const pintor = pintorDespegue;

    escena.hidden = false;
    const ancho = window.innerWidth;
    const alto = window.innerHeight;
    lienzo.width = ancho * escala;
    lienzo.height = alto * escala;

    pintor.ajustar(ancho * escalaHumo, alto * escalaHumo);

    const suelo = alto * 0.8;
    const centro = ancho / 2;
    const largo = Math.min(alto * 0.46, ancho * 0.95);      // largo del misil
    const grueso = largo * 0.13;
    const boca = { x: grueso * 1.55, y: grueso * 0.42 };    // radios del pozo

    const estrellas = Array.from({ length: 130 }, () => ({
        x: Math.random() * ancho, y: azar(-alto * 1.6, suelo), brillo: azar(0.2, 0.9)
    }));
    const cerros = Array.from({ length: 41 }, () => azar(0.02, 0.11) * alto);
    const particulas = [];
    const sonidos = [
        [0.1, Sonido.sirena], [0.4, Sonido.compuerta], [1.3, Sonido.sirena], [IGNICION, Sonido.motor]
    ];

    let camara = 0;
    let anterior = 0;

    // Altura de la base del misil sobre el suelo
    function alturaMisil(t) {
        if (t < SALIDA) return -largo * 1.05;
        const asomo = limitar((t - SALIDA) / (IGNICION - SALIDA));
        const base = -largo * 1.05 + largo * 0.72 * asomo;
        const vuelo = Math.max(0, t - IGNICION);
        return base + alto * 0.3 * vuelo ** 2;
    }

    function emitir(cantidad, datos) {
        for (let i = 0; i < cantidad && particulas.length < MAXIMO_PARTICULAS; i++) {
            particulas.push({ edad: 0, variante: Math.floor(azar(0, 3)), giro: azar(0, 6), ...datos() });
        }
    }

    function emitirHumo(t, base) {
        if (t > 0.7 && t < IGNICION) {
            // Vapor frío que escapa del pozo
            emitir(1, () => ({
                x: centro + azar(-boca.x, boca.x), y: suelo, vx: azar(-60, 60), vy: azar(-120, -40),
                tamano: azar(12, 26), vida: azar(0.8, 1.6), calor: 0.3, opacidad: 0.3
            }));
        }
        if (t > IGNICION && t < DURACION_DESPEGUE) {
            // Chorro del motor
            emitir(7, () => ({
                x: centro + azar(-grueso * 0.3, grueso * 0.3), y: suelo - base,
                vx: azar(-45, 45), vy: azar(120, 320), tamano: azar(grueso * 0.35, grueso * 0.75),
                vida: azar(1.2, 2.6), calor: 1
            }));
        }
        if (t > IGNICION && t < IGNICION + 1.6) {
            // El humo rebota contra el suelo y se abre hacia los lados
            emitir(6, () => {
                const lado = Math.random() < 0.5 ? -1 : 1;
                return {
                    x: centro + lado * boca.x, y: suelo - azar(0, 12), vx: lado * azar(160, 620), vy: azar(-120, -5),
                    tamano: azar(34, 80), vida: azar(2, 4), calor: 0.72
                };
            });
        }
    }

    function dibujarParticulas(segundos, temblorX, temblorY) {
        pintor.empezar();
        for (let i = particulas.length - 1; i >= 0; i--) {
            const p = particulas[i];
            p.edad += segundos;
            if (p.edad >= p.vida) { particulas.splice(i, 1); continue; }

            const freno = Math.exp(-1.5 * segundos);
            p.vx *= freno;
            p.vy = p.vy * freno - 14 * segundos;
            p.x += p.vx * segundos;
            p.y = Math.min(suelo + 14, p.y + p.vy * segundos);

            const vida = p.edad / p.vida;
            const radio = p.tamano * (1 + vida * 2.2);
            const tono = limitar(p.calor * Math.exp(-p.edad * 1.7) + 0.16) * (TONOS - 1);
            pintor.agregar(
                (p.x + temblorX) * escalaHumo, (p.y + camara + temblorY) * escalaHumo, radio * escalaHumo,
                p.giro + p.edad * 0.4, tono, p.variante, (1 - vida) * (p.opacidad ?? 0.85)
            );
        }
        pintor.terminar();
        ctx.drawImage(pintor.lienzo, -temblorX, -camara - temblorY, ancho, alto);
    }

    function dibujarCielo(fuego) {
        pintarCielo(ctx, -60, -camara - 60, ancho + 120, alto + 120, (c) => {
            const cielo = c.createLinearGradient(0, -alto * 1.6, 0, suelo);
            cielo.addColorStop(0, '#020101');
            cielo.addColorStop(1, `rgb(${46 + 90 * fuego}, ${9 + 26 * fuego}, ${9 + 6 * fuego})`);
            c.fillStyle = cielo;
            c.fillRect(-60, -camara - 60, ancho + 120, alto + 120);
        });
        estrellas.forEach((e) => {
            ctx.fillStyle = `rgba(255, 190, 180, ${e.brillo})`;
            ctx.fillRect(e.x, e.y - camara * 0.75, 1.6, 1.6);   // se mueven menos: están lejos
        });
        ctx.fillStyle = '#0d0404';
        ctx.beginPath();
        ctx.moveTo(-60, suelo);
        cerros.forEach((y, i) => ctx.lineTo(-60 + (i / 40) * (ancho + 120), suelo - y));
        ctx.lineTo(ancho + 60, suelo);
        ctx.fill();
    }

    function dibujarSuelo(t, fuego) {
        const terreno = ctx.createLinearGradient(0, suelo, 0, alto);
        terreno.addColorStop(0, `rgb(${34 + 130 * fuego}, ${10 + 44 * fuego}, ${9 + 14 * fuego})`);
        terreno.addColorStop(1, '#070202');
        ctx.fillStyle = terreno;
        ctx.fillRect(-60, suelo - 2, ancho + 120, alto - suelo + 80);

        // Interior del pozo, iluminado desde abajo
        const luz = limitar(t / 1.6);
        const pozo = ctx.createRadialGradient(centro, suelo + boca.y, 0, centro, suelo + 4, boca.x);
        pozo.addColorStop(0, `rgba(255, ${90 + 120 * fuego}, ${50 + 90 * fuego}, ${luz})`);
        pozo.addColorStop(1, '#1a0404');
        ctx.fillStyle = pozo;
        ctx.beginPath(); ctx.ellipse(centro, suelo + boca.y, boca.x, boca.y, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#f71f1f';
        ctx.lineWidth = 3;
        ctx.stroke();
    }

    function dibujarCompuertas(t) {
        const abertura = limitar((t - 0.3) / 1.3) ** 1.5;
        [-1, 1].forEach((lado) => {
            ctx.save();
            ctx.translate(centro + lado * boca.x * 1.05 * abertura, suelo + boca.y);
            ctx.beginPath();
            ctx.ellipse(0, 0, boca.x * 1.04, boca.y * 1.06, 0, lado > 0 ? -Math.PI / 2 : Math.PI / 2, lado > 0 ? Math.PI / 2 : Math.PI * 1.5);
            ctx.closePath();
            ctx.fillStyle = '#2b1010';
            ctx.fill();
            ctx.clip();
            ctx.strokeStyle = 'rgba(247, 31, 31, 0.8)';
            ctx.lineWidth = 7;
            for (let x = -boca.x * 1.4; x < boca.x * 1.4; x += 20) {
                ctx.beginPath(); ctx.moveTo(x, boca.y * 1.1); ctx.lineTo(x + boca.y, -boca.y * 1.1); ctx.stroke();
            }
            ctx.restore();
        });
    }

    function dibujarLuces(t) {
        [-1, 1].forEach((lado) => {
            const x = centro + lado * boca.x * 3;
            const giro = Math.cos(t * 5 + (lado > 0 ? 0 : Math.PI));
            ctx.fillStyle = '#120505';
            ctx.fillRect(x - 3, suelo - 46, 6, 50);
            ctx.fillStyle = `rgba(247, 31, 31, ${0.1 + 0.16 * Math.abs(giro)})`;
            ctx.beginPath(); ctx.moveTo(x, suelo - 50);
            ctx.lineTo(x + giro * 340, suelo - 135); ctx.lineTo(x + giro * 340, suelo + 12); ctx.fill();
            ctx.fillStyle = '#ff5a4a';
            ctx.beginPath(); ctx.arc(x, suelo - 50, 7, 0, Math.PI * 2); ctx.fill();
        });
    }

    // Bajo tierra solo se ve lo que cabe en la boca del pozo
    function recortarBajoTierra() {
        ctx.beginPath();
        ctx.rect(-60, -alto * 40, ancho + 120, alto * 40 + suelo + boca.y);
        ctx.ellipse(centro, suelo + boca.y, boca.x, boca.y, 0, 0, Math.PI * 2);
        ctx.clip();
    }

    function dibujarMisil(base, fuego) {
        ctx.save();
        recortarBajoTierra();
        ctx.translate(centro, suelo - base);

        const metal = ctx.createLinearGradient(-grueso / 2, 0, grueso / 2, 0);
        metal.addColorStop(0, '#3a2a2a');
        metal.addColorStop(0.35, '#e6d6d2');
        metal.addColorStop(0.6, '#a89490');
        metal.addColorStop(1, '#2c1c1c');

        ctx.fillStyle = '#7d1010';
        [-1, 1].forEach((lado) => {
            ctx.beginPath();
            ctx.moveTo(lado * grueso * 0.45, -largo * 0.2);
            ctx.lineTo(lado * grueso * 1.05, largo * 0.015);
            ctx.lineTo(lado * grueso * 0.45, -largo * 0.02);
            ctx.fill();
        });

        ctx.fillStyle = metal;
        ctx.beginPath();
        ctx.moveTo(-grueso / 2, 0);
        ctx.lineTo(-grueso / 2, -largo * 0.74);
        ctx.quadraticCurveTo(-grueso * 0.42, -largo * 0.9, 0, -largo);
        ctx.quadraticCurveTo(grueso * 0.42, -largo * 0.9, grueso / 2, -largo * 0.74);
        ctx.lineTo(grueso / 2, 0);
        ctx.fill();

        ctx.globalAlpha = 0.85;
        ctx.fillStyle = '#c91818';
        [[0.72, 0.03], [0.24, 0.02], [0.02, 0.03]].forEach(([y, h]) =>
            ctx.fillRect(-grueso / 2, -largo * (y + h), grueso, largo * h));
        ctx.fillStyle = '#1a0808';
        ctx.font = `bold ${grueso * 0.7}px Courier New`;
        ctx.textAlign = 'center';
        ctx.fillText('E', 0, -largo * 0.5);
        ctx.globalAlpha = 1;

        // El fuego ilumina la parte baja
        const reflejo = ctx.createLinearGradient(0, 0, 0, -largo * 0.6);
        reflejo.addColorStop(0, `rgba(255, 120, 40, ${0.75 * fuego})`);
        reflejo.addColorStop(1, 'rgba(255, 60, 20, 0)');
        ctx.fillStyle = reflejo;
        ctx.fillRect(-grueso / 2, -largo * 0.6, grueso, largo * 0.6);
        ctx.restore();
    }

    function dibujarLlama(base, fuego) {
        if (fuego <= 0) return;
        const y = suelo - base;
        const alcance = grueso * azar(4.4, 5.2);
        ctx.save();
        recortarBajoTierra();
        ctx.globalCompositeOperation = 'lighter';
        const llama = ctx.createLinearGradient(0, y, 0, y + alcance);
        llama.addColorStop(0, 'rgba(255, 250, 225, 1)');
        llama.addColorStop(0.25, 'rgba(255, 185, 80, 0.95)');
        llama.addColorStop(1, 'rgba(230, 40, 10, 0)');
        ctx.fillStyle = llama;
        ctx.beginPath();
        ctx.moveTo(centro - grueso * 0.36, y);
        ctx.quadraticCurveTo(centro - grueso * 0.75, y + alcance * 0.4, centro, y + alcance);
        ctx.quadraticCurveTo(centro + grueso * 0.75, y + alcance * 0.4, centro + grueso * 0.36, y);
        ctx.fill();
        ctx.globalAlpha = 0.6 * fuego;
        ctx.drawImage(HALO_MOTOR, centro - largo * 1.1, y + grueso - largo * 1.1, largo * 2.2, largo * 2.2);
        ctx.restore();
    }

    function dibujar(t, segundos) {
        const base = alturaMisil(t);
        const fuego = limitar((t - IGNICION) / 0.25);
        const temblor = SIN_ANIMACION ? 0 : 9 * fuego * Math.exp(-(t - IGNICION) / 2.4);

        // La cámara sube cuando el misil pasa de la mitad de la pantalla
        camara = Math.max(0, base + largo * 0.5 - alto * 0.42) * 0.93;
        while (sonidos.length && t >= sonidos[0][0]) sonidos.shift()[1]();
        emitirHumo(t, base);

        ctx.setTransform(escala, 0, 0, escala, 0, 0);
        const temblorX = azar(-temblor, temblor);
        const temblorY = azar(-temblor, temblor);
        ctx.translate(temblorX, camara + temblorY);
        const brilloSuelo = fuego * Math.exp(-Math.max(0, base) / alto);
        dibujarCielo(brilloSuelo);
        dibujarLuces(t);
        dibujarSuelo(t, brilloSuelo);
        dibujarCompuertas(t);
        dibujarMisil(base, fuego);
        dibujarParticulas(segundos, temblorX, temblorY);
        dibujarLlama(base, fuego);

        // Fundido a negro al final
        ctx.setTransform(escala, 0, 0, escala, 0, 0);
        ctx.fillStyle = `rgba(5, 2, 3, ${limitar((t - DURACION_DESPEGUE + 0.8) / 0.8)})`;
        ctx.fillRect(0, 0, ancho, alto);
    }

    return new Promise((resolver) => {
        const inicio = performance.now();
        let saltar = false;
        const pedirSalto = () => { saltar = true; };

        escena.addEventListener('pointerdown', pedirSalto);
        document.addEventListener('keydown', pedirSalto);

        function cuadro(ahora) {
            const t = Math.max(0, (ahora - inicio) / 1000);
            if (t >= DURACION_DESPEGUE || saltar) {
                escena.removeEventListener('pointerdown', pedirSalto);
                document.removeEventListener('keydown', pedirSalto);
                escena.hidden = true;
                resolver();
                return;
            }
            requestAnimationFrame(cuadro);
            Rendimiento.medir(ahora);
            if (Rendimiento.nivel() === 2 && t - anterior < 0.029) return;      // 30 cuadros por segundo
            dibujar(t, Math.min(0.05, t - anterior));
            anterior = t;
        }
        requestAnimationFrame(cuadro);
    });
}
