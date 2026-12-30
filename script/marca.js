// Deja una marca en este navegador para que otra página del mismo sitio sepa que el visitante
// pasó por aquí. La lee el minijuego de Ávila Motors: anthonydaft.github.io/avila-motors/juego.html
//
// Las dos webs comparten localStorage porque están en la misma dirección. No se envía nada
// a ningún servidor: solo se guardan los códigos de los países con ciudad que se destruyeron.

const Marca = (() => {
    const CLAVE = 'enclave_marca';

    function leer() {
        try {
            const marca = JSON.parse(localStorage.getItem(CLAVE));
            return Array.isArray(marca?.ciudades) ? marca : { ciudades: [] };
        } catch {
            return { ciudades: [] };
        }
    }

    function guardar(marca) {
        try {
            localStorage.setItem(CLAVE, JSON.stringify(marca));
        } catch {
            // Con el almacenamiento bloqueado, la terminal funciona igual
        }
    }

    return {
        visita: () => guardar(leer()),
        destruir(codigo) {
            const { ciudades } = leer();
            if (!ciudades.includes(codigo)) ciudades.push(codigo);
            guardar({ ciudades });
        }
    };
})();
