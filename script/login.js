// Inicio de sesión del silo (necesita ventana.js).
// Es parte del juego: la clave está en el código y no protege nada real.
// Pista para el visitante: aparece en archivos/frecuencias_radio.txt

const USUARIO = 'JOHN HENRY EDEN';
const CLAVE = '123456789';

const campoUsuario = document.getElementById('inputUsuario');
const campoClave = document.getElementById('inputContra');
let intentos = 0;

document.getElementById('formularioLogin').addEventListener('submit', async (evento) => {
    evento.preventDefault();

    // Se acepta con el cargo delante y con espacios de más
    const usuario = campoUsuario.value.trim().toUpperCase().replace(/\s+/g, ' ').replace(/^PRESIDENTE /, '');

    if (usuario === USUARIO && campoClave.value === CLAVE) {
        Sonido.fijar();
        sessionStorage.setItem('sesion_iniciada', 'true');
        await abrirVentana({
            titulo: 'ACCESO CONCEDIDO',
            lineas: ['IDENTIDAD CONFIRMADA: PRESIDENTE JOHN HENRY EDEN', 'SINCRONIZANDO CON EL SILO OMEGA...'],
            progreso: true,
            botones: [{ texto: 'ENTRAR AL SILO', valor: 'entrar', principal: true }]
        });
        window.location.href = 'boot.html?destino=silo';
        return;
    }

    intentos++;
    campoClave.value = '';
    Sonido.error();

    const lineas = [
        '¡ADVERTENCIA DE SEGURIDAD! CREDENCIALES INVÁLIDAS.',
        `INTENTO DE INTRUSIÓN N.º ${intentos} REGISTRADO EN EL CUADRANTE 7.`
    ];
    if (intentos >= 2) lineas.push('PISTA: ALGUIEN HABLÓ DE MÁS EN LAS FRECUENCIAS DE RADIO (FILE_03).');

    await abrirVentana({
        titulo: 'ACCESO DENEGADO',
        lineas,
        alerta: true,
        botones: [{ texto: 'REINTENTAR', valor: 'reintentar', principal: true }]
    });
    campoClave.focus();
});

document.querySelector('.recordar').addEventListener('click', () => {
    abrirVentana({
        titulo: 'RECUPERACIÓN DE CLAVE',
        lineas: [
            'LA BASE NO ENVÍA CONTRASEÑAS POR CORREO DESDE 2077.',
            'REVISE FILE_03.TXT EN LOS ARCHIVOS CLASIFICADOS.'
        ],
        botones: [
            { texto: 'CERRAR', valor: 'cerrar' },
            { texto: 'IR A LOS ARCHIVOS', valor: 'archivos', principal: true }
        ]
    }).then((respuesta) => {
        if (respuesta === 'archivos') window.location.href = 'boot.html?destino=articulos';
    });
});
