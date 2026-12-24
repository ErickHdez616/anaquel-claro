# Cómo se obtiene cada cifra

## Datos

- [Inventario de prueba](samples/stock.csv) con una fila por clave. `on_hand` es el conteo físico que incluye las piezas reservadas. `reserved` son compromisos previos. `sold_28` son unidades vendidas durante los 28 días anteriores. `days_in_stock` cuenta cuántos de esos días hubo existencias.
- `inbound` indica unidades confirmadas en tránsito. `arrival` es el número de días hasta el arribo, con 0 para el inicio de hoy. Si no hay tránsito, deja la fecha relativa vacía. Una cantidad positiva sin fecha se remite a revisión.
- [Ofertas de prueba](samples/offers.csv) con una fila por combinación de `sku` y `vendor`. `pack` indica piezas por empaque. `min_packs` es el mínimo en empaques. `pack_cents` y `freight_cents` representan importes finales de cada empaque y un flete fijo para la línea, en centavos de MXN. `lead` indica días naturales hasta recibir la compra. `valid_from` y `valid_to` son fechas inclusivas para ordenar.
- Usa cifras enteras sin separador de millares. Las fechas siguen AAAA-MM-DD. Claves y proveedores empiezan por una letra mayúscula. Pueden incluir letras mayúsculas sin acento, números, guion y guion bajo. Longitud máxima de 24 caracteres.
- CSV con coma, UTF-8 y cabecera exacta. Las comillas dobles se duplican dentro de campos entrecomillados. Se rechazan saltos de línea dentro de campos, columnas adicionales, encabezados ambiguos y filas duplicadas. Interfaz y terminal admiten hasta 6 MB por archivo, 15,000 productos y 60,000 ofertas.

## Política que elegí para el ejercicio

1. Resto reservas al inventario físico. Si el resultado es negativo, el arribo no tiene fecha o hay menos de 21 días de inventario observado, pido revisar antes de proponer compras.
2. El horizonte H suma cuatro días máximos de entrega, dos días de colchón y el intervalo hasta la siguiente revisión. Cuento desde el inicio del día 0 hasta el final del día H−1.
3. Para cada día calculo la demanda acumulada `D(t) = techo(ventas × t / días con stock)`. El techo se aplica una sola vez al acumulado. Encuentro el primer día en que el inventario sería insuficiente al cierre.
4. Resto las existencias libres y los arribos dentro del horizonte a D(H). Compruebo también la falta máxima previa al arribo. Si solo falta mercancía temporalmente pido a la persona responsable revisar el plazo. Cuando ambos faltantes son positivos cubro el mayor.
5. Excluyo ofertas que han caducado, aún no aplican, superan los cuatro días de entrega o llegan después del primer faltante. El arribo ocurre al inicio del día, antes de la demanda de ese día.
6. Aplico `paquetes = máximo(mínimo, techo(faltante / piezas por paquete))`. El costo total es `paquetes × precio del paquete + flete`. Resuelvo empates por menos unidades, menor plazo y código de proveedor. Comparo contra la oferta factible de menor costo por pieza antes del flete. La división de precios se compara mediante productos cruzados enteros.
7. Ordeno por primer día de falta, mayor ritmo de ventas y clave. Solo incluyo líneas completas que caben en el saldo restante. Si una línea excede el saldo, sigo con la siguiente. La vista de todos los artículos está por clave para facilitar la búsqueda. El CSV y los filtros de estado siguen la prioridad del plan.

La salida identifica propuestas, revisiones, faltantes pospuestos y artículos cubiertos. `line_cents` mantiene el costo comparado, incluso cuando el presupuesto impide elegirlo. Solo `proposed_cents` participa en el total. `requires_human_review` vale `YES` en todas las filas. “Disponible” es el saldo después de la propuesta hipotética.

## Lo que debe resolver la persona

La regla busca desembolso bajo por línea y prioriza faltantes cercanos. Puede dejar dinero disponible o posponer artículos valiosos. No maximiza margen, utilidad ni surtido conjunto. Una compra consolidada puede cambiar los fletes, descuentos, impuestos y mínimos. Tampoco modelo demanda estacional, promoción, caducidad, capacidad de almacén, devoluciones ni más de un arribo previsto por artículo.

Si el proveedor maneja plazos hábiles o costos por pedido consolidado, acuerda otra regla antes de usar la tabla. El ejemplo permite datos locales para práctica. Usa solamente datos desidentificados con autorización. Verifica que no queden copias sensibles en descargas.

## Evaluación de la lectura con IA

`node lab/grade.js` usa la respuesta guardada. Para contrastar otro intento sobre las mismas notas, guarda el arreglo JSON con las claves exactas en `local/attempt.json` y ejecuta `node lab/grade.js local/attempt.json --details`. Crea `local` primero. El código de salida es 0 con coincidencias completas, 1 con diferencias o citas ausentes y 2 con un error de formato.

El verificador comprueba ID, campos, valores, abstenciones y presencia de cada cita en el texto de su nota. Una coincidencia literal puede referirse a otro concepto. No extrapoles los resultados a proveedores reales. La clave está diseñada solo para este ejercicio. Quien generó las notas y su clave diseñó también el ejercicio, por lo que solo la respuesta se obtuvo sin acceso a la clave. Las notas se crearon con apoyo de IA. La repetición con otro modelo puede arrojar resultados distintos.

Para reconstruir el material de la interfaz después de un cambio deliberado en el ejercicio ejecuta `node lab/freeze.js`. Esto vuelve a generar `docs/trial.js`. El tablero de inventario lee sus propias filas estructuradas. No ingiere automáticamente la salida del asistente.
