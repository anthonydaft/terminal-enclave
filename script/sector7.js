// Sector 7: un pasillo a oscuras con una linterna que sigue al cursor.
// Los que esperan solo muestran los ojos cuando NO se les ilumina.
// Necesita sonido.js y rendimiento.js.

const lienzo = document.getElementById('pasillo');
const ctx = lienzo.getContext('2d');
const bitacora = document.getElementById('bitacora');
const btnAvanzar = document.getElementById('btnAvanzar');
const MOVIMIENTO_REDUCIDO = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// x: lado del pasillo (-1 a 1). z: distancia. huye: desaparece si se le ilumina
const ETAPAS = [
    { texto: 'NIVEL 5. LAS LUCES NO FUNCIONAN. SOLO TIENES LA LINTERNA.', figuras: [] },
    { texto: 'BITÁCORA DE CHARLIE-9, DÍA 1: "SALIMOS OCHO. TODO NORMAL."', figuras: [] },
    { texto: 'DÍA 2: "RAMOS DICE QUE ALGUIEN CAMINA AL FINAL DE LA FILA."', figuras: [{ x: 0.1, z: 6.5, huye: true }] },
    { texto: 'DÍA 3: "HOY PASAMOS LISTA. CONTESTARON NUEVE."', figuras: [{ x: -0.6, z: 4.6, huye: true }, { x: 0.65, z: 6.2 }] },
    { texto: 'DÍA 4: "NO SABEMOS CUÁL SOBRA. TODOS TENEMOS PLACA."', figuras: [{ x: -0.7, z: 3.6 }, { x: 0.7, z: 4.4 }, { x: 0, z: 7, huye: true }] },
    { texto: 'DÍA 5: "YA NO PASAMOS LISTA."', figuras: [{ x: 0.78, z: 2.7 }, { x: -0.72, z: 3.8 }, { x: 0.5, z: 5 }, { x: -0.4, z: 6 }] },
    {
        texto: 'SALIERON OCHO. VOLVIERON NUEVE. CUÉNTALOS.', boton: 'CONTAR OTRA VEZ',
        figuras: [-0.95, -0.7, -0.48, -0.24, 0, 0.24, 0.48, 0.7, 0.95].map((x, i) => ({ x, z: 3.3 + (i % 2) * 0.9 }))
    }
];

let ancho, alto, etapa = 0;
let rostro = null;
let figuras = [];
let recorrido = 0;              // cuánto se ha avanzado por el pasillo
let meta = 0;
let anterior = performance.now();
let proximoLatido = 0;
let final = null;               // momento en que se apaga la linterna para siempre
const luz = { x: 0, y: 0, metaX: 0, metaY: 0 };

function ajustarTamano() {
    const escala = Rendimiento.escala(1);
    ancho = window.innerWidth;
    alto = window.innerHeight;
    lienzo.width = ancho * escala;
    lienzo.height = alto * escala;
    ctx.setTransform(escala, 0, 0, escala, 0, 0);
    pintarLinterna();
}

// Tamaño aparente a una distancia z
const escalaEn = (z) => 1 / (z * 0.5 + 0.12);

