// Piezas comunes del despegue y de la explosión: números al azar y bocanadas de humo

const TONOS = 14;               // del humo frío al fuego blanco

const azar = (min, max) => min + Math.random() * (max - min);
const limitar = (valor, min = 0, max = 1) => Math.min(max, Math.max(min, valor));
const suavizar = (t, duracion) => 1 - Math.exp(-Math.max(0, t) / duracion);


// Resplandor redondo ya pintado. Copiarlo es mucho más barato que calcular el degradado
function crearResplandor(colores) {
    const imagen = document.createElement('canvas');
    imagen.width = imagen.height = 256;
    const c = imagen.getContext('2d');
    const luz = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    colores.forEach(([lugar, color]) => luz.addColorStop(lugar, color));
    c.fillStyle = luz;
    c.fillRect(0, 0, 256, 256);
    return imagen;
}

// En equipos lentos los cielos se pintan a la cuarta parte y se amplían: son degradados
// suaves y no se nota. pintar(c) usa las mismas coordenadas que la pantalla
const lienzoCielo = document.createElement('canvas');
const ctxCielo = lienzoCielo.getContext('2d');

function pintarCielo(ctx, x, y, ancho, alto, pintar) {
    if (Rendimiento.nivel() < 2) {
        pintar(ctx);
        return;
    }
    const reduccion = 0.125;
    const w = Math.ceil(ancho * reduccion);
    const h = Math.ceil(alto * reduccion);
    if (lienzoCielo.width !== w || lienzoCielo.height !== h) {
        lienzoCielo.width = w;
        lienzoCielo.height = h;
    }
    ctxCielo.setTransform(reduccion, 0, 0, reduccion, -x * reduccion, -y * reduccion);
    pintar(ctxCielo);
    ctx.drawImage(lienzoCielo, x, y, ancho, alto);
}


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


// Pintor de humo: dibuja cientos de bocanadas de una sola vez
// ---------------------------------------------------------------------------
//
// Usa WebGL, así el trabajo lo hace la tarjeta gráfica. Si no hay, las dibuja de forma
// normal pero sin girarlas, que es mucho más barato y en el humo casi no se nota.
//
//   pintor.ajustar(ancho, alto);
//   pintor.empezar();
//   pintor.agregar(x, y, radio, giro, tono, variante, opacidad);
//   pintor.terminar();
//   ctx.drawImage(pintor.lienzo, ...);

const VARIANTES = 3;
const LADO_BOCANADA = 128;
const DATOS_POR_BOCANADA = 7;

const SOMBREADOR_VERTICES = `#version 300 es
layout(location = 0) in vec4 lugar;      // x, y, radio, giro
layout(location = 1) in vec3 aspecto;    // tono, variante, opacidad
uniform vec2 pantalla;
out vec2 punto;
out vec3 datos;
void main() {
    vec2 esquina = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    vec2 p = (esquina * 2.0 - 1.0) * lugar.z;
    float s = sin(lugar.w), c = cos(lugar.w);
    p = vec2(p.x * c - p.y * s, p.x * s + p.y * c) + lugar.xy;
    gl_Position = vec4(p.x / pantalla.x * 2.0 - 1.0, 1.0 - p.y / pantalla.y * 2.0, 0.0, 1.0);
    punto = clamp(esquina, 0.01, 0.99);
    datos = aspecto;
}`;

const SOMBREADOR_COLORES = `#version 300 es
precision mediump float;
uniform sampler2D laminas;
in vec2 punto;
in vec3 datos;
out vec4 color;
const vec2 CELDAS = vec2(${TONOS}.0, ${VARIANTES}.0);
void main() {
    float bajo = floor(datos.x);
    float alto = min(bajo + 1.0, CELDAS.x - 1.0);
    vec4 a = texture(laminas, (vec2(bajo, datos.y) + punto) / CELDAS);
    vec4 b = texture(laminas, (vec2(alto, datos.y) + punto) / CELDAS);
    color = mix(a, b, datos.x - bajo) * datos.z;    // mezcla dos temperaturas vecinas
}`;

