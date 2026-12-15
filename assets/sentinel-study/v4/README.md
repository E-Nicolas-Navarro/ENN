# Sentinel 04 · explorador de campo

Busto original editable. La cabeza se inclina sobre el apoyo del cuello para
dirigir la mirada; el cartucho de la V3 sigue siendo de apertura fija. Retrato
estático en Blender, rig interactivo independiente en la web. Criterios de Anatomy (escala Hero) aplicados en Blender,
no un dibujo SVG. Medidas de diseño en mm, +Z arriba, frente hacia -Y.

## Despiece previsto antes de construir
- Base: caja torácica central, anillo de carga, junta, pista de giro, dos
  clavículas, dos bujes, dos hombreras curvadas y sus tapas.
- Cuello: columna, fuelle, asiento del atlas, dos pistones con cuerpo, sello,
  vástago y rótulas superior e inferior; dos mazos con botas en ambos extremos.
- Cabeza: cráneo, coronilla, frente, placa orbital izquierda, placa orbital
  derecha, placa inferior, mandíbula, rejilla, dos tapas temporales, dos
  apoyos laterales, rodamientos, ejes y tornillos de retención.
- Óptica principal: cilindro, brida, anillo de servicio, vidrio, seis trampas
  de luz, diafragma, lente, fondo y tornillería de la V3. Nuevo asiento curvo,
  aro protector, índice, única luz de estado ámbar. Dos objetivos auxiliares
  con aros propios, sellos, vidrio y fondo.
- Ropa en una colección aparte: capucha con borde vuelto, pespunte y cuello
  recogido. No sustituye a la prueba de física de la V1.

Revisar la silueta sin ropa, el asiento de los tres objetivos, los laterales,
los terminales del cuello y un plano de detalle antes del retrato vestido.

## Revisión

- Abrir **sentinel-v4.blend** para editar el busto. La colección 08 agrupa la
  capucha, el cuello y los remates. Ocultarla en vista y render para ver el
  mecanismo. La orientación del cuello y de la ropa está diseñada para la
  pose entregada; los archivos .blend no incluyen la animación web.
- **sentinel-v4-window.blend** es una copia independiente con sol a través de
  lamas, ventana reflejada en los vidrios y partículas de polvo. No sincroniza
  cambios con la primera escena: si cambia el modelo, regenerar la copia.
- **/** y **/lab/sentinel/v4** usan el rostro **E** de
  `../face-study/sentinel-e.blend`, con el cuello, la capucha y el manto
  de la V4. La galería incluye el estudio, el mecanismo sin capucha,
  la vista frontal, el despiece y una toma de la V3. Ventanal es
  interactiva; «Ver original» abre el mismo WebP que sirve de póster.

### Retrato en tiempo real

- Solo en la portada, al entrar o al volver a pulsar **Sentinel 04**, baja
  la mirada, levanta la cabeza y la ladea. Los hombros compensan el gesto
  con retraso. El shader simula una franja de sol sobre la geometría en
  movimiento, en el eje de las lamas de Blender. El iris y las aletas
  reaccionan sin acercar la cámara. Tras unos segundos sin interacción,
  mira de lado sin repetir el saludo. El estudio conserva el inicio neutro.
- Mover el puntero sobre el retrato o usar las flechas para dirigir la
  mirada. Clic, toque o Enter para enfocar. El diafragma de ocho hojas se
  cierra y afloja al fijar el foco; las tres aletas bajo la nariz se abren
  de arriba abajo y vuelven a su sitio. Con movimiento reducido empieza en
  pausa. Sin WebGL2 queda el render de Blender.
- **Wireframe** alterna la vista sombreada y la malla triangular del GLB
  web, no la topología de alta resolución del .blend. El recuento excluye
  el fondo. Usa los mismos pliegues y la misma pose, incluso en pausa.
  Con movimiento reducido se puede cargar la malla sin iniciar la animación.
- El GLB de E tiene cinco mallas en metros con Z arriba. El nodo
  head guarda las matrices de Blender, pivote y margen de proyección (1,16).
  En E, primaryOptic y secondaryOptic indican los centros proyectados del
  iris y su vidrio. cheekProjection y crownProjection sitúan dos tomas
  recortadas donde la cámara inicial no ve el pómulo al girar ni la parte
  superior de la capucha al bajar la cabeza.
  El diafragma se dibuja en el material del vidrio, no suma geometría al
  wireframe. Las sombras de las placas de Cycles no se recalculan al girar.
- Durante la exportación de E, `portrait_detail()` ajusta el grano del
  esmalte, el cepillado del metal y la trama en las UV originales de la tela.
  `plate-crops.json` delimita cabeza, capucha y manto en la cámara con margen
  (izquierda, derecha, abajo, arriba; origen abajo a la izquierda). Cycles
  recorta el espacio transparente y el shader transforma solo las coordenadas
  de lectura de esas tres placas. Los centros ópticos y las proyecciones de
  pómulo y coronilla siguen en sus coordenadas originales.
- La quinta malla, `fins`, sí se articula en 3D. Su atributo `_blade` indica
  fila, posición transversal y distancia al eje superior. Gira en el plano
  de `finUp` y `finFront` antes de seguir la cabeza. El material aproxima
  el reflejo del ventanal al inclinarse. Las aletas se ocultan a cámara al
  hornear `head.webp` y `cheek.webp` para no duplicarlas.
