// Control de acceso: cada página exige haber pasado antes por el arranque (boot.html).
// Uso: <script src="script/acceso.js" data-pagina="index"></script>

(() => {
    const pagina = document.currentScript.dataset.pagina;
    const permiso = `boot_${pagina}`;

    if (!sessionStorage.getItem(permiso)) {
        window.location.replace(`boot.html?destino=${pagina}`);
    }

    // El permiso sirve una sola vez: al salir hay que volver a pasar por el arranque
    window.addEventListener('pagehide', () => sessionStorage.removeItem(permiso));

    // Al volver con "Atrás", el navegador puede restaurar la página sin ejecutarla de nuevo
    window.addEventListener('pageshow', (evento) => {
        if (evento.persisted) window.location.reload();
    });
})();