function dibujarPasillo() {
    const cx = ancho / 2;
    const cy = alto * 0.46;
    ctx.fillStyle = '#0a0404';
    ctx.fillRect(0, 0, ancho, alto);

    const secciones = 14;
    for (let i = secciones; i > 0; i--) {
        const cerca = i - (recorrido % 1);
        const [e1, e2] = [escalaEn(cerca), escalaEn(cerca + 1)];
        const [w1, h1, w2, h2] = [ancho * 0.42 * e1, alto * 0.46 * e1, ancho * 0.42 * e2, alto * 0.46 * e2];
        const luzPared = Math.min(1.7, 0.35 + e1 * 1.9);
        const par = (i + Math.floor(recorrido)) % 2;

        const cara = (puntos, r, g, b) => {
            ctx.fillStyle = `rgb(${r * luzPared}, ${g * luzPared}, ${b * luzPared})`;
            ctx.beginPath();
            puntos.forEach(([x, y]) => ctx.lineTo(cx + x, cy + y));
            ctx.fill();
        };
        cara([[-w1, h1], [w1, h1], [w2, h2], [-w2, h2]], par ? 96 : 78, 34, 30);         // piso
        cara([[-w1, -h1], [w1, -h1], [w2, -h2], [-w2, -h2]], 48, 18, 17);                 // techo
        cara([[-w1, -h1], [-w1, h1], [-w2, h2], [-w2, -h2]], par ? 118 : 102, 40, 36);   // paredes
        cara([[w1, -h1], [w1, h1], [w2, h2], [w2, -h2]], par ? 118 : 102, 40, 36);

        ctx.strokeStyle = `rgba(20, 5, 5, ${Math.min(1, luzPared)})`;
        ctx.lineWidth = 1 + 5 * e1;
        ctx.strokeRect(cx - w1, cy - h1, w1 * 2, h1 * 2);

        // Marcas en la pared: grupos de cinco rayas
        if ((i + Math.floor(recorrido)) % 3 === 0) {
            const lado = par ? 1 : -1;
            const mx = cx + lado * (w1 + w2) / 2;
            const largo = (h1 + h2) * 0.09;
            ctx.strokeStyle = `rgba(255, 170, 150, ${Math.min(0.75, 0.5 * luzPared)})`;
            ctx.lineWidth = Math.max(1, 3 * e1);
            for (let k = -2; k <= 1; k++) {
                const x = mx + k * largo * 0.35;
                ctx.beginPath(); ctx.moveTo(x, cy - largo); ctx.lineTo(x, cy + largo); ctx.stroke();
            }
            ctx.beginPath(); ctx.moveTo(mx - largo, cy + largo * 0.7); ctx.lineTo(mx + largo * 0.6, cy - largo * 0.7); ctx.stroke();
        }
    }
}

function lugarDe(figura) {
    const e = escalaEn(figura.z);
    const vertical = alto > ancho;
    const estatura = (vertical ? alto * 0.5 : alto * 0.62) * e;
    // La sala del final es más ancha que el pasillo: así se pueden contar todos
    const apertura = etapa === ETAPAS.length - 1 && vertical ? 0.78 : 0.36;
    return {
        x: ancho / 2 + figura.x * ancho * apertura * e,
        pies: alto * 0.46 + alto * 0.44 * e,
        estatura
    };
}

function dibujarFigura(figura, ahora) {
    const { x, pies, estatura } = lugarDe(figura);
    const vaiven = Math.sin(ahora / 1300 + figura.x * 9) * estatura * 0.008;
    const cabeza = pies - estatura * 0.9;
    ctx.globalAlpha = figura.presencia;
    ctx.fillStyle = '#050202';

    ctx.beginPath(); ctx.ellipse(x + vaiven, cabeza, estatura * 0.062, estatura * 0.088, 0.08 * figura.x, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + vaiven - estatura * 0.03, cabeza + estatura * 0.06);
    ctx.quadraticCurveTo(x - estatura * 0.16, cabeza + estatura * 0.12, x - estatura * 0.15, cabeza + estatura * 0.24);
    ctx.lineTo(x - estatura * 0.17, pies - estatura * 0.22);        // brazos demasiado largos
    ctx.lineTo(x - estatura * 0.12, pies - estatura * 0.24);
    ctx.lineTo(x - estatura * 0.09, pies);
    ctx.lineTo(x + estatura * 0.09, pies);
    ctx.lineTo(x + estatura * 0.12, pies - estatura * 0.24);
    ctx.lineTo(x + estatura * 0.17, pies - estatura * 0.22);
    ctx.lineTo(x + estatura * 0.15, cabeza + estatura * 0.24);
    ctx.quadraticCurveTo(x + estatura * 0.16, cabeza + estatura * 0.12, x + vaiven + estatura * 0.03, cabeza + estatura * 0.06);
    ctx.fill();
    ctx.globalAlpha = 1;
}

