# Feature: Anular Egreso Prorrateado
Ruta: frontend/src/components/Costos/Egresos.jsx | backend/src/controllers/costosController.js
Objetivo: Anulación transaccional de egresos prorrateados revirtiendo PA6 (contabilidad y proveedores) y Giama Renting.

## Specs
S1: "cuando nosotros entramos a costos egreso seleccionamos un vehiculo nos muestra los egresos prorrateados, esto es ahi donde deberiamos tener un boton que diga anular"
S2: "es decir no pueden anular uno solamente": al anular un egreso prorrateado, la operación debe anular en bloque todos los registros de costos vinculados al mismo prorrateo (`nro_asiento` / `comprobante`), advirtiendo la cantidad de vehículos involucrados.
S3: "genere los movimientos necesarios en el pa6": anular la afectación del comprobante de proveedor en PA6 (`c_movprov`, `c_movprovctacte`, `c_movprovdetalles`, `c_movprovrelaasiento`) y generar el contra-asiento contable `ASD` en `c_movimientos` y `c2_movimientos` invirtiendo débitos y créditos.
S4: En `costos_ingresos` de Giama Renting, actualizar `anulado = 1` y `fecha_anulacion = NOW()` para todos los registros del prorrateo y registrar la auditoría en `historial_anulaciones` con motivo obligatorio y datos del usuario.
S5: En la grilla de egresos del vehículo en el frontend, incluir botón "Anular" con modal de confirmación que informe los vehículos afectados, capture el motivo de anulación y refresque los datos tras la confirmación exitosa.

## Tasks
- [x] T1 (S2, S3, S4) - Implementar endpoint POST `/costos/anularEgresoProrrateado` en `backend/src/controllers/costosController.js` y `costosRoutes.js` con reversión contable `ASD` y de proveedores en PA6, update de `costos_ingresos` y auditoría en `historial_anulaciones`. [route: direct inline] [commit: 7d5f7fa]
- [x] T2 (S2, S3, S4) - Crear script/test de verificación backend para validar la anulación completa de un egreso prorrateado, contra-asientos y persistencia. [route: direct inline] [commit: 7d5f7fa]
- [x] T3 (S1, S5) - Implementar en frontend (`costosSlice.js`, `costosService.js`, `Egresos.jsx`, `AnularEgresoModal.jsx`) la acción de anular con modal de confirmación, motivo y refresco de grilla. [route: direct inline] [commit: pendiente de commit por el usuario]
- [x] T4 (S2, S3) - Refinamiento de borrados en PA6 (filtrado de c_movprovctacte por comprobante/proveedor, borrado seguro en c2_movprov por Proveedor+Tipo+NroComprobante y conteo distintivo de vehículos). [route: direct inline] [commit: pendiente de commit por el usuario]

## Log
L1: "hola quiero trabajar con odd, tengo que realizar la siguiente tarea anular un egreso prorrateado, cuando nosotros entramos a costos egreso seleccionamos un vehiculo nos muestra los egresos prorrateados, esto es ahi donde deberiamos tener un boton que diga anular y genere los movimientos necesarios en el pa6, para eso tevoy a pedir que investigues que hacen porque ellos hoy en dia hacen todo desde el pa6 y yo no tengo como saber que tipo de movimiento genera, hace una factura? y luego la anulan? o como seria?"
L2: "es decir no pueden anular uno solamente"
L3: "pero no entiendo porque genera una deuda en el proveedor? si esto es un egreso que se le carga al vehiculo y no a un cliente"
L4: "es decir no es que nosotros emitimos una factura, sino que aca cargamos una factura que nos mandan"
L5: "perfecto entonce avancemos con el plan utilicemos odd"
L6: "BIEN, PERFECTO ENTONCES COMO CONTINUAMOS? QUE DEBERIAMOS HACER?"
