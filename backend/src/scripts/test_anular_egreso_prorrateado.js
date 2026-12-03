import dotenv from "dotenv";
dotenv.config();
import { giama_renting, pa7_giama_renting } from "../../helpers/connection.js";
import { QueryTypes } from "sequelize";
import { anularEgresoProrrateado, getDetalleAnulacionEgreso } from "../controllers/costosController.js";
import { getNumeroAsiento, getNumeroAsientoSecundario } from "../../helpers/getNumeroAsiento.js";
import { getTodayDate } from "../../helpers/getTodayDate.js";

const createMockRes = () => {
  const res = {};
  res.send = (data) => {
    res.data = data;
    return res;
  };
  return res;
};

async function runTests() {
  console.log("==================================================");
  console.log("INICIANDO INTEGRATION TESTING: ANULAR EGRESO PRORRATEADO");
  console.log(`Base de datos GR: ${process.env.DB_NAME} | PA7: ${process.env.DB_PA7_NAME}`);
  console.log("==================================================\n");

  let paso = 1;

  try {
    // ----------------------------------------------------
    // TEST 1: Validación de parámetros obligatorios
    // ----------------------------------------------------
    console.log(`[TEST ${paso++}] Validando rechazo por falta de ID...`);
    const reqSinId = { body: { motivo: "Sin ID" }, user: { id: 1, user: "test@giama.com" } };
    const resSinId = createMockRes();
    await anularEgresoProrrateado(reqSinId, resSinId);
    if (resSinId.data?.status !== false || !resSinId.data?.message?.includes("ID")) {
      throw new Error(`Debió fallar por ID faltante. Respuesta: ${JSON.stringify(resSinId.data)}`);
    }
    console.log("✓ Rechazado correctamente al omitir ID.\n");

    console.log(`[TEST ${paso++}] Validando rechazo por falta de motivo...`);
    const reqSinMotivo = { body: { id_costo_ingreso: 999999, motivo: "" }, user: { id: 1, user: "test@giama.com" } };
    const resSinMotivo = createMockRes();
    await anularEgresoProrrateado(reqSinMotivo, resSinMotivo);
    if (resSinMotivo.data?.status !== false || !resSinMotivo.data?.message?.includes("motivo")) {
      throw new Error(`Debió fallar por motivo faltante. Respuesta: ${JSON.stringify(resSinMotivo.data)}`);
    }
    console.log("✓ Rechazado correctamente al omitir motivo.\n");

    // ----------------------------------------------------
    // TEST 2: Creación de datos de prueba (Prorrateo en 2 vehículos)
    // ----------------------------------------------------
    console.log(`[TEST ${paso++}] Creando egreso prorrateado de prueba en 2 vehículos...`);
    const vehiculos = await giama_renting.query("SELECT id FROM vehiculos LIMIT 2", { type: QueryTypes.SELECT });
    if (vehiculos.length < 2) {
      throw new Error("Se necesitan al menos 2 vehículos en la base de prueba.");
    }
    const idVehiculo1 = vehiculos[0].id;
    const idVehiculo2 = vehiculos[1].id;

    const maxAsientoRes = await pa7_giama_renting.query("SELECT MAX(NroAsiento1) AS maxA FROM c_movprovrelaasiento", { type: QueryTypes.SELECT });
    const maxAsientoMovs = await pa7_giama_renting.query("SELECT MAX(NroAsiento) AS maxA FROM c_movimientos", { type: QueryTypes.SELECT });
    const nroAsientoTest = Math.max(maxAsientoRes[0].maxA || 0, maxAsientoMovs[0].maxA || 0) + 100;
    const nroAsientoSecTest = nroAsientoTest + 1;
    const fechaTest = getTodayDate();
    const comprobanteTest = "FA-99999-99999999";

    // Insertar en c_movimientos (PA7)
    await pa7_giama_renting.query(
      `INSERT INTO c_movimientos (Fecha, NroAsiento, Cuenta, DH, Importe, Concepto, TipoComprobante, NroComprobante, AsientoSecundario)
       VALUES 
       (?, ?, '210101', 'H', 24200.00, 'TEST PRORRATEO PROVEEDOR', 'FA', '9999999999999', ?),
       (?, ?, '110202', 'D', 4200.00, 'TEST PRORRATEO IVA', 'FA', '9999999999999', ?),
       (?, ?, '510201', 'D', 10000.00, 'TEST PRORRATEO VEH 1', 'FA', '9999999999999', ?),
       (?, ?, '510201', 'D', 10000.00, 'TEST PRORRATEO VEH 2', 'FA', '9999999999999', ?)`,
      {
        replacements: [
          fechaTest, nroAsientoTest, nroAsientoSecTest,
          fechaTest, nroAsientoTest, nroAsientoSecTest,
          fechaTest, nroAsientoTest, nroAsientoSecTest,
          fechaTest, nroAsientoTest, nroAsientoSecTest
        ]
      }
    );

    // Insertar en c2_movimientos (PA7)
    await pa7_giama_renting.query(
      `INSERT INTO c2_movimientos (Fecha, NroAsiento, Cuenta, DH, Importe, Concepto, TipoComprobante, NroComprobante)
       VALUES 
       (?, ?, '210101', 'H', 24200.00, 'TEST PRORRATEO PROVEEDOR SEC', 'FA', '9999999999999'),
       (?, ?, '110202', 'D', 4200.00, 'TEST PRORRATEO IVA SEC', 'FA', '9999999999999'),
       (?, ?, '510201', 'D', 10000.00, 'TEST PRORRATEO VEH 1 SEC', 'FA', '9999999999999'),
       (?, ?, '510201', 'D', 10000.00, 'TEST PRORRATEO VEH 2 SEC', 'FA', '9999999999999')`,
      {
        replacements: [
          fechaTest, nroAsientoSecTest,
          fechaTest, nroAsientoSecTest,
          fechaTest, nroAsientoSecTest,
          fechaTest, nroAsientoSecTest
        ]
      }
    );

    // Buscar proveedor existente en c_proveedores
    const proveedores = await pa7_giama_renting.query("SELECT Codigo FROM c_proveedores LIMIT 1", { type: QueryTypes.SELECT });
    if (!proveedores.length) {
      throw new Error("No hay proveedores en c_proveedores.");
    }
    const codProveedorTest = proveedores[0].Codigo;

    // Insertar en c_movprov (PA7)
    const [resMovProv] = await pa7_giama_renting.query(
      `INSERT INTO c_movprov (Fecha, Proveedor, TipoComprobante, NroComprobante, Vencimiento, NetoGravado1, Iva1, Total)
       VALUES (?, ?, 'FA', '9999999999999', ?, 20000.00, 4200.00, 24200.00)`,
      { replacements: [fechaTest, codProveedorTest, fechaTest] }
    );
    const idMovProvTest = resMovProv;

    // Insertar en c_movprovrelaasiento
    await pa7_giama_renting.query(
      `INSERT INTO c_movprovrelaasiento (IdMovProveedor, NroAsiento1, NroAsiento2) VALUES (?, ?, ?)`,
      { replacements: [idMovProvTest, nroAsientoTest, nroAsientoSecTest] }
    );

    // Insertar en c_movprovdetalles
    await pa7_giama_renting.query(
      `INSERT INTO c_movprovdetalles (IdMovProveedor, IdTipoImporteComprobante, CtaContable, Importe)
       VALUES (?, 3, '510201', 20000.00)`,
      { replacements: [idMovProvTest] }
    );

    // Insertar en c_movprovctacte
    await pa7_giama_renting.query(
      `INSERT INTO c_movprovctacte (IdProveedor, ConceptoComprobante, DenomComprobante, NroComprobante, Fecha, TipoComprobante, IdComprobante, TipoAplicacion, IdAplicacion, Importe, NroAsiento, ConceptoAplicacion, DenomAplicacion, NroAplicacion, ImporteTotalComprobante, ImporteTotalAplicacion, FechaAltaRegistro, UsuarioAltaRegistro)
       VALUES (?, 'Factura "A" Test', 'FPA', '9999999999999', ?, 1, ?, 1, ?, 24200.00, ?, 'Factura "A" Test', 'FPA', '9999999999999', 24200.00, 24200.00, NOW(), 'tester')`,
      { replacements: [codProveedorTest, fechaTest, idMovProvTest, idMovProvTest, nroAsientoTest] }
    );

    // Concepto de costo para egresos
    const conceptos = await giama_renting.query("SELECT id FROM conceptos_costos WHERE ingreso_egreso = 'E' LIMIT 1", { type: QueryTypes.SELECT });
    const idConceptoTest = conceptos.length ? conceptos[0].id : 1;

    // Insertar 2 filas en costos_ingresos (Giama Renting)
    const [resCost1] = await giama_renting.query(
      `INSERT INTO costos_ingresos (id_vehiculo, fecha, id_concepto, comprobante, importe_neto, importe_iva, importe_otros_impuestos, importe_total, observacion, nro_asiento, anulado)
       VALUES (?, ?, ?, ?, -10000.00, -2100.00, 0, -12100.00, 'TEST PRORRATEO AUTO 1', ?, 0)`,
      { replacements: [idVehiculo1, fechaTest, idConceptoTest, comprobanteTest, nroAsientoTest] }
    );
    const idCostoTest1 = resCost1;

    const [resCost2] = await giama_renting.query(
      `INSERT INTO costos_ingresos (id_vehiculo, fecha, id_concepto, comprobante, importe_neto, importe_iva, importe_otros_impuestos, importe_total, observacion, nro_asiento, anulado)
       VALUES (?, ?, ?, ?, -10000.00, -2100.00, 0, -12100.00, 'TEST PRORRATEO AUTO 2', ?, 0)`,
      { replacements: [idVehiculo2, fechaTest, idConceptoTest, comprobanteTest, nroAsientoTest] }
    );
    const idCostoTest2 = resCost2;

    console.log(`✓ Egresos creados con éxito: ID1=${idCostoTest1}, ID2=${idCostoTest2}, Asiento=${nroAsientoTest}, IdMovProv=${idMovProvTest}\n`);

    // ----------------------------------------------------
    // TEST 3: Consulta de detalle de anulación (getDetalleAnulacionEgreso)
    // ----------------------------------------------------
    console.log(`[TEST ${paso++}] Consultando getDetalleAnulacionEgreso para ID=${idCostoTest1}...`);
    const reqDetalle = { params: { id: idCostoTest1 } };
    const resDetalle = createMockRes();
    await getDetalleAnulacionEgreso(reqDetalle, resDetalle);

    if (!resDetalle.data?.status || !resDetalle.data?.es_prorrateado || resDetalle.data?.cantidad_vehiculos !== 2) {
      throw new Error(`Detalle incorrecto. Respuesta: ${JSON.stringify(resDetalle.data)}`);
    }
    console.log(`✓ getDetalleAnulacionEgreso detectó correctamente que es prorrateado con ${resDetalle.data.cantidad_vehiculos} vehículos.\n`);

    // ----------------------------------------------------
    // TEST 4: Ejecución de Anulación de Egreso Prorrateado
    // ----------------------------------------------------
    console.log(`[TEST ${paso++}] Ejecutando anularEgresoProrrateado para ID=${idCostoTest1}...`);
    const reqAnular = {
      body: {
        id_costo_ingreso: idCostoTest1,
        motivo: "Prueba unitaria automatizada ODD"
      },
      user: { id: 1, user: "tester@giama.com" }
    };
    const resAnular = createMockRes();
    await anularEgresoProrrateado(reqAnular, resAnular);

    if (!resAnular.data?.status) {
      throw new Error(`La anulación falló: ${resAnular.data?.message}`);
    }
    console.log(`✓ Anulación ejecutada con éxito: ${resAnular.data.message}`);
    console.log(`  Vehículos afectados reportados: ${resAnular.data.cantidad_afectados}`);
    console.log(`  Contra-asiento generado: ${resAnular.data.nro_asiento_anulacion}\n`);

    // ----------------------------------------------------
    // TEST 5: Verificaciones de persistencia y consistencia
    // ----------------------------------------------------
    console.log(`[TEST ${paso++}] Verificando actualización en costos_ingresos...`);
    const costosPost = await giama_renting.query(
      `SELECT id, anulado, fecha_anulacion FROM costos_ingresos WHERE id IN (?, ?)`,
      { replacements: [idCostoTest1, idCostoTest2], type: QueryTypes.SELECT }
    );
    for (const c of costosPost) {
      if (c.anulado !== 1 || !c.fecha_anulacion) {
        throw new Error(`El registro ${c.id} no quedó marcado como anulado=1.`);
      }
    }
    console.log("✓ Ambos registros en costos_ingresos quedaron anulados=1 con fecha_anulacion.\n");

    console.log(`[TEST ${paso++}] Verificando contra-asiento ASD en c_movimientos...`);
    const contraAsientos = await pa7_giama_renting.query(
      `SELECT * FROM c_movimientos WHERE NroAsiento = ? AND TipoComprobante = 'ASD'`,
      { replacements: [resAnular.data.nro_asiento_anulacion], type: QueryTypes.SELECT }
    );
    if (!contraAsientos.length) {
      throw new Error("No se encontraron registros del contra-asiento ASD en c_movimientos.");
    }
    console.log(`✓ Contra-asiento generado con ${contraAsientos.length} líneas en c_movimientos.`);
    for (const ca of contraAsientos) {
      if (ca.TipoComprobante !== 'ASD') {
        throw new Error(`El tipo de comprobante debió ser ASD y fue: ${ca.TipoComprobante}`);
      }
    }
    console.log("✓ Todas las líneas del contra-asiento son tipo 'ASD'.\n");

    console.log(`[TEST ${paso++}] Verificando eliminación de movimientos de proveedor en PA7...`);
    const checkCtacte = await pa7_giama_renting.query("SELECT * FROM c_movprovctacte WHERE IdComprobante = ?", { replacements: [idMovProvTest], type: QueryTypes.SELECT });
    const checkMovProv = await pa7_giama_renting.query("SELECT * FROM c_movprov WHERE IdMovProv = ?", { replacements: [idMovProvTest], type: QueryTypes.SELECT });
    const checkRela = await pa7_giama_renting.query("SELECT * FROM c_movprovrelaasiento WHERE IdMovProveedor = ?", { replacements: [idMovProvTest], type: QueryTypes.SELECT });

    if (checkCtacte.length > 0 || checkMovProv.length > 0 || checkRela.length > 0) {
      throw new Error("Los registros del proveedor no fueron removidos en PA7.");
    }
    console.log("✓ Movimientos de proveedor removidos correctamente en c_movprov, c_movprovctacte y rela.\n");

    console.log(`[TEST ${paso++}] Verificando historial_anulaciones...`);
    const hist = await giama_renting.query(
      `SELECT * FROM historial_anulaciones WHERE id_registro = ? AND tipo = 'costo_egreso'`,
      { replacements: [idCostoTest1], type: QueryTypes.SELECT }
    );
    if (!hist.length) {
      throw new Error("No se registró la auditoría en historial_anulaciones.");
    }
    console.log(`✓ Auditoría registrada en historial_anulaciones: ID=${hist[0].id}, motivo="${hist[0].motivo}".\n`);

    // ----------------------------------------------------
    // TEST 6: Prueba negativa de re-anulación
    // ----------------------------------------------------
    console.log(`[TEST ${paso++}] (NEGATIVO) Probando intento de re-anular un egreso ya anulado...`);
    const resReAnular = createMockRes();
    await anularEgresoProrrateado(reqAnular, resReAnular);
    if (resReAnular.data?.status !== false || !resReAnular.data?.message?.includes("ya se encuentra anulado")) {
      throw new Error(`El sistema debió rechazar la re-anulación. Respuesta: ${JSON.stringify(resReAnular.data)}`);
    }
    console.log("✓ Rechazado correctamente intento de re-anulación.\n");

    console.log("==================================================");
    console.log("¡TODAS LAS PRUEBAS DE INTEGRACIÓN PASARON EXITOSAMENTE!");
    console.log("==================================================");

  } catch (error) {
    console.error("\n❌ ERROR EN INTEGRATION TEST:", error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

runTests();
