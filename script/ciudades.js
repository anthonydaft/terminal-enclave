// Ciudades emblemáticas que aparecen en la explosión, según el país elegido.
//
// Cada monumento es una silueta en una caja de 100 de alto (el suelo está en 100) y `w` de
// ancho. Se arma con tres tipos de pieza: lleno (se pinta), hueco (se recorta) y linea.
//   x:    lugar en la pantalla (0 izquierda, 1 derecha)
//   alto: tamaño respecto a los demás
//   firme: no lo derriba la onda (montañas y pirámides). corte: a qué altura se parte

const lleno = (...trazos) => ({ tipo: 'lleno', trazo: trazos.join('') });
const hueco = (...trazos) => ({ tipo: 'hueco', trazo: trazos.join('') });
const linea = (grosor, ...trazos) => ({ tipo: 'linea', grosor, trazo: trazos.join('') });

const caja = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}z`;
const figura = (...puntos) => `M${puntos.map((p) => p.join(' ')).join('L')}z`;
const circulo = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const arco = (x, w, y, base) => `M${x} ${base}V${y + w / 2}a${w / 2} ${w / 2} 0 0 1 ${w} 0V${base}z`;
const cupula = (x, w, h, base) => `M${x} ${base}a${w / 2} ${h} 0 0 1 ${w} 0z`;

// Perfil simétrico: puntos [distancia al centro, y] de arriba abajo
const perfil = (centro, puntos) => figura(
    ...puntos.map(([d, y]) => [centro + d, y]),
    ...[...puntos].reverse().map(([d, y]) => [centro - d, y])
);
const repetir = (cantidad, crear) => Array.from({ length: cantidad }, (_, i) => crear(i)).join('');

// Cúpula rusa en forma de cebolla sobre su torre
const cebolla = (x, y, r, base) =>
    `M${x} ${y}Q${x + r * 0.2} ${y + r} ${x + r} ${y + r * 1.6}Q${x + r * 1.15} ${y + r * 2.4} ${x + r * 0.65} ${y + r * 2.8}`
    + `V${base}H${x - r * 0.65}V${y + r * 2.8}Q${x - r * 1.15} ${y + r * 2.4} ${x - r} ${y + r * 1.6}Q${x - r * 0.2} ${y + r} ${x} ${y}z`;

// Vela del teatro de la ópera de Sídney; w negativo la orienta hacia el otro lado
const vela = (x, w, h) => `M${x} 84Q${x + w * 0.1} ${84 - h * 0.75} ${x + w} ${84 - h}Q${x + w * 0.62} ${84 - h * 0.5} ${x + w * 0.72} 84z`;

const CIUDADES = {
    USA: {
        nombre: 'NUEVA YORK',
        monumentos: [
            { x: 0.1, alto: 1.05, w: 44, piezas: [    // Estatua de la Libertad
                lleno(caja(6, 90, 31, 10)), lleno(figura([12, 90], [31, 90], [28.5, 61], [14.5, 61])), lleno(caja(12.5, 57, 18, 5)),
                lleno(figura([15, 58], [28.5, 58], [26.5, 38], [25.2, 27], [18.4, 27], [17, 38])), lleno(circulo(21.6, 22.5, 3.6)),
                linea(0.9, repetir(7, (i) => { const a = Math.PI * (1.08 + i * 0.14); return `M21.6 21L${21.6 + Math.cos(a) * 9} ${21 + Math.sin(a) * 9}`; })),
                lleno(figura([23.4, 31], [27.6, 29], [33, 10], [30.2, 9])), lleno(caja(29, 6, 5, 3.5)), lleno(figura([29.6, 6], [33.4, 6], [31.8, 0])),
                lleno(figura([12.6, 33], [17.6, 31], [19, 42], [14, 44]))
            ] },
            { x: 0.27, alto: 0.44, w: 230, piezas: [  // Puente de Brooklyn
                lleno(caja(50, 18, 28, 82)), lleno(caja(152, 18, 28, 82)), lleno(caja(47, 14, 34, 6)), lleno(caja(149, 14, 34, 6)),
                hueco(arco(54, 8, 32, 64), arco(66, 8, 32, 64), arco(156, 8, 32, 64), arco(168, 8, 32, 64)), lleno(caja(0, 64, 230, 6)),
                linea(2, 'M0 62Q30 54 50 18M78 18Q115 92 152 18M180 18Q200 54 230 62'),
                linea(0.8, repetir(17, (i) => { const x = 82 + i * 4.2; const u = (x - 78) / 74; return `M${x} 66V${18 * (1 - u) ** 2 + 184 * u * (1 - u) + 18 * u * u}`; }))
            ] },
            { x: 0.74, alto: 1.2, w: 30, piezas: [    // Empire State
                lleno(perfil(15, [[0.4, 0], [0.7, 12], [2, 13], [2.5, 20], [4.6, 21], [4.6, 30], [7.6, 31], [7.6, 68], [11, 69], [11, 84], [14, 85], [14, 100]]))
            ] },
            { x: 0.89, alto: 1.42, w: 42, piezas: [   // Torres Gemelas
                lleno(caja(2, 15, 16, 85), caja(23, 16, 16, 84)), lleno(caja(9.6, 0, 0.8, 11), caja(8.8, 9, 2.4, 7)),
                { tipo: 'recorte', grosor: 0.4, trazo: repetir(5, (n) => `M${5 + n * 2.5} 19V98M${26 + n * 2.5} 20V98`) },
                { tipo: 'recorte', grosor: 0.8, trazo: 'M3 43H17M3 71H17M24 44H38M24 72H38' }
            ] }
        ]
    },
    GBR: {
        nombre: 'LONDRES',
        monumentos: [
            { x: 0.13, alto: 1.05, w: 92, piezas: [   // Big Ben y el Parlamento
                lleno(perfil(12, [[0.4, 0], [1, 7], [4.6, 20], [4.6, 23], [7, 24], [7, 28], [6.2, 29], [6.2, 100]])), hueco(circulo(12, 36, 4)),
                linea(0.9, 'M12 36V33M12 36H14.6'), lleno(caja(18, 74, 74, 26)),
                lleno(repetir(10, (i) => figura([18 + i * 8, 74], [21 + i * 8, 74], [19.5 + i * 8, 65]))),
                hueco(repetir(9, (i) => arco(23 + i * 8, 3, 80, 92)))
            ] },
            { x: 0.31, alto: 0.62, w: 170, piezas: [  // Puente de la Torre
                ...[50, 120].flatMap((x) => [
                    lleno(perfil(x, [[0.4, 0], [5, 17], [5, 20], [11, 21], [11, 100]])), lleno(figura([x - 13, 24], [x - 8, 24], [x - 10.5, 10])),
                    lleno(figura([x + 8, 24], [x + 13, 24], [x + 10.5, 10])), lleno(caja(x - 13, 24, 5, 76), caja(x + 8, 24, 5, 76))
                ]),
                hueco(arco(45, 10, 56, 71), arco(115, 10, 56, 71)), lleno(caja(50, 34, 70, 4), caja(50, 41, 70, 2)), lleno(caja(0, 70, 170, 6)),
                linea(2.4, 'M0 69Q26 64 38 28M132 28Q144 64 170 69'), linea(0.8, repetir(6, (i) => `M${8 + i * 5} 70V${66 - i * 4}M${162 - i * 5} 70V${66 - i * 4}`))
            ] },
            { x: 0.73, alto: 0.72, w: 100, piezas: [  // London Eye
                linea(3, circulo(50, 45, 42)), linea(0.7, repetir(12, (i) => { const a = i * Math.PI / 12; return `M${50 + Math.cos(a) * 42} ${45 + Math.sin(a) * 42}L${50 - Math.cos(a) * 42} ${45 - Math.sin(a) * 42}`; })),
                lleno(repetir(24, (i) => { const a = i * Math.PI / 12; return circulo(50 + Math.cos(a) * 45, 45 + Math.sin(a) * 45, 2); })), linea(3.4, 'M50 45L28 100M50 45L72 100')
            ] },
            { x: 0.9, alto: 1.25, w: 28, piezas: [    // The Shard
                lleno(figura([12.4, 0], [14, 6], [15.2, 2], [27, 100], [1, 100]))
            ] }
        ]
    },
    FRA: {
        nombre: 'PARÍS',
        monumentos: [
            { x: 0.17, alto: 1.35, w: 56, piezas: [   // Torre Eiffel
                lleno('M27.5 0h1L30 14L31.6 40L34.4 52L40 71L56 100H43Q28 73 13 100H0L16 71L21.6 52L24.4 40L26 14z'), lleno(caja(20, 50, 16, 3.2), caja(13.5, 70, 29, 3.6)),
                hueco(figura([25.4, 55], [30.6, 55], [34, 68], [22, 68]), figura([26.8, 24], [29.2, 24], [30.2, 47], [25.8, 47])),
                linea(0.7, 'M25 57L32 67M31 57L24 67M27 26L29.6 34M29 26L26.4 34M26.6 36L30 45M29.6 36L26 45')
            ] },
            { x: 0.74, alto: 0.56, w: 100, piezas: [  // Arco de Triunfo
                lleno(caja(4, 10, 92, 90)), lleno(caja(0, 24, 100, 5), caja(1, 6, 98, 6)), hueco(arco(36, 28, 40, 100)),
                hueco(caja(12, 46, 14, 26), caja(74, 46, 14, 26)), linea(2, 'M15 72V54L19 48L23 54V72M77 72V54L81 48L85 54V72')
            ] },
            { x: 0.91, alto: 0.34, w: 120, piezas: [  // Pirámide del Louvre
                lleno(figura([0, 100], [60, 0], [120, 100])),
                { tipo: 'recorte', grosor: 1.2, trazo: repetir(9, (i) => `M${12 * (i + 1)} 100L${60 + 6 * (i + 1)} ${10 * (i + 1)}M${120 - 12 * (i + 1)} 100L${60 - 6 * (i + 1)} ${10 * (i + 1)}`) }
            ] }
        ]
    },
    RUS: {
        nombre: 'MOSCÚ',
        monumentos: [
            { x: 0.16, alto: 1.05, w: 98, piezas: [   // Catedral de San Basilio
                lleno(perfil(49, [[0.5, 0], [2.6, 7], [2.2, 12], [9, 46], [11, 48], [11, 100]])), lleno(cebolla(21, 26, 9, 100), cebolla(77, 26, 9, 100)),
                lleno(cebolla(35, 42, 7, 100), cebolla(63, 42, 7, 100)), lleno(cebolla(8, 48, 6.5, 100), cebolla(90, 48, 6.5, 100)), lleno(caja(2, 80, 94, 20)),
                hueco(repetir(7, (i) => arco(8 + i * 12.6, 6, 85, 97)))
            ] },
            { x: 0.31, alto: 0.95, w: 46, piezas: [   // Torre Spásskaya y muralla del Kremlin
                lleno(circulo(17, 4, 2.6)), lleno(perfil(17, [[0.4, 4], [1.2, 12], [4.4, 30], [4.4, 36], [7, 37], [7, 52], [11.5, 53], [11.5, 100]])), hueco(circulo(17, 44, 4.2), arco(13, 8, 80, 100)),
                linea(0.9, 'M17 44V40.6M17 44H19.6'), lleno(caja(28, 70, 18, 30), repetir(4, (i) => caja(28 + i * 4.8, 64, 3, 7)))
            ] },
            { x: 0.82, alto: 1.15, w: 124, piezas: [  // Universidad Estatal, una de las Siete Hermanas
                lleno(perfil(62, [[0.5, 0], [1.6, 14], [5, 16], [7, 30], [12, 31], [12, 54], [24, 55], [24, 69], [40, 70], [40, 100]])),
                lleno(perfil(11, [[0.4, 44], [1, 52], [7, 56], [7, 100]]), perfil(113, [[0.4, 44], [1, 52], [7, 56], [7, 100]])), lleno(caja(4, 80, 116, 20))
            ] }
        ]
    },
    CHN: {
        nombre: 'PEKÍN',
        monumentos: [
            { x: 0.15, alto: 0.9, w: 100, piezas: [   // Templo del Cielo
                lleno(perfil(50, [[1.6, 2], [2.8, 9], [13, 17], [21, 20], [21, 23], [13, 24], [13, 31], [21, 37], [30, 41], [30, 44], [19, 45], [19, 52], [29, 58], [39, 63], [39, 67], [25, 68], [25, 85], [37, 85], [37, 90], [44, 90], [44, 95], [50, 95], [50, 100]])),
                hueco(repetir(6, (i) => caja(28 + i * 7.6, 71, 4.6, 13)))
            ] },
            { x: 0.71, alto: 0.46, w: 200, piezas: [  // Puerta de Tiananmén
                lleno(caja(0, 56, 200, 44)), hueco(arco(92, 16, 68, 100), repetir(2, (i) => arco(66 - i * 24, 11, 74, 100) + arco(123 + i * 24, 11, 74, 100))),
                lleno(caja(44, 32, 112, 24)), hueco(repetir(10, (i) => caja(49 + i * 10.6, 39, 6, 16))),
                lleno('M24 36Q38 34 46 24H154Q162 34 176 36z', 'M44 20Q56 18 64 6H136Q144 18 156 20z'), lleno(caja(58, 18, 84, 8))
            ] },
            { x: 0.91, alto: 0.95, w: 72, piezas: [   // Torre CCTV
                lleno(figura([8, 100], [16, 6], [60, 0], [68, 46], [60, 100], [40, 100], [44, 66], [31, 68], [28, 100])), hueco(figura([30, 28], [48, 25], [50, 44], [28, 48]))
            ] }
        ]
    },
    DEU: {
        nombre: 'BERLÍN',
        monumentos: [
            { x: 0.2, alto: 0.56, w: 130, piezas: [   // Puerta de Brandeburgo
                lleno(caja(4, 32, 122, 12), caja(18, 20, 94, 12), caja(44, 14, 42, 6)), lleno(repetir(6, (i) => caja(8 + i * 21.2, 44, 8, 56))), lleno(caja(0, 95, 130, 5)),
                lleno(repetir(4, (i) => `M${50 + i * 7} 14v-6q3 -4 6 0v6z`), figura([78, 14], [84, 14], [81, 0]))
            ] },
            { x: 0.82, alto: 1.4, w: 20, piezas: [    // Torre de televisión
                lleno(perfil(10, [[0.3, 0], [0.8, 26], [1.6, 27], [2.2, 60], [4, 100]])), lleno(circulo(10, 35, 6))
            ] }
        ]
    },
    ITA: {
        nombre: 'ROMA',
        monumentos: [
            { x: 0.2, alto: 0.62, w: 180, piezas: [   // Coliseo
                lleno(figura([0, 100], [2, 44], [58, 42], [62, 8], [176, 14], [180, 100])),
                hueco(repetir(11, (i) => arco(8 + i * 15.4, 9, 76, 98) + arco(8 + i * 15.4, 9, 50, 70)), repetir(7, (i) => arco(68 + i * 15.4, 8, 24, 42)))
            ] },
            { x: 0.82, alto: 0.95, w: 100, piezas: [  // Cúpula de San Pedro
                lleno(caja(49, 0, 2, 10), caja(46, 9, 8, 9)), lleno(cupula(26, 48, 34, 50)), lleno(caja(27, 50, 46, 16)), hueco(repetir(6, (i) => caja(31 + i * 7, 54, 3.4, 10))),
                lleno(caja(2, 66, 96, 34)), hueco(repetir(8, (i) => arco(8 + i * 11, 6, 76, 100)))
            ] }
        ]
    },
    JPN: {
        nombre: 'TOKIO',
        monumentos: [
            { x: 0.14, alto: 1.2, w: 48, piezas: [    // Torre de Tokio
                lleno('M23.6 0h.8L25.4 22L27.6 46L32 72L48 100H38Q24 80 10 100H0L16 72L20.4 46L22.6 22z'), lleno(caja(18.6, 34, 10.8, 4), caja(14, 60, 20, 6)), hueco(figura([22.6, 42], [25.4, 42], [28, 58], [20, 58]))
            ] },
            { x: 0.31, alto: 0.85, w: 56, piezas: [   // Pagoda de cinco pisos
                lleno(caja(27.2, 0, 1.6, 20)), lleno(repetir(5, (i) => { const y = 18 + i * 15; const d = 15 + i * 3; return `M${28 - d} ${y + 7}Q${28 - d * 0.5} ${y + 5} ${28 - 6} ${y}H${28 + 6}Q${28 + d * 0.5} ${y + 5} ${28 + d} ${y + 7}z${caja(28 - d * 0.5, y + 6, d, 11)}`; })), lleno(caja(12, 94, 32, 6))
            ] },
            { x: 0.88, alto: 1.5, w: 18, piezas: [    // Skytree
                lleno(perfil(9, [[0.3, 0], [0.9, 22], [2.2, 23], [2.2, 30], [4.4, 31], [3.4, 36], [2.8, 45], [5.4, 46], [4, 52], [5, 75], [8, 100]]))
            ] }
        ]
    },
    IND: {
        nombre: 'NUEVA DELHI',
        monumentos: [
            { x: 0.17, alto: 0.8, w: 76, piezas: [    // Puerta de la India
                lleno(caja(8, 14, 60, 86), caja(4, 22, 68, 5), caja(14, 6, 48, 8), caja(28, 0, 20, 6)), hueco(arco(25, 26, 38, 100), caja(12, 52, 8, 22), caja(56, 52, 8, 22))
            ] },
            { x: 0.82, alto: 0.5, w: 150, piezas: [   // Templo del Loto
                lleno('M75 0Q97 40 92 92H58Q53 40 75 0z', 'M46 18Q78 44 78 92H34Q30 50 46 18z', 'M104 18Q72 44 72 92H116Q120 50 104 18z', 'M20 40Q52 58 54 92H10Q8 62 20 40z', 'M130 40Q98 58 96 92H140Q142 62 130 40z'), lleno(caja(0, 90, 150, 10))
            ] }
        ]
    },
    BRA: {
        nombre: 'RÍO DE JANEIRO',
        monumentos: [
            { x: 0.17, alto: 1.35, w: 120, corte: 0.63, piezas: [  // Cristo Redentor en el Corcovado
                lleno('M0 100Q26 78 40 56Q50 42 56 41H64Q72 46 80 60Q94 82 120 100z'), lleno(caja(57, 34, 6, 9)), lleno(perfil(60, [[2.2, 13], [2.4, 20], [3.4, 35]])), lleno(figura([42, 14], [60, 12.4], [78, 14], [78, 16.4], [62, 18.5], [58, 18.5], [42, 16.4])), lleno(circulo(60, 9, 2.6))
            ] },
            { x: 0.83, alto: 0.85, w: 170, firme: true, piezas: [  // Pan de Azúcar
                lleno('M50 100C56 52 72 6 96 5C122 8 134 58 170 100z', 'M0 100C8 78 22 62 40 62C58 64 66 84 84 100z'), linea(0.9, 'M40 62L96 6')
            ] }
        ]
    },
    AUS: {
        nombre: 'SÍDNEY',
        monumentos: [
            { x: 0.19, alto: 0.5, w: 190, piezas: [   // Ópera
                lleno(vela(28, 58, 78), vela(64, 48, 58), vela(96, 36, 38)), lleno(vela(34, -26, 34)), lleno(vela(126, 34, 48), vela(148, 28, 32)), lleno(caja(4, 82, 182, 18))
            ] },
            { x: 0.78, alto: 0.6, w: 250, piezas: [   // Puente de la bahía
                lleno('M20 74Q125 -52 230 74H221Q125 -28 29 74z'), linea(1, repetir(21, (i) => { const u = 0.08 + i * 0.042; const y = 74 * ((1 - u) ** 2 + u * u) - 56 * u * (1 - u); return `M${29 + 192 * u} 74V${y}`; })),
                lleno(caja(0, 72, 250, 6), caja(10, 46, 14, 54), caja(226, 46, 14, 54))
            ] }
        ]
    },
    EGY: {
        nombre: 'EL CAIRO',
        monumentos: [
            { x: 0.19, alto: 0.72, w: 250, firme: true, piezas: [  // Pirámides de Guiza
                lleno(figura([0, 100], [66, 6], [132, 100])), lleno(figura([100, 100], [156, 20], [212, 100])), lleno(figura([194, 100], [222, 60], [250, 100])),
                { tipo: 'recorte', grosor: 1.4, trazo: 'M66 6L84 100M156 20L170 100M222 60L230 100' }
            ] },
            { x: 0.82, alto: 0.42, w: 160, piezas: [  // Esfinge
                lleno('M0 100V88H52V70Q46 52 50 30Q52 8 68 6Q86 8 88 30L94 60Q130 52 150 66Q160 78 160 100z'), hueco(caja(58, 26, 5, 3), caja(72, 26, 5, 3), caja(62, 42, 11, 2))
            ] }
        ]
    },
    PER: {
        nombre: 'MACHU PICCHU',
        monumentos: [
            { x: 0.2, alto: 1.15, w: 190, firme: true, piezas: [   // Huayna Picchu y las terrazas
                lleno('M40 100Q58 76 66 48Q74 14 88 4Q98 2 104 16Q114 44 130 62Q150 80 190 100z', 'M0 100Q14 84 26 62Q34 52 42 62Q54 82 70 100z'),
                { tipo: 'recorte', grosor: 1.1, trazo: repetir(6, (i) => `M${96 - i * 3} ${68 + i * 5}H${136 + i * 7}`) }
            ] },
            { x: 0.82, alto: 0.42, w: 180, piezas: [  // Recintos de piedra
                lleno(figura([0, 100], [0, 84], [30, 84], [30, 70], [62, 70], [62, 58], [180, 58], [180, 100])), lleno(figura([12, 84], [12, 64], [20, 52], [28, 64], [28, 84])), lleno(figura([70, 58], [70, 32], [84, 14], [98, 32], [98, 58])),
                lleno(figura([112, 58], [112, 36], [125, 20], [138, 36], [138, 58])), lleno(figura([150, 58], [150, 40], [162, 26], [174, 40], [174, 58])),
                hueco(figura([80, 56], [81, 40], [87, 40], [88, 56]), figura([121, 56], [122, 43], [128, 43], [129, 56]), figura([158, 56], [159, 45], [165, 45], [166, 56]))
            ] }
        ]
    },
    MEX: {
        nombre: 'CIUDAD DE MÉXICO',
        monumentos: [
            { x: 0.15, alto: 1.1, w: 46, piezas: [    // Ángel de la Independencia
                lleno(perfil(23, [[3.2, 24], [2.4, 27], [2.8, 78], [6, 80], [6, 88], [14, 89], [14, 94], [22, 95], [22, 100]])), lleno(perfil(23, [[4.4, 21], [4.4, 24]])),
                lleno(perfil(23, [[1, 8], [1.4, 12], [2.4, 21]])), lleno(circulo(23, 6.4, 1.5)), lleno('M22 12Q14 6 13 0Q12 12 21 17z', 'M24 12Q32 6 33 0Q34 12 25 17z')
            ] },
            { x: 0.83, alto: 1.3, w: 34, piezas: [    // Torre Latinoamericana
                lleno(perfil(17, [[0.3, 0], [0.8, 20], [2.4, 21], [2.4, 26], [6, 27], [6, 33], [8.6, 34], [8.6, 80], [15, 81], [15, 100]]))
            ] }
        ]
    },
    ARG: {
        nombre: 'BUENOS AIRES',
        monumentos: [
            { x: 0.17, alto: 1.2, w: 20, piezas: [    // Obelisco
                lleno(perfil(10, [[0.1, 0], [3.4, 9], [5.4, 96], [8, 96], [8, 100]]))
            ] },
            { x: 0.82, alto: 0.8, w: 150, piezas: [   // Congreso de la Nación
                lleno(caja(74, 0, 2, 10), caja(71, 9, 8, 8)), lleno(cupula(56, 38, 32, 46)), lleno(caja(57, 46, 36, 18)), hueco(repetir(5, (i) => caja(61 + i * 6.4, 50, 3.2, 12))),
                lleno(caja(4, 70, 142, 30), caja(44, 62, 62, 10)), lleno(figura([46, 70], [75, 60], [104, 70])), hueco(repetir(6, (i) => caja(50 + i * 9, 76, 5, 24)), repetir(3, (i) => arco(12 + i * 11, 6, 78, 94) + arco(109 + i * 11, 6, 78, 94)))
            ] }
        ]
    }
};

// Pinta un monumento en un lienzo propio de `alto` píxeles. iluminado: visto de noche, con
// los focos encendidos; si no, solo la silueta negra
function pintarMonumento({ w, piezas }, alto, iluminado) {
    const escala = alto / 100;
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.ceil(w * escala);
    lienzo.height = Math.ceil(alto);
    const c = lienzo.getContext('2d');
    c.scale(escala, escala);
    c.fillStyle = c.strokeStyle = '#0b0303';
    c.lineCap = 'round';

    piezas.forEach(({ tipo, trazo, grosor }) => {
        const camino = new Path2D(trazo);
        c.globalCompositeOperation = tipo === 'hueco' || tipo === 'recorte' ? 'destination-out' : 'source-over';
        c.lineWidth = grosor ?? 1;
        if (tipo === 'lleno' || tipo === 'hueco') c.fill(camino);
        else c.stroke(camino);
    });

    if (iluminado) {
        const focos = c.createLinearGradient(0, 0, 0, 100);
        focos.addColorStop(0, 'rgba(255, 90, 60, 0.28)');
        focos.addColorStop(1, 'rgba(255, 170, 110, 0.85)');
        c.globalCompositeOperation = 'source-atop';
        c.fillStyle = focos;
        c.fillRect(0, 0, w, 100);
    }
    return lienzo;
}
