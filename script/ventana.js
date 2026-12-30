// Ventanas emergentes propias, con el estilo de la terminal.
//
//   const respuesta = await abrirVentana({
//       titulo: 'ANCLAJE ORBITAL',
//       lineas: ['Fijando coordenadas...', 'Enlace estable.'],
//       progreso: true,
//       alerta: false,
//       botones: [{ texto: 'ACEPTAR', valor: 'aceptar', principal: true }]
//   });
//
// Devuelve el valor del botón pulsado, o null si se cierra con Escape.

const LETRAS_POR_PASO = 2;
const movimientoReducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const pausa = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

function crearElemento(etiqueta, clase, texto = '') {
    const elemento = document.createElement(etiqueta);
    elemento.className = clase;
    elemento.textContent = texto;
    return elemento;
}

async function escribirLineas(cuerpo, lineas, ventana) {
    for (const texto of lineas) {
        const linea = crearElemento('p', 'ventana-linea');
        cuerpo.append(linea);

        for (let i = 0; i < texto.length && !ventana.rapida; i += LETRAS_POR_PASO) {
            linea.textContent = `> ${texto.slice(0, i)}_`;
            await pausa(16);
        }
        linea.textContent = `> ${texto}`;
    }
}

async function llenarBarra(cuerpo, ventana) {
    const barra = crearElemento('div', 'ventana-barra');
    const relleno = crearElemento('div', 'ventana-relleno');
    const porcentaje = crearElemento('p', 'ventana-porcentaje', '0%');
    barra.append(relleno);
    cuerpo.append(barra, porcentaje);

    for (let avance = 0; avance < 100 && !ventana.rapida; avance += 3 + Math.random() * 9) {
        relleno.style.width = `${avance}%`;
        porcentaje.textContent = `${Math.floor(avance)}%`;
        await pausa(55);
    }
    relleno.style.width = '100%';
    porcentaje.textContent = '100% - COMPLETADO';
}

function abrirVentana({
    titulo,
    lineas = [],
    contenido = null,
    progreso = false,
    alerta = false,
    botones = [{ texto: 'ACEPTAR', valor: 'aceptar', principal: true }]
}) {
    const dialogo = crearElemento('dialog', alerta ? 'ventana ventana-alerta' : 'ventana');
    const ventana = { rapida: movimientoReducido };

    const cabecera = crearElemento('div', 'ventana-cabecera');
    const cerrar = crearElemento('button', 'ventana-cerrar', '[X]');
    const cuerpo = crearElemento('div', 'ventana-cuerpo');
    const pie = crearElemento('div', 'ventana-botones');

    cerrar.type = 'button';
    cerrar.setAttribute('aria-label', 'Cerrar');
    cerrar.addEventListener('click', () => dialogo.close(''));
    cabecera.append(crearElemento('h2', 'ventana-titulo', titulo), cerrar);

    dialogo.setAttribute('aria-label', titulo);
    dialogo.append(cabecera, cuerpo, pie);
    document.body.append(dialogo);
    dialogo.showModal();

    // Un clic en el texto termina la animación
    cuerpo.addEventListener('click', () => { ventana.rapida = true; });

    (async () => {
        await escribirLineas(cuerpo, lineas, ventana);
        if (progreso) await llenarBarra(cuerpo, ventana);
        if (contenido) cuerpo.append(contenido);

        botones.forEach(({ texto, valor, principal }) => {
            const boton = crearElemento('button', principal ? 'btn-ventana btn-ventana-principal' : 'btn-ventana', texto);
            boton.type = 'button';
            boton.addEventListener('click', () => dialogo.close(valor));
            pie.append(boton);
            if (principal && dialogo.open) boton.focus();

            // Enter en un campo de texto equivale al botón principal
            if (principal && contenido?.matches('input')) {
                contenido.addEventListener('keydown', (evento) => {
                    if (evento.key === 'Enter') boton.click();
                });
            }
        });
        if (contenido?.matches('input')) contenido.focus();
    })();

    return new Promise((resolver) => {
        dialogo.addEventListener('close', () => {
            ventana.rapida = true;
            dialogo.remove();
            resolver(dialogo.returnValue || null);
        }, { once: true });
    });
}
