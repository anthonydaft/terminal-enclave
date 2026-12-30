// Ajusta la calidad al equipo para que las animaciones vayan fluidas.
//
//   nivel 0: calidad completa
//   nivel 1: lienzos un poco más pequeños y algo menos de humo
//   nivel 2: equipos lentos o sin aceleración gráfica (30 cuadros por segundo)
//
// Empieza en el máximo y solo baja si mide que el equipo no llega.

const Rendimiento = (() => {
    const CLAVE = 'nivel_rendimiento';
    const CUADROS_POR_MEDIDA = 45;
    const MILISEGUNDOS_LENTO = 23;      // por encima de esto no se llega a 45 cuadros por segundo
    const PAUSA_LARGA = 250;            // la pestaña estuvo oculta: no cuenta
    const avisos = [];

    let nivel = Number(sessionStorage.getItem(CLAVE) ?? (hayGrafica() ? 0 : 2));
    let anterior = 0;
    let suma = 0;
    let cuadros = -CUADROS_POR_MEDIDA;  // la primera medida se descarta: la página aún está cargando

    function hayGrafica() {
        const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
        gl?.getExtension('WEBGL_lose_context')?.loseContext();
        return gl !== null;
    }

    function poner(nuevo) {
        nivel = nuevo;
        sessionStorage.setItem(CLAVE, nivel);
        document.documentElement.dataset.rendimiento = nivel;
        avisos.forEach((avisar) => avisar());
    }

    poner(nivel);

    return {
        nivel: () => nivel,
        alCambiar: (avisar) => avisos.push(avisar),

        // Píxeles del lienzo por cada píxel de la página. El mínimo es para lienzos con textos finos
        escala: (maxima, minima = 0) =>
            Math.max(minima, Math.min(window.devicePixelRatio || 1, maxima) * [1, 0.75, 0.5][nivel]),

        // Se llama en cada cuadro de animación
        medir(ahora) {
            const espera = ahora - anterior;
            anterior = ahora;
            if (espera <= 0 || espera > PAUSA_LARGA || nivel === 2) return;
            cuadros++;
            if (cuadros <= 0) return;
            suma += espera;
            if (cuadros < CUADROS_POR_MEDIDA) return;
            if (suma / cuadros > MILISEGUNDOS_LENTO) poner(nivel + 1);
            suma = 0;
            cuadros = 0;
        }
    };
})();

// Repite dibujar(ahora) solo mientras el elemento se ve en pantalla
function animarVisible(elemento, dibujar, maximo = 60) {
    let visible = false;
    let pedido = 0;
    let ultimo = 0;

    function cuadro(ahora) {
        pedido = visible ? requestAnimationFrame(cuadro) : 0;
        Rendimiento.medir(ahora);
        const limite = Math.min(maximo, Rendimiento.nivel() === 2 ? 30 : 60);
        if (!visible || ahora - ultimo < 1000 / limite - 4) return;
        ultimo = ahora;
        dibujar(ahora);
    }

    new IntersectionObserver(([entrada]) => {
        visible = entrada.isIntersecting;
        if (visible && !pedido) pedido = requestAnimationFrame(cuadro);
    }, { rootMargin: '60px' }).observe(elemento);
}

// Avisa solo si el elemento cambia de tamaño de verdad. En los celulares, el evento "resize"
// salta también cada vez que se esconde la barra de direcciones
function alRedimensionar(elemento, ajustar) {
    let medida = `${elemento.offsetWidth}x${elemento.offsetHeight}`;
    new ResizeObserver(() => {
        const nueva = `${elemento.offsetWidth}x${elemento.offsetHeight}`;
        if (nueva === medida || elemento.offsetWidth === 0) return;
        medida = nueva;
        ajustar();
    }).observe(elemento);
}