// Oscuridad con el hueco de la linterna, pintada una sola vez. En equipos lentos es negra
// del todo, porque fuera de la luz no se dibuja nada
const opacidadOscuridad = () => (Rendimiento.nivel() === 2 ? 1 : 0.975);
const linterna = document.createElement('canvas');

function pintarLinterna() {
    linterna.width = linterna.height = 256;
    const c = linterna.getContext('2d');
    c.fillStyle = `rgba(0, 0, 0, ${opacidadOscuridad()})`;
    c.fillRect(0, 0, 256, 256);
    c.globalCompositeOperation = 'destination-out';
    const hueco = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    hueco.addColorStop(0, 'rgba(0, 0, 0, 1)');
    hueco.addColorStop(0.55, 'rgba(0, 0, 0, 0.8)');
    hueco.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = hueco;
    c.fillRect(0, 0, 256, 256);
}

function radioLinterna(ahora) {
    const parpadeo = MOVIMIENTO_REDUCIDO ? 1 : 0.95 + 0.05 * Math.sin(ahora / 90) * Math.sin(ahora / 370);
    return Math.max(150, Math.min(ancho, alto) * 0.34) * parpadeo;
}

// El cuadrado que ilumina la linterna, en píxeles enteros para que no se vean uniones
function zonaIluminada(radio) {
    const lado = Math.round(radio) * 2;
    return { x: Math.round(luz.x) - lado / 2, y: Math.round(luz.y) - lado / 2, lado };
}

function dibujarOscuridad(radio) {
    ctx.fillStyle = `rgba(0, 0, 0, ${opacidadOscuridad()})`;
    if (final !== null) {
        ctx.fillRect(0, 0, ancho, alto);
        return;
    }
    const { x, y, lado } = zonaIluminada(radio);
    ctx.fillRect(0, 0, ancho, y);
    ctx.fillRect(0, y + lado, ancho, alto - y - lado);
    ctx.fillRect(0, y, x, lado);
    ctx.fillRect(x + lado, y, ancho - x - lado, lado);
    ctx.drawImage(linterna, x, y, lado, lado);
}

function dibujarOjos(figura, radio, ahora) {
    const { x, pies, estatura } = lugarDe(figura);
    const y = pies - estatura * 0.905;
    const lejania = Math.hypot(x - luz.x, y - luz.y);
    const aOscuras = Math.min(1, Math.max(0, lejania / radio - 0.75) * 3);
    const cerrados = Math.sin(ahora / 700 + figura.x * 31) > 0.985;     // parpadean
    if (aOscuras <= 0 || cerrados) return;

    ctx.fillStyle = `rgba(255, 120, 95, ${0.85 * aOscuras * figura.presencia})`;
    [-1, 1].forEach((lado) => {
        ctx.beginPath();
        ctx.arc(x + lado * estatura * 0.024, y, Math.max(1.2, estatura * 0.0075), 0, Math.PI * 2);
        ctx.fill();
    });
}