class PintorDeHumo {
    constructor(maximo) {
        this.maximo = maximo;
        this.lienzo = document.createElement('canvas');
        this.gl = this.lienzo.getContext('webgl2', { failIfMajorPerformanceCaveat: true, antialias: false });
        if (this.gl) this.prepararWebGL();
        else this.prepararNormal();
    }

    get rapido() { return this.gl !== null; }

    prepararNormal() {
        this.gl = null;
        this.ctx = this.lienzo.getContext('2d');
        // Copias pequeñas: leerlas cuesta la cuarta parte
        this.pequenas = IMAGENES.map((grupo) => grupo.map((imagen) => {
            const copia = document.createElement('canvas');
            copia.width = copia.height = LADO_BOCANADA / 2;
            copia.getContext('2d').drawImage(imagen, 0, 0, copia.width, copia.height);
            return copia;
        }));
    }

    prepararWebGL() {
        const { gl } = this;
        const programa = gl.createProgram();
        [[gl.VERTEX_SHADER, SOMBREADOR_VERTICES], [gl.FRAGMENT_SHADER, SOMBREADOR_COLORES]].forEach(([tipo, codigo]) => {
            const sombreador = gl.createShader(tipo);
            gl.shaderSource(sombreador, codigo);
            gl.compileShader(sombreador);
            gl.attachShader(programa, sombreador);
        });
        gl.linkProgram(programa);
        gl.useProgram(programa);
        this.pantalla = gl.getUniformLocation(programa, 'pantalla');

        // Todas las bocanadas en una sola imagen: una columna por tono, una fila por variante
        const laminas = document.createElement('canvas');
        laminas.width = TONOS * LADO_BOCANADA;
        laminas.height = VARIANTES * LADO_BOCANADA;
        const c = laminas.getContext('2d');
        IMAGENES.forEach((grupo, tono) => grupo.forEach((imagen, variante) =>
            c.drawImage(imagen, tono * LADO_BOCANADA, variante * LADO_BOCANADA)));
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, laminas);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

        this.datos = new Float32Array(this.maximo * DATOS_POR_BOCANADA);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, this.datos.byteLength, gl.DYNAMIC_DRAW);
        const paso = DATOS_POR_BOCANADA * 4;
        [[0, 4, 0], [1, 3, 16]].forEach(([lugar, cantidad, inicio]) => {
            gl.enableVertexAttribArray(lugar);
            gl.vertexAttribPointer(lugar, cantidad, gl.FLOAT, false, paso, inicio);
            gl.vertexAttribDivisor(lugar, 1);
        });
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

        // Si el sistema quita la tarjeta gráfica a mitad de escena, sigue de la otra forma
        this.lienzo.addEventListener('webglcontextlost', () => {
            const { width, height } = this.lienzo;
            this.lienzo = document.createElement('canvas');
            this.prepararNormal();
            this.ajustar(width, height);
        }, { once: true });
    }

    ajustar(ancho, alto) {
        this.lienzo.width = Math.ceil(ancho);
        this.lienzo.height = Math.ceil(alto);
    }

    empezar() {
        this.cantidad = 0;
        if (!this.gl) this.ctx.clearRect(0, 0, this.lienzo.width, this.lienzo.height);
    }

    agregar(x, y, radio, giro, tono, variante, opacidad) {
        if (this.gl) {
            if (this.cantidad >= this.maximo) return;
            const { datos } = this;
            let i = this.cantidad++ * DATOS_POR_BOCANADA;
            datos[i++] = x;
            datos[i++] = y;
            datos[i++] = radio;
            datos[i++] = giro;
            datos[i++] = tono;
            datos[i++] = variante;
            datos[i] = opacidad;
            return;
        }
        const imagenes = radio < LADO_BOCANADA / 2 ? this.pequenas : IMAGENES;
        this.ctx.globalAlpha = opacidad;
        this.ctx.drawImage(imagenes[Math.round(tono)][variante], x - radio, y - radio, radio * 2, radio * 2);
    }

    terminar() {
        const { gl } = this;
        if (!gl) return;
        gl.viewport(0, 0, this.lienzo.width, this.lienzo.height);
        gl.uniform2f(this.pantalla, this.lienzo.width, this.lienzo.height);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.datos, 0, this.cantidad * DATOS_POR_BOCANADA);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.cantidad);
    }
}
