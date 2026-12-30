# Terminal del Enclave

Terminal militar interactiva inspirada en el universo de Fallout, hecha con HTML, CSS y JavaScript, sin librerías.

**Entrar a la terminal:** https://anthonydaft.github.io/terminal-enclave/

> **Proyecto de fans, sin fines comerciales.** No está afiliado a Bethesda Softworks ni cuenta con su respaldo. Fallout, el Enclave y Poseidon son propiedad de sus respectivos dueños. Todo lo que aparece es ficción.

> **Aviso:** tiene sonidos fuertes, destellos y una escena oculta de terror. El sonido se apaga con el botón del pie de página.

## Qué se puede hacer

- Leer y descargar documentos clasificados.
- Anclar radares y sintonizar frecuencias de radio.
- Encontrar la clave del silo: está en alguno de los archivos.
- Elegir un objetivo en el mapa mundial, que indica el país exacto, lanzar un misil y ver las consecuencias. Algunos países muestran su ciudad más emblemática.
- Descubrir qué hay en el Sector 7.

## Estructura

| Archivo o carpeta | Contenido |
|---|---|
| `boot.html` | Pantalla de carga entre terminales |
| `index.html` | Panel principal, con el globo y las cámaras |
| `articulos.html`, `archivos/` | Documentos clasificados |
| `galeria.html` | Radares y radio |
| `login.html`, `silo.html`, `detonacion.html` | Acceso, lanzamiento y explosión |
| `sector7.html` | ... |
| `script/` | Un archivo por función; cada uno explica al comienzo qué hace |
| `css/` | Estilos |

`script/marca.js` guarda en el navegador que hubo una visita y qué ciudades se destruyeron. Lo lee el minijuego de [Ávila Motors](https://github.com/anthonydaft/avila-motors), que está en la misma dirección. No se envía nada a ningún servidor.

Los gráficos y los sonidos se generan por código. El inicio de sesión es parte del juego y no protege nada real. El registro de lanzamientos se guarda solo en el navegador de cada visitante.

## Verla en local

```
python -m http.server 5501
```

Luego abra http://localhost:5501

## Créditos y licencia

- Código, diseño y textos: © 2026 Salazar Avila Javier Anthony (JASA). **Todos los derechos reservados.** Ver [LICENSE](LICENSE).
- Mapa mundial y países: [Natural Earth](https://www.naturalearthdata.com), de dominio público. Usa las fronteras de hecho y no expresa ninguna postura sobre territorios en disputa.
