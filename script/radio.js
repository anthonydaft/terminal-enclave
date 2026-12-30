// Sintonizador de la galería (necesita ventana.js y sonido.js).
// Las frecuencias están en archivos/frecuencias_radio.txt.
//
// Camino al Sector 7: la frecuencia 000.007 hace una pregunta cuya respuesta sale de
// juntar dos archivos (cuántos salieron y qué pasa con los que vuelven del S-07).

const EMISORAS = {
    '121.500': ['EMERGENCIA DE LA BASE - GRABACIÓN AUTOMÁTICA', 'PERMANEZCAN EN SUS NIVELES. NO ABRAN A NADIE QUE NO RECUERDEN HABER DEJADO SALIR.'],
    '137.912': ['ENLACE ORBITAL COBALTO', 'SAT-09 EN POSICIÓN. HAY LUCES ENCENDIDAS EN CIUDADES QUE YA NO EXISTEN.'],
    '243.000': ['PATRULLA ALFA-6', 'VEMOS LA COMPUERTA. CHARLIE-9 ESTÁ AFUERA, EN FILA, SIN MOVERSE. PIDEN ENTRAR.'],
    '406.025': ['SILO NUCLEAR OMEGA', 'CANAL RESERVADO PARA OFICIALES. SEÑOR PRESIDENTE, DEJE DE USARLO PARA SUS DISCURSOS.']
};
const RESPUESTAS = ['9', 'NUEVE'];

const formularioRadio = document.getElementById('formularioRadio');
const campoFrecuencia = document.getElementById('frecuencia');

async function canalDesconocido() {
    Sonido.respirar();
    const campo = crearElemento('input', 'ventana-campo');
    campo.setAttribute('aria-label', 'Respuesta');
    campo.maxLength = 12;
    campo.autocomplete = 'off';

    const respuesta = await abrirVentana({
        titulo: '000.007 MHz - ORIGEN DESCONOCIDO',
        alerta: true,
        lineas: [
            '...',
            'CHARLIE-9 PASÓ POR EL S-07.',
            'YA SABES CUÁNTOS SALIERON.',
            '¿CUÁNTOS VOLVIERON?'
        ],
        contenido: campo,
        botones: [
            { texto: 'APAGAR LA RADIO', valor: 'apagar' },
            { texto: 'RESPONDER', valor: 'responder', principal: true }
        ]
    });
    if (respuesta !== 'responder') return;

    if (!RESPUESTAS.includes(campo.value.trim().toUpperCase())) {
        Sonido.error();
        await abrirVentana({
            titulo: '000.007 MHz',
            lineas: ['NO.', 'VUELVE A CONTAR. LEE EL MANIFIESTO Y LOS SUMINISTROS.'],
            botones: [{ texto: 'CERRAR', valor: 'cerrar', principal: true }]
        });
        return;
    }

    Sonido.compuerta();
    const decision = await abrirVentana({
        titulo: 'SECTOR 7 - ACCESO ABIERTO',
        alerta: true,
        lineas: [
            'CORRECTO. LA PUERTA DEL NIVEL 5 SE ABRIÓ SOLA.',
            'AVISO: ESCENA DE TERROR CON UN SUSTO Y SONIDOS FUERTES.'
        ],
        botones: [
            { texto: 'NO BAJAR', valor: 'no' },
            { texto: 'BAJAR', valor: 'bajar', principal: true }
        ]
    });
    if (decision === 'bajar') {
        sessionStorage.setItem('sector7_abierto', 'true');
        window.location.href = 'boot.html?destino=sector7';
    }
}

formularioRadio.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    const numero = Number(campoFrecuencia.value.replace(',', '.'));
    const canal = Number.isFinite(numero) ? numero.toFixed(3).padStart(7, '0') : '';

    if (canal === '000.007') {
        canalDesconocido();
        return;
    }

    const emision = EMISORAS[canal];
    if (emision) Sonido.fijar();
    else Sonido.error();

    abrirVentana({
        titulo: emision ? `${canal} MHz` : 'SIN PORTADORA',
        lineas: emision ?? ['SOLO SE OYE ESTÁTICA.', 'CONSULTE LAS FRECUENCIAS EN FILE_03.TXT.'],
        botones: [{ texto: 'CERRAR', valor: 'cerrar', principal: true }]
    });
});