- Los hombros siguen con retraso el 18 % del giro y el 14 % de la inclinación.
  En el manto, el atributo `_cowl` guarda en X la libertad del borde (arrastre
  y parte del viento de la capucha). Y/Z indican cuánto cambia la visibilidad
  de la luz «Sky portal» frente al reposo, a −0,18 y +0,22 rad. Se trazan
  32 rayos por vértice y pose contra la cabeza y la capucha al exportar.
  El shader interpola esas diferencias, sin volver a aplicar las sombras
  del render base. Regenerar con `--geometry-only` si cambian los anclajes.
- La tela liviana usa una membrana amortiguada. **NeDO** carga a pedido
  [NeDO Web Sim](https://github.com/scottstts/NeDO-Web-Sim), adaptación
  independiente de [NeDO](https://zhoujingyu.com/nedo/), con pesos deformables
  FP32 del 05/12/2026 y ejecución WebGPU. El control se enciende cuando llega
  la primera lectura válida. Si falla, sigue la versión liviana. Los archivos
  LICENSE y NOTICE de la biblioteca están en public/studies/sentinel/live/credits/.
- pattern.bin contiene 33 × 17 puntos XYZ en Float32 little-endian del patrón
  exterior, sin grosor ni costuras. NeDO trabaja en el marco local del busto
  con viento, apoyo esférico del cráneo, anclajes y sujeciones elásticas. Los
  desplazamientos se transmiten por UV, limitados a 33 mm por componente.
  No incluye autocolisión, contacto detallado con piezas ni simulación del
  cuello de tela. El cálculo se pausa al salir de pantalla.

### Exterior · versión activa

El retrato de portada y la vista interactiva del estudio usan
`public/studies/sentinel/live/field/`. Para editar el modelo, abrir
`assets/sentinel-study/face-study/sentinel-field.blend`: incluye el casco con
aros y placas independientes, la capucha reforzada, el cuello y el patio.
Para volver a exportar desde esa escena, sin volver a montar la luz:

```sh
blender -b assets/sentinel-study/face-study/sentinel-field.blend --python-exit-code 1 \
  -P scripts/export-sentinel-live.py -- --optix
```

Para reconstruir la variante desde E, el siguiente comando aplica
`scripts/sentinel_v4/field.py` y **reemplaza la copia de Exterior**, no el original.
Omitir `--save-field` si solo se necesitan los recursos web. El póster para
movimiento reducido y las siete placas se exportan con los mismos materiales.

```sh
blender -b assets/sentinel-study/face-study/sentinel-e.blend --python-exit-code 1 \
  -P scripts/light-sentinel-v4.py -P scripts/export-sentinel-live.py -- \
  --setup-only --field --save-field --optix
```

### Ventanal · versión anterior

Para regenerar las placas en `public/studies/sentinel/live/e/` desde
la raíz, montar el ventanal en memoria, sin guardar cambios al .blend:

```sh
blender -b assets/sentinel-study/face-study/sentinel-e.blend --python-exit-code 1 \
  -P scripts/light-sentinel-v4.py -P scripts/export-sentinel-live.py -- --setup-only --optix
```

El póster estático `public/studies/sentinel/e/e-window.webp` es el render
completo de esa cámara, no una placa de animación. El comando anterior
no lo sobrescribe. Para renderizarlo con los mismos materiales:

```sh
blender -b assets/sentinel-study/face-study/sentinel-e.blend --python-exit-code 1 \
  -P scripts/light-sentinel-v4.py -P scripts/export-sentinel-live.py -- --setup-only --optix \
  --plates-only --only poster --out public/studies/sentinel/e
```

Para regenerar **solo la versión anterior** en
`public/studies/sentinel/live/`:

```sh
blender -b assets/sentinel-study/v4/sentinel-v4-window.blend --python-exit-code 1 -P scripts/export-sentinel-live.py -- --optix
```

Omitir --optix para CPU. Para iterar por separado, usar --geometry-only,
--pattern-only o --plates-only. La geometría también actualiza el patrón.

### Reproducir desde la raíz con Blender 5.3

Usar procesos de fondo. La generación puede reemplazar las salidas; para
trabajar sobre cambios manuales usar otra carpeta con --out. Se necesita el
archivo de la V3 para importar la óptica al construir la V4, no para abrirla.

```sh
blender -b --factory-startup --python-exit-code 1 -P scripts/build-sentinel-v4.py -- --samples 48 --views portrait structure
blender -b --factory-startup --python-exit-code 1 -P scripts/build-sentinel-v4.py -- --samples 32 --views detail front --out /tmp/enn-v4-extra
cp /tmp/enn-v4-extra/sentinel-v4-{detail,front}.png assets/sentinel-study/v4/
blender -b assets/sentinel-study/v4/sentinel-v4.blend --python-exit-code 1 -P scripts/audit-sentinel-v4.py
blender -b assets/sentinel-study/v4/sentinel-v4.blend --python-exit-code 1 -P scripts/light-sentinel-v4.py -- --optix
```

El primer script sin --views genera las cuatro tomas de estudio a la misma
calidad. Acepta --cpu o --preview para pruebas rápidas. El último usa CPU
si se omite --optix. La escena de ventana se guarda por separado.

### Comprobaciones

La auditoría relee el archivo de estudio: 564 mallas evaluadas sin valores no
finitos, posición de la brida respecto al vidrio 7,5 mm. En esta pose, el BVH
de las tres superficies textiles no detectó cruces entre caras no adyacentes
ni con las demás mallas. Ver assembly-check.json. No verifica curvas, sólidos
contenidos, contactos entre piezas rígidas ni movimiento. No se usó el
validador SVG de Anatomy.
