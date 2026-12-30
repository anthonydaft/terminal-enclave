// Efectos de sonido generados por código (no hay archivos de audio)

const Sonido = (() => {
    const VOLUMEN_GENERAL = 0.85;
    let contexto = null;
    let salida = null;          // adonde se conecta cada sonido
    let activo = localStorage.getItem('sonido') !== 'no';

    function preparar() {
        if (!activo) return null;
        if (!contexto) {
            contexto = new AudioContext();
            // Todo pasa por un limitador que solo recorta los picos: así los
            // sonidos fuertes no distorsionan y los suaves quedan igual
            const limitador = contexto.createWaveShaper();
            limitador.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(i / 512 - 1));
            const volumen = contexto.createGain();
            volumen.gain.value = VOLUMEN_GENERAL;
            limitador.connect(volumen).connect(contexto.destination);
            salida = limitador;
        }
        if (contexto.state === 'suspended') contexto.resume();
        return contexto;
    }

    // Volumen que sube rápido y se apaga poco a poco
    function envolvente(audio, volumen, duracion, ataque = 0.02) {
        const ganancia = audio.createGain();
        const ahora = audio.currentTime;
        ganancia.gain.setValueAtTime(0.0001, ahora);
        ganancia.gain.exponentialRampToValueAtTime(volumen, ahora + ataque);
        ganancia.gain.exponentialRampToValueAtTime(0.0001, ahora + duracion);
        ganancia.connect(salida);
        return ganancia;
    }

    function tono(frecuencia, duracion, volumen = 0.06, tipo = 'square', final = frecuencia) {
        const audio = preparar();
        if (!audio) return;
        const oscilador = audio.createOscillator();
        oscilador.type = tipo;
        oscilador.frequency.setValueAtTime(frecuencia, audio.currentTime);
        oscilador.frequency.exponentialRampToValueAtTime(final, audio.currentTime + duracion);
        oscilador.connect(envolvente(audio, volumen, duracion));
        oscilador.start();
        oscilador.stop(audio.currentTime + duracion);
    }

    function ruido(duracion, volumen, corteInicial, corteFinal, ataque) {
        const audio = preparar();
        if (!audio) return;
        const muestras = audio.createBuffer(1, audio.sampleRate * duracion, audio.sampleRate);
        const datos = muestras.getChannelData(0);
        let grave = 0;
        for (let i = 0; i < datos.length; i++) {
            grave = (grave + 0.04 * (Math.random() * 2 - 1)) / 1.04;
            datos[i] = grave * 7;
        }
        const fuente = audio.createBufferSource();
        const filtro = audio.createBiquadFilter();
        fuente.buffer = muestras;
        filtro.type = 'lowpass';
        filtro.frequency.setValueAtTime(corteInicial, audio.currentTime);
        filtro.frequency.exponentialRampToValueAtTime(corteFinal, audio.currentTime + duracion);
        fuente.connect(filtro).connect(envolvente(audio, volumen, duracion, ataque));
        fuente.start();
    }

    // Siseo agudo, como la estática de un televisor
    function estatica(duracion, volumen) {
        const audio = preparar();
        if (!audio) return;
        const muestras = audio.createBuffer(1, Math.ceil(audio.sampleRate * duracion), audio.sampleRate);
        const datos = muestras.getChannelData(0);
        for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;
        const fuente = audio.createBufferSource();
        const filtro = audio.createBiquadFilter();
        fuente.buffer = muestras;
        filtro.type = 'highpass';
        filtro.frequency.value = 1800;
        fuente.connect(filtro).connect(envolvente(audio, volumen, duracion, 0.004));
        fuente.start();
    }

    return {
        // Monitor de tubo: golpe al encender, estática, silbido que sube y zumbido
        encenderCrt(duracion) {
            tono(130, 0.4, 0.22, 'sine', 45);
            estatica(0.4, 0.07);
            tono(1800, 0.6, 0.012, 'sine', 10500);
            tono(100, duracion, 0.02, 'sawtooth');
        },
        teclear() {
            estatica(0.03, 0.09);
            tono(900 + Math.random() * 500, 0.035, 0.03);
        },
        apagarCrt() {
            tono(7000, 0.22, 0.03, 'sine', 160);
            estatica(0.12, 0.06);
        },

        // El navegador solo permite sonido después de que el visitante interactúa.
        // Esta promesa se cumple cuando ya se puede sonar.
        async permitido() {
            const audio = preparar();
            if (!audio) return false;
            await audio.resume();
            return true;
        },

        pitido: () => tono(880, 0.09),
        fijar: () => { tono(520, 0.1); setTimeout(() => tono(1040, 0.16), 110); },
        error: () => tono(180, 0.45, 0.08, 'sawtooth', 90),
        sirena: () => tono(330, 0.95, 0.07, 'sawtooth', 660),
        despegue: () => ruido(4, 0.35, 900, 120, 0.4),
        impacto: () => { ruido(2.2, 0.4, 700, 60, 0.02); tono(90, 1.4, 0.2, 'sine', 28); },
        compuerta: () => { ruido(1.8, 0.3, 300, 90, 0.2); tono(60, 1.6, 0.12, 'sawtooth', 42); },
        motor: () => { ruido(6, 0.5, 1500, 140, 0.25); tono(48, 5, 0.18, 'sine', 30); },
        respirar: () => {
            ruido(1.5, 0.22, 900, 420, 0.7);
            setTimeout(() => ruido(1.9, 0.18, 600, 220, 0.5), 1500);
        },
        latir: () => { tono(58, 0.18, 0.3, 'sine', 40); setTimeout(() => tono(50, 0.2, 0.22, 'sine', 34), 210); },
        susto: () => { ruido(2.6, 0.45, 2400, 80, 0.02); tono(233, 2.2, 0.09, 'sawtooth', 55); tono(247, 2.2, 0.09, 'sawtooth', 58); },
        silbido: () => tono(1900, 2.2, 0.05, 'sine', 260),
        explosion: () => { ruido(11, 0.6, 1400, 45, 0.05); tono(70, 5, 0.3, 'sine', 20); },

        activo: () => activo,
        alternar() {
            activo = !activo;
            localStorage.setItem('sonido', activo ? 'si' : 'no');
            if (!activo) contexto?.suspend();
            return activo;
        }
    };
})();

// Botones para activar o silenciar: <button data-sonido></button>
document.querySelectorAll('[data-sonido]').forEach((boton) => {
    const mostrarEstado = () => {
        boton.textContent = `SONIDO: ${Sonido.activo() ? 'SÍ' : 'NO'}`;
        boton.setAttribute('aria-pressed', Sonido.activo());
    };
    boton.addEventListener('click', () => { Sonido.alternar(); mostrarEstado(); });
    mostrarEstado();
});
