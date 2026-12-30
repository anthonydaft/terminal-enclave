// Memoria del mundo: guarda en el navegador cada lanzamiento y calcula cómo quedó todo

const Mundo = (() => {
    const CLAVE = 'mundo_lanzamientos';
    const MAXIMO = 60;

    const ESTADOS = [
        { desde: 0, nivel: 0, texto: 'MUNDO: ESTABLE' },
        { desde: 1, nivel: 1, texto: 'MUNDO: EN GUERRA' },
        { desde: 3, nivel: 2, texto: 'MUNDO: INVIERNO NUCLEAR' },
        { desde: 6, nivel: 3, texto: 'MUNDO: SIN RESPUESTA' }
    ];

    function leer() {
        try {
            const guardado = JSON.parse(localStorage.getItem(CLAVE));
            return Array.isArray(guardado)
                ? guardado.filter((l) => Number.isFinite(l?.lon) && Number.isFinite(l?.lat))
                : [];
        } catch {
            return [];
        }
    }

    return {
        leer,
        registrar(lanzamiento) {
            const lista = [...leer(), { ...lanzamiento, fecha: new Date().toISOString() }];
            localStorage.setItem(CLAVE, JSON.stringify(lista.slice(-MAXIMO)));
        },
        reiniciar: () => localStorage.removeItem(CLAVE),
        estado: () => ESTADOS.findLast((estado) => leer().length >= estado.desde)
    };
})();

// Muestra el estado en los elementos con data-estado-mundo y oscurece la terminal
function mostrarEstadoMundo() {
    const { nivel, texto } = Mundo.estado();
    document.documentElement.dataset.mundo = nivel;
    document.querySelectorAll('[data-estado-mundo]').forEach((elemento) => { elemento.textContent = texto; });
}
mostrarEstadoMundo();
