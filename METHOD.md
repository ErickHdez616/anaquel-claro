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

## CSV de revisión

La interfaz y `node cli.js --out csv` usan el mismo formato. Al descargar, se incluyen todas las claves en orden de prioridad. Estos campos se repiten para que una fila se pueda interpretar por separado.

| Campo | Significado | Ejemplo |
| --- | --- | ---: |
| `cut` | Fecha de corte de los datos cargados | 2026-12-01 |
| `review_days` | Días entre revisiones | 7 |
| `horizon` | Días de cobertura, incluidos cuatro de entrega y dos de reserva | 13 |
| `budget_cents` | Límite inicial de todo el plan en centavos de MXN | 1800000 |

Para comprobar el saldo, toma una sola vez el límite y réstale la suma de `proposed_cents`. En la muestra, 1,800,000 menos 1,799,780 deja 220 centavos. La columna `line_cents` también incluye ofertas pospuestas. Si usas un lector previo, selecciona por encabezado porque se agregaron `review_days` y `budget_cents`.

El navegador propone `review-2026-12-01-every7d-MXN18000.00.csv`. El nombre muestra pesos con dos decimales. Para repetir el cálculo necesitas el mismo inventario, las mismas ofertas y los tres valores de entrada. **Recalcular** aplica el presupuesto, el intervalo y la fecha de corte de **Cargar CSV** a los datos que ya están en pantalla. Para cambiar también los datos, elige ambos archivos y pulsa **Calcular** en ese panel. Cambiar de idioma conserva tus ediciones. Si cambias los parámetros, debes actualizar el cálculo antes de exportar. La terminal respeta la ruta que elijas mediante redirección.

## Review CSV

**Export review** and `--out csv` produce the same rows for the same inputs. The suggested filename uses the cut date, review interval and MXN spending cap in pesos. Inside the CSV, `budget_cents` repeats the original cap in integer MXN cents on every row. Subtract the sum of `proposed_cents` from one copy of that cap to reconcile the balance. A deferred item can still have a positive `line_cents` amount.

**Recompute** applies the budget, review interval and date from **Load CSV** to the current dataset. Use **Calculate** inside the import panel to load two new files. Switching languages keeps pending edits. Apply changes to these settings before export.

To replay the sample, use `node cli.js --cut 2026-12-01 --review 7 --budget 1800000 --out csv`. These three inputs correspond to `cut`, `review_days` and `budget_cents`. The derived `horizon` adds six days to the review interval. For other data, supply the original files with `--stock` and `--offers`. Keep headers when importing the review and choose a new path for each redirection. Identical settings on different catalogs can produce the same suggested filename.

[The export tests](checks/review-export.test.js) compare the full CSV text from the CLI and the shared engine for the full sample and the small input files. They also check quoted item names, cent precision, a leap-day cut and the spending total. These checks run locally without a browser.

## Lo que debe resolver la persona

La regla busca desembolso bajo por línea y prioriza faltantes cercanos. Puede dejar dinero disponible o posponer artículos valiosos. No maximiza margen, utilidad ni surtido conjunto. Una compra consolidada puede cambiar los fletes, descuentos, impuestos y mínimos. Tampoco modelo demanda estacional, promoción, caducidad, capacidad de almacén, devoluciones ni más de un arribo previsto por artículo.

Si el proveedor maneja plazos hábiles o costos por pedido consolidado, acuerda otra regla antes de usar la tabla. El ejemplo permite datos locales para práctica. Usa solamente datos desidentificados con autorización. Verifica que no queden copias sensibles en descargas.

## Evaluación de la lectura con IA

`node lab/grade.js` usa la respuesta guardada. Para contrastar otro intento sobre las mismas notas, guarda el arreglo JSON con las claves exactas en `local/attempt.json` y ejecuta `node lab/grade.js local/attempt.json --details`. Crea `local` primero. El código de salida es 0 con coincidencias completas, 1 con diferencias o citas ausentes y 2 con un error de formato.

El verificador comprueba ID, campos, valores, abstenciones y presencia de cada cita en el texto de su nota. Una coincidencia literal puede referirse a otro concepto. No extrapoles los resultados a proveedores reales. La clave está diseñada solo para este ejercicio. Quien generó las notas y su clave diseñó también el ejercicio, por lo que solo la respuesta se obtuvo sin acceso a la clave. Las notas se crearon con apoyo de IA. La repetición con otro modelo puede arrojar resultados distintos.

Para reconstruir el material de la interfaz después de un cambio deliberado en el ejercicio ejecuta `node lab/freeze.js`. Esto vuelve a generar `docs/trial.js`. El tablero de inventario lee sus propias filas estructuradas. No ingiere automáticamente la salida del asistente.
