# Anaquel claro

**[Reposición en español](https://erickhdez616.github.io/anaquel-claro/) · [Restocking in English](https://erickhdez616.github.io/anaquel-claro/?lang=en) · [Taller de 30 minutos / Workshop](WORKSHOP.md)**

Una tienda necesita cinco tarjetas. El proveedor N vende doce a $8 cada una. El proveedor S vende cinco a $10 y cobra $5 de envío. ¿Cuál requiere menos efectivo esta semana? Con N se pagan $96. Con S, $55. Armé esta hoja para comparar el dinero que sale de caja cuando cambian el empaque y el flete.

![Vista de reposición de un inventario de papelería con el costo de dos presentaciones y el límite de gasto](preview.jpg)

**Qué hice.** Separé la lectura de cotizaciones con IA, la aritmética en centavos y la decisión del responsable. El lector de CSV y la versión de terminal comparten el mismo motor. Preparé el catálogo y las notas para esta herramienta con apoyo de IA. Las propuestas requieren autorización de compra.

**What I built.** A bilingual restocking worksheet for small shops. I compare pack sizes, freight, minimum quantities and arrival dates against one stock target, then show how a cash limit changes the proposed list. An independent reading of the supplier notes keeps uncertain terms open for review. The owner makes the final decision.

## Costo por pedido

Preparé una [hoja para imprimir](https://erickhdez616.github.io/anaquel-claro/handout/) en español y una [versión en inglés](https://erickhdez616.github.io/anaquel-claro/handout/?lang=en). Las primeras cinco decisiones se revisan en pareja. En la sexta, el responsable debe identificar un cargo desconocido, pedir una aclaración y comprobar si la respuesta cambia su elección. Hay una alternativa en papel y una instrucción para contrastar una oferta con IA.

La hoja de costos separa el cálculo de los empaques del plan general de inventario. Comprobé 9,000 combinaciones de cantidad, tamaño y mínimo contra una búsqueda de paquetes enteros. En la sexta tarjeta calculé los 5,001 importes de envío desde cero hasta $50 MXN, de centavo en centavo. El punto de empate es $13 MXN.

## Tres minutos en el mostrador

1. Abre **A001**. Quedan 8 tarjetas disponibles y se requieren 13. S cubre las cinco faltantes con $55 MXN. N necesita $96 y deja siete tarjetas adicionales. El costo por pieza cuenta una historia distinta del desembolso.
2. Cambia el presupuesto de `18000` a `55000` pesos y pulsa **Recalcular**. A001 pasa de pospuesta a propuesta. Hay otras líneas más urgentes que compiten por el mismo dinero.
3. Abre **A004**. La mercancía entrante cubriría el total del periodo, pero llega tarde. Antes de comprar más, pregunta si se puede adelantar el arribo.
4. En **[Ofertas con IA](https://erickhdez616.github.io/anaquel-claro/#lab)**, selecciona Q03. Faltan los gastos de envío. Compara la cita fuera de contexto de Q01 y explica qué respalda realmente.

## Resultados medidos en la muestra

Generé 1,248 claves y 2,496 ofertas con corte al 1 de diciembre de 2026. El horizonte inicial es de 13 días y el presupuesto es de $18,000 MXN.

| Resultado | Cantidad |
| --- | ---: |
| Propuestas dentro del límite | 88 |
| Pospuestas por presupuesto | 419 |
| Requieren aclaración o revisión | 125 |
| Cubiertas durante el periodo | 616 |
| Importe propuesto | $17,997.80 MXN |
| Presupuesto restante | $2.20 MXN |

En las 507 líneas factibles, antes de limitar el gasto, comparar desembolsos cambia 225 elecciones de proveedor. La referencia de menor precio unitario suma $94,346.81 y la de menor desembolso $67,600.58. Las cantidades de inventario resultantes pueden variar. La diferencia de $26,746.23 corresponde a estas dos reglas de compra, antes de aplicar el límite de gasto.

Verifiqué el cálculo con un segundo programa que revisa existencias día por día y enumera presentaciones para la muestra. Ejecuté **11,232 comprobaciones** de artículo y escenario, con nueve combinaciones de presupuesto y frecuencia. Las repeticiones evalúan las mismas 1,248 claves.

## Lectura de cotizaciones

Preparé [18 notas](lab/notes.json) en español e inglés con distintas monedas, impuestos pendientes, un mínimo expresado en piezas y una instrucción engañosa. Un segundo asistente recibió solo las notas y [las instrucciones](lab/prompt.txt). Guardé [su primera respuesta](lab/assistant.json) y la contrasté con una [clave separada](lab/expected.json).

- 83 valores coincidieron y tenían una cita presente en el texto. Hubo 25 abstenciones correctas.
- Solo **6 de 18** notas tenían los seis datos. Aun en ellas faltaría verificar otros términos comerciales.
- Inyecté un valor erróneo por vez en cada uno de los 108 campos. La clave detectó los 108 cambios. Una revisión adicional muestra que una cita literal irrelevante puede pasar el cotejo cuando el valor es correcto.

[Ver la metodología y los límites](METHOD.md). La respuesta de IA está guardada. Puedes repetir la evaluación sin instalar un modelo ni pagar llamadas externas.

## Cálculo y validación

Para trabajar sin conexión abre `docs/index.html` localmente con sus archivos adjuntos. Para la versión de terminal usé Node.js 22.14. No hay dependencias externas.

```sh
node cli.js
node --test
node lab/grade.js
node lab/freeze.js --check
node cli.js --stock samples/stock.csv --offers samples/offers.csv --cut 2026-12-01 --budget 12500 --out csv
```

El control pequeño tiene ocho claves. Con **12,500 centavos** debe proponer dos líneas por 12,100 centavos y dejar 400. La interfaz usa pesos y la terminal recibe centavos. Usa `--out sample-stock` o `--out sample-offers` para exportar el catálogo reproducible completo. `--out json` incluye las alternativas y sus motivos de exclusión.

## Comparar dos revisiones

Pulsa **Exportar revisión** antes y después de recalcular al subir el límite a $55,000. En A001, `line_cents` sigue en 5500. Al cambiar `budget_cents` de 1800000 a 5500000, `proposed_cents` pasa de 0 a 5500. Cada fila lleva el corte, el intervalo de revisión, el horizonte y el presupuesto de todo el plan. El filtro de pantalla solo cambia lo que ves.

En la terminal, `--out csv` escribe en la salida estándar. Puedes elegir tus propios nombres al redirigirla. Estos comandos usan el catálogo completo.

```sh
node cli.js --budget 1800000 --review 7 --out csv > "revision-18mil.csv"
node cli.js --budget 5500000 --review 7 --out csv > "revision-55mil.csv"
```

## Quick check in English

Open A001, check the two line totals and raise the spending cap to MXN 55,000. Inspect A004 for a mid-period shortage even though closing stock looks adequate. The [hands-on guide](WORKSHOP.md#english) includes an owner-led handoff, a paper fallback and criteria for deciding whether the worksheet is worth adopting.

Select **Export review** before and after recomputing. Each download covers all items. A001 costs 5500 cents in both files. Raising the cap changes its status from `defer` to `propose`. The [CSV guide](METHOD.md#review-csv) explains the units, filenames and how to rerun the same scenario. The CLI writes CSV to standard output, so you can redirect it to a path of your choice.

Use generated or approved, de-identified data. The worksheet reads local files in memory, makes no model calls, has no analytics and never contacts suppliers. Downloaded files remain on your own device. Before trying this on a real catalog, review delivery conventions, tax treatment and supplier-level freight.
