// Archivos clasificados: se descargan o se leen en la terminal (necesita ventana.js)

function descargar(ruta) {
    const enlace = document.createElement('a');
    enlace.href = ruta;
    enlace.download = ruta.split('/').pop();
    document.body.append(enlace);
    enlace.click();
    enlace.remove();
}

async function leerDocumento(ruta, titulo) {
    let texto;

    try {
        const respuesta = await fetch(ruta);
        if (!respuesta.ok) throw new Error(respuesta.status);
        texto = await respuesta.text();
    } catch {
        texto = 'NO SE PUDO ABRIR EL ARCHIVO EN LA TERMINAL.\nDESCÁRGUELO PARA LEERLO.';
    }

    const documento = document.createElement('div');
    documento.append(
        crearElemento('p', 'aviso-documento', '◄ DESLICE EL DOCUMENTO PARA VER MÁS ►'),
        crearElemento('pre', 'ventana-documento', texto)
    );
    const respuesta = await abrirVentana({
        titulo,
        contenido: documento,
        botones: [
            { texto: 'CERRAR', valor: 'cerrar' },
            { texto: 'DESCARGAR', valor: 'descargar', principal: true }
        ]
    });

    if (respuesta === 'descargar') descargar(ruta);
}

document.querySelectorAll('[data-archivo]').forEach((boton) => {
    boton.addEventListener('click', async () => {
        const { archivo, titulo } = boton.dataset;

        const respuesta = await abrirVentana({
            titulo,
            lineas: ['VERIFICANDO NIVEL DE ACCESO... CONCEDIDO', 'DESCIFRANDO DOCUMENTO...'],
            progreso: true,
            botones: [
                { texto: 'LEER EN PANTALLA', valor: 'leer' },
                { texto: 'DESCARGAR .TXT', valor: 'descargar', principal: true }
            ]
        });

        if (respuesta === 'descargar') descargar(archivo);
        if (respuesta === 'leer') leerDocumento(archivo, titulo);
    });
});