// El rostro del final: se calcula punto por punto, como una cámara con mucho grano
function crearRostro() {
    const [w, h] = [230, 310];
    const imagen = document.createElement('canvas');
    imagen.width = w;
    imagen.height = h;
    const c = imagen.getContext('2d');
    const datos = c.createImageData(w, h);
    const mancha = (u, v, x, y, rx, ry, dureza = 2) =>
        Math.exp(-(Math.abs((u - x) / rx) ** dureza) - Math.abs((v - y) / ry) ** dureza);

    for (let i = 0; i < w * h; i++) {
        const u = ((i % w) / w * 2 - 1) * 1.15;
        const v = (Math.floor(i / w) / h * 2 - 1) * 1.12;
        const mandibula = 0.76 - 0.26 * Math.max(0, v) + 0.05 * Math.sin(v * 5);
        const borde = (u / mandibula) ** 2 + v ** 2;
        let brillo = Math.max(0, 1 - borde) ** 0.55;

        // Luz desde abajo y piel tensa sobre los huesos
        brillo *= 0.4 + 0.3 * v - 0.14 * u + 0.1 * Math.sin(v * 38 + u * 6) * Math.max(0, -v);
        brillo += 0.26 * mancha(u, v, -0.36, 0.06, 0.16, 0.07) + 0.2 * mancha(u, v, 0.35, 0.09, 0.15, 0.07);

        // Cuencas desiguales, mejillas hundidas, nariz y boca demasiado abierta
        const hueco = 1.5 * mancha(u, v, -0.3, -0.2, 0.2, 0.17) + 1.4 * mancha(u, v, 0.32, -0.15, 0.17, 0.2)
            + 0.55 * mancha(u, v, -0.42, 0.36, 0.13, 0.26) + 0.6 * mancha(u, v, 0.4, 0.38, 0.12, 0.26)
            + 0.7 * mancha(u, v, -0.05, 0.16, 0.05, 0.05) + 0.7 * mancha(u, v, 0.07, 0.17, 0.05, 0.05);
        const boca = mancha(u, v, 0.03 + 0.06 * v, 0.6, 0.19, 0.33, 4);
        brillo *= Math.max(0, 1 - hueco) * (1 - boca);

        // Dientes
        const enDientes = boca > 0.45 && ((v > 0.33 && v < 0.41) || (v > 0.8 && v < 0.86));
        if (enDientes) brillo += 0.34 * Math.max(0, Math.sin(u * 62)) ** 0.5;

        brillo = Math.max(0, brillo + (Math.random() - 0.5) * 0.13 * (borde < 1.05 ? 1 : 0.2));
        datos.data.set([300 * brillo, 190 * brillo ** 1.25, 160 * brillo ** 1.3, 255], i * 4);
    }
    c.putImageData(datos, 0, 0);
    c.fillStyle = 'rgba(255, 225, 205, 0.95)';
    c.fillRect(w * 0.375, h * 0.415, 2, 2);
    c.fillRect(w * 0.632, h * 0.438, 2, 2);
    return imagen;
}

function dibujarRostro(t) {
    if (t < 1.7 || t > 3.2) return;
    const avance = MOVIMIENTO_REDUCIDO ? 1 : Math.min(1, (t - 1.7) / 0.35);
    const altura = alto * (0.3 + 0.95 * avance ** 3);
    const anchura = altura * rostro.width / rostro.height;
    const franjas = 26;

    ctx.save();
    ctx.globalAlpha = Math.min(1, (3.2 - t) / 0.6);
    // Se dibuja por franjas que se desplazan, como una señal defectuosa
    for (let i = 0; i < franjas; i++) {
        const corte = !MOVIMIENTO_REDUCIDO && Math.random() < 0.14 ? (Math.random() - 0.5) * anchura * 0.16 : 0;
        ctx.drawImage(
            rostro, 0, (rostro.height / franjas) * i, rostro.width, rostro.height / franjas,
            ancho / 2 - anchura / 2 + corte, alto * 0.48 - altura / 2 + (altura / franjas) * i, anchura, altura / franjas + 1
        );
    }
    ctx.restore();
}

