# Sentinel 04 · V5 / retrato de campo

**Hero — intención.** El captor ámbar busca el puntero, enfoca y arrastra la
cabeza sobre el cuello; la ropa amortigua el movimiento del conjunto. Es
un busto de tres cuartos, no un visor de órbita libre. Conserva la escala
y el gesto del estudio pero reconstruye la cara.

## Cómo verlo

- Abrí **sentinel-v5.blend** (Blender 5.3). En la vista 3D, **Espacio**
  reproduce ocho segundos a 24 fps. El cuadro **1** es la pose de referencia,
  **58** y **134** muestran el recorrido de los pistones y **110** el flanco
  del respirador. **F12** renderiza con la luz del patio en Cycles. En la
  vista sólida se oculta la escenografía para que puedas rodear el busto.
- En `00 | Pivot`, seleccioná `Head · rest pose`: **R Z** gira la cabeza y
  **R X** la inclina. `Shoulders` mueve los apoyos inferiores y `Orbit`
  controla la cámara. Los seguidores de `05p | Damper L/R` copian la posición
  de su anclaje y apuntan al opuesto: entran y salen sin escalar el metal.
  Las claves de cabeza y hombros vuelven a aplicarse al cambiar de cuadro.
- En **/** y **/lab/sentinel/v4**, mové el cursor o usá las flechas. Clic,
  toque o Enter enfoca el ojo y abre las aletas. **Wireframe** muestra la
  malla web, incluso con la pose en pausa. La portada agrega el armado y un
  giro automático que cede el control al usuario. Con movimiento reducido
  empieza en el póster; NeDO es opcional.

## Registro y despiece

Referencia del autor: `../image.png_c3872faa_2K.jpg` (2304 × 1728).
Coordenadas de diseño en su encuadre de 2000 × 1500, desde arriba. El
retrato vertical extiende el busto sin deformar el encuadre. La profundidad
es una reconstrucción: una vista sola no determina la cara oculta.

| Hito | x | y | Observación |
|---|---:|---:|---|
| Borde de la visera | 720 | 155 | Dos costuras y cámara de aire |
| Puerto frontal | 731 | 313 | Tapa negra y tirador de metal |
| Objetivo principal | 888 | 643 | Aro de ~155 × 178, pupila hacia la derecha |
| Objetivo lejano | 639 | 691 | Aro de ~95 × 120; no alinear las dos alturas |
| Relés secundarios | 575 / 979 / 1010 | 641 / 574 / 661 | Ópticas y conectores, no tornillos pintados |
| Filtro superior | 724 | 591 | Trapecio perforado, estrecho abajo |
| Puente blanco | 736 | 748 | Quiebre y solapas en ambos lados |
| Sensor mandibular | 1017 | 876 | Dentro del conducto abierto |
| Respirador | 797 | 979 | Malla retraída en la carcasa oscura |
| Barbilla | 837 | 1204 | Cierre metálico dentro de patín claro |

Construcción inspirada en el método Anatomy, con mallas y trazado de rayos
de Blender en lugar del kit de dibujo isométrico:

- Chasis: pan craneal, cubierta frontal, junta del arco orbital, tapa de
  servicio, labio, tirador, bisagra, placas de ambas sienes, junta de goma,
  cubierta del indicador, su ventana ámbar, soporte y bisel.
- Módulo de cada ojo: campana de apoyo, junta oscura, montura, brida,
  aro exterior, escala, tornillos de retención, aro pulido, muescas,
  trampa de luz, parasol, camisa interior, anillo cobrizo, diafragma,
  retorno cálido, menisco y lente. Tres captadores de distinto calibre,
  tubería transversal con dos racores y contactos de cobre entre monturas.
- Nariz: marco superior, chapa perforada, conducto, trabas exteriores,
  placa inferior, bisagra, pasador, puente, dos aletas blancas, biseles,
  retenes y dos seguros. Pómulo largo dividido, junta de latón, pinza,
  abertura lateral, conducto corrugado y su tubo óptico.
- Mandíbula: dos fundiciones, carril central, nervio superior, filtro
  inferior, marco y rejilla, tres aletas de ventilación, dos tirantes
  cerámicos con bisagras, pivotes, cojinetes, tapas, buffer de mentón,
  cierre, patín, dos pares de tornillos y retén.
- Marcas: logotipo ENN, dos códigos de barras, serie 04, franja de
  servicio, tres marcas de calibración, triángulos y rayas de desgaste.
- Cuello: apoyo, casquillos concéntricos, rótulas, cilindros, vástagos,
  retenes de bronce, fuelles, dos mazos con terminales, clavículas y yugo.
- Vestuario: capucha, forro, dobladillo, ribete, costura de coronilla,
  pespunte doble, tiras, ojetes, lazada, cordones con cantoneras, cuello
  con vueltas, hombreras, correas de carga, trabillas, reguladores y hebillas.
- Patio: muros, vanos, jambas, carpintería, losas, vidrios y pasamanos.
  Iluminación lateral de tarde, relleno de cielo y rebote del pavimento.

## Comprobaciones

El [informe del archivo reabierto](assembly-check.json) mide los volúmenes
del modelo, **no** dimensiones físicas deducidas de la referencia. A la
altura de los dos seguros, el nervio sobresale 52,40 y 50,45 mm de los
flancos. La malla queda 19,69 mm por detrás del borde local. El auditor
comprueba 44 piezas cerradas, el registro de las ópticas, el orden de
los paneles, 27 poses límite y los dos pistones en cada cuadro del ciclo.

Para la web se exportan seis mallas (111.458 triángulos). La cámara del
usuario acompaña el giro; las cámaras que registran las texturas quedan
fijas. Tres vistas del rostro y una toma elevada adicional de la capucha
cubren los ángulos de uso, no una vuelta de 360°. Las nueve texturas de
iluminación suman 8.179.467 texeles, sin contar el póster. El sombreado
variable de la cerámica y los vástagos se calcula en tiempo real. El GLB
solo no incluye las proyecciones ni el movimiento: usar la web o el .blend.

## Reproducir desde la raíz del repositorio

```sh
V5=assets/sentinel-study/v5/sentinel-v5.blend
blender -b "$V5" --python-exit-code 1 -P scripts/audit-sentinel-v5.py -- --report /tmp/v5-check.json
blender -b "$V5" --python-exit-code 1 -P scripts/export-sentinel-live.py -- --optix --out /tmp/v5-live
blender -b "$V5" --python-exit-code 1 -P scripts/render-sentinel-v5.py -- --optix --out /tmp/v5-prints
npm run typecheck && npm test
```

Omití `--optix` para CPU. Para publicar un cambio local de geometría,
generá las placas y el GLB juntos: `plate-crops.json` también se lee desde
el shader. Sin `--out`, los dos pases escriben directamente en
`public/studies/sentinel/live/v5/` y `public/studies/sentinel/v5/`.

Para reconstruir el maestro desde `scripts/sentinel_v5/` se usan también las
primitivas de `scripts/sentinel_v4/`. **Hacé una copia de tus ediciones**:
`blender -b --factory-startup --python-exit-code 1 -P scripts/build-sentinel-v5.py -- --save`
reemplaza el archivo editable. No hace falta ejecutarlo para usar el modelo.