function actualizar(ahora, segundos) {
    luz.x += (luz.metaX - luz.x) * Math.min(1, segundos * 7);
    luz.y += (luz.metaY - luz.y) * Math.min(1, segundos * 7);
    recorrido += (meta - recorrido) * Math.min(1, segundos * 2.6);

    figuras.forEach((figura) => {
        const { x, pies, estatura } = lugarDe(figura);
        const iluminada = Math.hypot(x - luz.x, pies - estatura * 0.7 - luz.y) < Math.min(ancho, alto) * 0.16;
        if (figura.huye && iluminada && figura.presencia > 0.8) figura.seFue = true;
        const deseada = figura.seFue ? 0 : 1;
        figura.presencia += (deseada - figura.presencia) * Math.min(1, segundos * (figura.seFue ? 9 : 1.5));
    });

    // El corazón late más rápido cuanto más se avanza
    if (final === null && etapa > 0 && ahora > proximoLatido) {
        Sonido.latir();
        proximoLatido = ahora + 1900 - etapa * 190;
    }
}

function dibujar(ahora) {
    requestAnimationFrame(dibujar);
    Rendimiento.medir(ahora);
    if (Rendimiento.nivel() === 2 && ahora - anterior < 1000 / 30 - 4) return;

    const segundos = Math.min(0.05, Math.max(0, (ahora - anterior) / 1000));
    anterior = ahora;
    actualizar(ahora, segundos);

    const radio = radioLinterna(ahora);
    if (final === null) {
        ctx.save();
        if (Rendimiento.nivel() === 2) {
            // En equipos lentos solo se pinta lo que alcanza la luz
            const { x, y, lado } = zonaIluminada(radio);
            ctx.fillStyle = '#000000';
            ctx.fillRect(0, 0, ancho, alto);
            ctx.beginPath();
            ctx.rect(x, y, lado, lado);
            ctx.clip();
        }
        dibujarPasillo();
        figuras.forEach((figura) => dibujarFigura(figura, ahora));
        ctx.restore();
    }
    dibujarOscuridad(radio);
    if (final === null) figuras.forEach((figura) => dibujarOjos(figura, radio, ahora));
    else dibujarRostro((ahora - final) / 1000);

}

function mostrarEtapa() {
    const { texto, boton, figuras: nuevas } = ETAPAS[etapa];
    bitacora.textContent = texto;
    btnAvanzar.textContent = boton ?? 'AVANZAR';
    figuras = nuevas.map((figura) => ({ ...figura, presencia: 0 })).sort((a, b) => b.z - a.z);
    if (etapa === ETAPAS.length - 1) rostro ??= crearRostro();
}

function apagarTodo() {
    final = performance.now();
    btnAvanzar.hidden = true;
    bitacora.textContent = '';
    Sonido.respirar();
    setTimeout(Sonido.susto, 1700);
    setTimeout(() => { bitacora.textContent = 'DIEZ.'; }, 4200);
    setTimeout(() => {
        bitacora.textContent = 'DIEZ. REVISA TU BOLSILLO: TÚ TAMBIÉN TIENES PLACA.';
        localStorage.setItem('sector7_visto', 'true');
        sessionStorage.removeItem('sector7_abierto');
        btnAvanzar.textContent = 'SALIR DEL SECTOR 7';
        btnAvanzar.hidden = false;
        btnAvanzar.focus();
    }, 6200);
}

btnAvanzar.addEventListener('click', () => {
    if (final !== null) {
        window.location.href = 'boot.html?destino=index';
    } else if (etapa === ETAPAS.length - 1) {
        apagarTodo();
    } else {
        etapa++;
        meta += 2;
        if (etapa % 2) Sonido.respirar();
        mostrarEtapa();
    }
});

function apuntarLinterna(evento) {
    luz.metaX = evento.clientX;
    // Con el dedo, la luz va un poco más arriba para que la mano no la tape
    luz.metaY = evento.clientY - (evento.pointerType === 'touch' ? 70 : 0);
}

lienzo.addEventListener('pointerdown', apuntarLinterna);
window.addEventListener('pointermove', apuntarLinterna);
window.addEventListener('resize', ajustarTamano);
Rendimiento.alCambiar(ajustarTamano);

ajustarTamano();
luz.x = luz.metaX = ancho / 2;
luz.y = luz.metaY = alto * 0.45;
mostrarEtapa();
requestAnimationFrame(dibujar);
