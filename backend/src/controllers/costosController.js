import { QueryTypes } from "sequelize";
import { giama_renting, pa7_giama_renting } from "../../helpers/connection.js";
import { asientoContable } from "../../helpers/asientoContable.js";
import { getParametro } from "../../helpers/getParametro.js";
import {
  getNumeroAsiento,
  getNumeroAsientoSecundario,
  getNumeroAsientoTransaccion,
  getNumeroAsientoSecundarioTransaccion,
} from "../../helpers/getNumeroAsiento.js";
import { handleError, acciones } from "../../helpers/handleError.js";
import { insertRecibo } from "../../helpers/insertRecibo.js";
import { getTodayDate } from "../../helpers/getTodayDate.js";
import { insertFactura } from "../../helpers/insertFactura.js";
import { mapCuentaPorEmpresaYConcepto } from "../../helpers/mapCuentaPorEmpresaYConcepto.js";
import { padWithZeros } from "../../helpers/padWithZeros.js";
import {
  movimientosProveedores,
  movimientosProveedoresEgresos,
} from "../../helpers/movimientosProveedores.js";
import { toNumber } from "../../helpers/toNumber.js";
import { insertPago } from "../../helpers/insertPago.js";
import { registrarAnulacion } from "../../helpers/registrarAnulacion.js";

export const getCuentasContables = async (req, res) => {
  try {
    const resultado = await pa7_giama_renting.query(
      "SELECT Codigo, Nombre, CuentaSecundaria FROM c_plancuentas",
      {
        type: QueryTypes.SELECT,
      },
    );
    return res.send(resultado);
  } catch (error) {
    const { body } = handleError(error, "cuentas contables", acciones.get);
    return res.send(body);
  }
};

//CONCEPTOS
export const postConceptoCostos = async (req, res) => {
  const {
    nombre,
    cuenta_contable,
    cuenta_secundaria,
    ingreso_egreso,
    genera_recibo,
    genera_factura,
    activable,
  } = req.body;
  if (!nombre || !cuenta_contable || !ingreso_egreso) {
    return res.send({ status: false, message: "Faltan datos" });
  }
  if (ingreso_egreso == "I" && activable == 1) {
    return res.send({
      status: false,
      message: "Un ingreso no puede ser un gasto activable",
    });
  }
  if (
    (ingreso_egreso == "E" && genera_recibo == 1) ||
    (ingreso_egreso == "E" && genera_factura == 1)
  ) {
    return res.send({
      status: false,
      message: "Un egreso no puede generar recibo o factura",
    });
  }
  try {
    await giama_renting.query(
      `INSERT INTO conceptos_costos (nombre, cuenta_contable, cuenta_secundaria, 
      ingreso_egreso, activable, genera_recibo, genera_factura) VALUES (?,?,?,?,?,?,?)`,
      {
        type: QueryTypes.INSERT,
        replacements: [
          nombre,
          cuenta_contable,
          cuenta_secundaria,
          ingreso_egreso,
          activable,
          genera_recibo,
          genera_factura,
        ],
      },
    );
    return res.send({ status: true, message: "Concepto ingresado con éxito" });
  } catch (error) {
    console.log(error);
    const { body } = handleError(error, "Concepto de costo", acciones.post);
    return res.send(body);
  }
};

export const getConceptosCostos = async (req, res) => {
  try {
    const resultado = await giama_renting.query(
      "SELECT * FROM conceptos_costos",
      {
        type: QueryTypes.SELECT,
      },
    );
    return res.send(resultado);
  } catch (error) {
    const { body } = handleError(error, "Conceptos de costos", acciones.get);
    return res.send(body);
  }
};

export const getConceptosCostosById = async (req, res) => {
  const { id } = req.body;
  try {
    const resultado = await giama_renting.query(
      "SELECT * FROM conceptos_costos WHERE id = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id],
      },
    );
    return res.send(resultado);
  } catch (error) {
    const { body } = handleError(error, "Conceptos de costos", acciones.get);
    return res.send(body);
  }
};

export const deleteConceptosCostos = async (req, res) => {
  const { id } = req.body;
  try {
    await giama_renting.query("DELETE FROM conceptos_costos WHERE id = ?", {
      type: QueryTypes.DELETE,
      replacements: [id],
    });
    return res.send({
      status: true,
      message: "Concepto eliminado correctamente",
    });
  } catch (error) {
    return res.send({ status: false, message: JSON.stringify(error) });
  }
};

export const updateConceptoCostos = async (req, res) => {
  const {
    id,
    nombre,
    cuenta_contable,
    cuenta_secundaria,
    activable,
    genera_factura,
    genera_recibo,
  } = req.body;
  if (!nombre || !cuenta_contable) {
    return res.send({ status: false, message: "Faltan datos" });
  }
  try {
    await giama_renting.query(
      `UPDATE conceptos_costos SET nombre = ?, cuenta_contable = ?, 
      cuenta_secundaria = ?, activable = ?, genera_factura = ?, genera_recibo = ? WHERE id = ?`,
      {
        type: QueryTypes.INSERT,
        replacements: [
          nombre,
          cuenta_contable,
          cuenta_secundaria,
          activable,
          genera_factura,
          genera_recibo,
          id,
        ],
      },
    );
    return res.send({
      status: true,
      message: "Concepto actualizado con éxito",
    });
  } catch (error) {
    console.log(error);
    const { body } = handleError(error, "Conceptos de costos", acciones.update);
    return res.send(body);
  }
};
//CONCEPTOS

export const getCostosIngresosByIdVehiculo = async (req, res) => {
  const { id } = req.body;
  try {
    const resultado = await giama_renting.query(
      `SELECT ci.*, cc.ingreso_egreso,
              (SELECT COUNT(*) FROM costos_ingresos ci2 WHERE ci2.nro_asiento = ci.nro_asiento AND ci2.anulado = 0) AS cantidad_vehiculos_asiento
        FROM costos_ingresos ci
        JOIN conceptos_costos cc 
        ON ci.id_concepto = cc.id
        WHERE ci.id_vehiculo = ?
        AND ci.anulado = 0`,
      {
        type: QueryTypes.SELECT,
        replacements: [id],
      },
    );
    return res.send(resultado);
  } catch (error) {
    const { body } = handleError(error, "costo/ingreso", acciones.get);
    return res.send(body);
  }
};
//FUNCION AUXILIAR
const asientos_costos_ingresos = async (
  //FUNCION AUXILIAR
  Fecha,
  cuenta_concepto,
  cuenta_secundaria_concepto,
  cuenta_forma_cobro,
  cuenta_secundaria_forma_cobro,
  importe_neto_total_1,
  importe_neto_total_2,
  importe_neto_total_3,
  importe_iva_total_1,
  importe_iva_total_2,
  importe_iva_total_3,
  importe_tasa_IIBB_CABA,
  importe_tasa_IIBB,
  importe_tasa_IVA,
  cuenta_concepto_2,
  cuenta_secundaria_concepto_2,
  cuenta_concepto_3,
  cuenta_secundaria_concepto_3,
  cuenta_percepcion_IIBB,
  cuenta_secundaria_percepcion_IIBB,
  cuenta_percepcion_IIBB_CABA,
  cuenta_secundaria_percepcion_IIBB_CABA,
  cuenta_percepcion_IVA,
  cuenta_secundaria_percepcion_IVA,
  observacion,
  comprobante,
  ingreso_egreso,
  transaction,
  NroAsiento,
  NroAsientoSecundario,
  TipoComprobante,
) => {
  let cuentaIVA;
  let cuentaSecundariaIVA;
  let importe_total_asientos =
    importe_neto_total_1 +
    importe_neto_total_2 +
    importe_neto_total_3 +
    importe_iva_total_1 +
    importe_iva_total_2 +
    importe_iva_total_3 +
    importe_tasa_IIBB +
    importe_tasa_IIBB_CABA +
    importe_tasa_IVA;

  if (!ingreso_egreso)
    throw new Error("Error al decodificar si es ingreso o egreso");
  let is_nc =
    (comprobante && (comprobante.startsWith("NCA") || comprobante.startsWith("NCC"))) ||
    (TipoComprobante && ["NCA", "NCC", "CA", "CC", "CPA", "CPC"].includes(TipoComprobante));
  let dhNetoEIva = ingreso_egreso === "I" ? "H" : "D";
  let dhTotal = ingreso_egreso === "I" ? "D" : "H";

  if (is_nc) {
    dhNetoEIva = dhNetoEIva === "D" ? "H" : "D";
    dhTotal = dhTotal === "D" ? "H" : "D";
  }
  try {
    if (ingreso_egreso === "E") cuentaIVA = await getParametro("IC21");
    if (ingreso_egreso === "I") cuentaIVA = await getParametro("IV21");
    if (cuenta_secundaria_concepto) {
      if (ingreso_egreso === "E")
        cuentaSecundariaIVA = await getParametro("IC22");
      if (ingreso_egreso === "I")
        cuentaSecundariaIVA = await getParametro("IV22");
    }
  } catch (error) {
    throw error;
  }

  if (
    (importe_neto_total_1 && !cuenta_concepto) ||
    (!importe_neto_total_1 && cuenta_concepto) ||
    (importe_neto_total_2 && !cuenta_concepto_2) ||
    (!importe_neto_total_2 && cuenta_concepto_2) ||
    (importe_neto_total_3 && !cuenta_concepto_3) ||
    (!importe_neto_total_3 && cuenta_concepto_3)
  ) {
    throw new Error(
      "No puede asignar un importe sin un concepto ni un concepto sin un importe",
    );
  }

  try {
    /**EGRESOS: IMPORTES NETO DEBE */
    await asientoContable(
      "c_movimientos",
      NroAsiento,
      cuenta_concepto,
      dhNetoEIva,
      importe_neto_total_1,
      observacion,
      transaction,
      comprobante,
      Fecha,
      NroAsientoSecundario,
      TipoComprobante,
    );
    if (importe_neto_total_2) {
      await asientoContable(
        "c_movimientos",
        NroAsiento,
        cuenta_concepto_2,
        dhNetoEIva,
        importe_neto_total_2,
        observacion,
        transaction,
        comprobante,
        Fecha,
        NroAsientoSecundario,
        TipoComprobante,
      );
    }
    if (importe_neto_total_3) {
      await asientoContable(
        "c_movimientos",
        NroAsiento,
        cuenta_concepto_3,
        dhNetoEIva,
        importe_neto_total_3,
        observacion,
        transaction,
        comprobante,
        Fecha,
        NroAsientoSecundario,
        TipoComprobante,
      );
    }
    if (importe_iva_total_1 > 0) {
      await asientoContable(
        "c_movimientos",
        NroAsiento,
        cuentaIVA,
        dhNetoEIva,
        importe_iva_total_1,
        observacion,
        transaction,
        comprobante,
        Fecha,
        NroAsientoSecundario,
        TipoComprobante,
      );
    }
    if (importe_iva_total_2 > 0) {
      await asientoContable(
        "c_movimientos",
        NroAsiento,
        cuentaIVA,
        dhNetoEIva,
        importe_iva_total_2,
        observacion,
        transaction,
        comprobante,
        Fecha,
        NroAsientoSecundario,
        TipoComprobante,
      );
    }
    if (importe_iva_total_3 > 0) {
      await asientoContable(
        "c_movimientos",
        NroAsiento,
        cuentaIVA,
        dhNetoEIva,
        importe_iva_total_3,
        observacion,
        transaction,
        comprobante,
        Fecha,
        NroAsientoSecundario,
        TipoComprobante,
      );
    }
    /**asientos de percepcion*/
    if (ingreso_egreso === "E") {
      if (importe_tasa_IIBB) {
        await asientoContable(
          "c_movimientos",
          NroAsiento,
          cuenta_percepcion_IIBB,
          dhNetoEIva,
          importe_tasa_IIBB,
          observacion,
          transaction,
          comprobante,
          Fecha,
          NroAsientoSecundario,
          TipoComprobante,
        );
      }
      if (importe_tasa_IIBB_CABA) {
        await asientoContable(
          "c_movimientos",
          NroAsiento,
          cuenta_percepcion_IIBB_CABA,
          dhNetoEIva,
          importe_tasa_IIBB_CABA,
          observacion,
          transaction,
          comprobante,
          Fecha,
          NroAsientoSecundario,
          TipoComprobante,
        );
      }
      if (importe_tasa_IVA) {
        await asientoContable(
          "c_movimientos",
          NroAsiento,
          cuenta_percepcion_IVA,
          dhNetoEIva,
          importe_tasa_IVA,
          observacion,
          transaction,
          comprobante,
          Fecha,
          NroAsientoSecundario,
          TipoComprobante,
        );
      }
    }
    await asientoContable(
      "c_movimientos",
      NroAsiento,
      cuenta_forma_cobro,
      dhTotal,
      importe_total_asientos,
      observacion,
      transaction,
      comprobante,
      Fecha,
      NroAsientoSecundario,
      TipoComprobante,
    );
    if (cuenta_secundaria_concepto) {
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario,
        cuenta_secundaria_concepto,
        dhNetoEIva,
        importe_neto_total_1,
        observacion,
        transaction,
        comprobante,
        Fecha,
        null,
        TipoComprobante,
      );
      if (importe_neto_total_2) {
        await asientoContable(
          "c2_movimientos",
          NroAsientoSecundario,
          cuenta_secundaria_concepto_2,
          dhNetoEIva,
          importe_neto_total_2,
          observacion,
          transaction,
          comprobante,
          Fecha,
          null,
          TipoComprobante,
        );
      }
      if (importe_neto_total_3) {
        await asientoContable(
          "c2_movimientos",
          NroAsientoSecundario,
          cuenta_secundaria_concepto_3,
          dhNetoEIva,
          importe_neto_total_3,
          observacion,
          transaction,
          comprobante,
          Fecha,
          null,
          TipoComprobante,
        );
      }
      if (importe_iva_total_1 > 0) {
        await asientoContable(
          "c2_movimientos",
          NroAsientoSecundario,
          cuentaSecundariaIVA,
          dhNetoEIva,
          importe_iva_total_1,
          observacion,
          transaction,
          comprobante,
          Fecha,
          null,
          TipoComprobante,
        );
      }
      if (importe_iva_total_2 > 0) {
        await asientoContable(
          "c2_movimientos",
          NroAsientoSecundario,
          cuentaSecundariaIVA,
          dhNetoEIva,
          importe_iva_total_2,
          observacion,
          transaction,
          comprobante,
          Fecha,
          null,
          TipoComprobante,
        );
      }
      if (importe_iva_total_3 > 0) {
        await asientoContable(
          "c2_movimientos",
          NroAsientoSecundario,
          cuentaSecundariaIVA,
          dhNetoEIva,
          importe_iva_total_3,
          observacion,
          transaction,
          comprobante,
          Fecha,
          null,
          TipoComprobante,
        );
      }
      /**asientos de percepcion*/
      if (ingreso_egreso === "E") {
        if (importe_tasa_IIBB) {
          await asientoContable(
            "c2_movimientos",
            NroAsientoSecundario,
            cuenta_secundaria_percepcion_IIBB,
            dhNetoEIva,
            importe_tasa_IIBB,
            observacion,
            transaction,
            comprobante,
            Fecha,
            null,
            TipoComprobante,
          );
        }
        if (importe_tasa_IIBB_CABA) {
          await asientoContable(
            "c2_movimientos",
            NroAsientoSecundario,
            cuenta_secundaria_percepcion_IIBB_CABA,
            dhNetoEIva,
            importe_tasa_IIBB_CABA,
            observacion,
            transaction,
            comprobante,
            Fecha,
            null,
            TipoComprobante,
          );
        }
        if (importe_tasa_IVA) {
          await asientoContable(
            "c2_movimientos",
            NroAsientoSecundario,
            cuenta_secundaria_percepcion_IVA,
            dhNetoEIva,
            importe_tasa_IVA,
            observacion,
            transaction,
            comprobante,
            Fecha,
            null,
            TipoComprobante,
          );
        }
      }
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario,
        cuenta_secundaria_forma_cobro,
        dhTotal,
        importe_total_asientos,
        observacion,
        transaction,
        comprobante,
        Fecha,
        null,
        TipoComprobante,
      );
    }
  } catch (error) {
    console.log(error);
    throw error;
  }
  return NroAsiento;
};

const asientos_ingresos = async (
  //FUNCION AUXILIAR
  debe_ingreso,
  fecha_deuda,
  fecha_pago,
  cuenta_concepto,
  cuenta_secundaria_concepto,
  cuenta_forma_cobro_1,
  cuenta_secundaria_forma_cobro_1,
  cuenta_forma_cobro_2,
  cuenta_secundaria_forma_cobro_2,
  cuenta_forma_cobro_3,
  cuenta_secundaria_forma_cobro_3,
  total_cobro_1,
  total_cobro_2,
  total_cobro_3,
  importe_neto_total_1,
  importe_neto_total_2,
  importe_neto_total_3,
  iva_total_deuda,
  cuenta_concepto_2,
  cuenta_secundaria_concepto_2,
  cuenta_concepto_3,
  cuenta_secundaria_concepto_3,
  observacion_asientos_deuda,
  observacion_asientos_pago,
  comprobante /**nro recibo ??? */,
  transaction,
  NroAsiento_deuda,
  NroAsientoSecundario_deuda,
  NroAsiento_pago,
  NroAsientoSecundario_pago,
) => {
  let cuentaIVA;
  let cuentaSecundariaIVA;
  let total_cobro_1_formateado = total_cobro_1 ? parseFloat(total_cobro_1) : 0;
  let total_cobro_2_formateado = total_cobro_2 ? parseFloat(total_cobro_2) : 0;
  let total_cobro_3_formateado = total_cobro_3 ? parseFloat(total_cobro_3) : 0;

  const importe_total_cobro = (
    total_cobro_1_formateado +
    total_cobro_2_formateado +
    total_cobro_3_formateado
  ).toFixed(2);

  /*   let importe_total_asientos =
      importe_neto_total_1 +
      importe_neto_total_2 +
      importe_neto_total_3 +
      importe_iva_total_1 +
      importe_iva_total_2 +
      importe_iva_total_3;
   */
  try {
    cuentaIVA = await getParametro("IV21");
    if (cuenta_secundaria_concepto) {
      cuentaSecundariaIVA = await getParametro("IV22");
    }
  } catch (error) {
    throw error;
  }

  if (
    (importe_neto_total_1 && !cuenta_concepto) ||
    (!importe_neto_total_1 && cuenta_concepto) ||
    (importe_neto_total_2 && !cuenta_concepto_2) ||
    (!importe_neto_total_2 && cuenta_concepto_2) ||
    (importe_neto_total_3 && !cuenta_concepto_3) ||
    (!importe_neto_total_3 && cuenta_concepto_3)
  ) {
    throw new Error(
      "No puede asignar un importe sin un concepto ni un concepto sin un importe",
    );
  }

  try {
    //DEUDA
    await asientoContable(
      "c_movimientos",
      NroAsiento_deuda,
      110310, //cuenta_nueva,
      "D",
      debe_ingreso,
      observacion_asientos_deuda,
      transaction,
      comprobante,
      fecha_deuda,
      NroAsientoSecundario_deuda,
      null,
    );
    await asientoContable(
      "c_movimientos",
      NroAsiento_deuda,
      cuenta_concepto,
      "H",
      importe_neto_total_1,
      observacion_asientos_deuda,
      transaction,
      comprobante,
      fecha_deuda,
      NroAsientoSecundario_deuda,
      null,
    );
    if (cuenta_concepto_2) {
      await asientoContable(
        "c_movimientos",
        NroAsiento_deuda,
        cuenta_concepto_2,
        "H",
        importe_neto_total_2,
        observacion_asientos_deuda,
        transaction,
        comprobante,
        fecha_deuda,
        NroAsientoSecundario_deuda,
        null,
      );
    }
    if (cuenta_concepto_3) {
      await asientoContable(
        "c_movimientos",
        NroAsiento_deuda,
        cuenta_concepto_3,
        "H",
        importe_neto_total_3,
        observacion_asientos_deuda,
        transaction,
        comprobante,
        fecha_deuda,
        NroAsientoSecundario_deuda,
        null,
      );
    }
    if (iva_total_deuda > 0) {
      console.log("entro al if");
      await asientoContable(
        "c_movimientos",
        NroAsiento_deuda,
        cuentaIVA,
        "H",
        iva_total_deuda,
        observacion_asientos_deuda,
        transaction,
        comprobante,
        fecha_deuda,
        NroAsientoSecundario_deuda,
        null,
      );
    }
    //DEUDA (secundarios)
    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario_deuda,
      110310, //"cuenta_nueva_secundaria",
      "D",
      debe_ingreso,
      observacion_asientos_deuda,
      transaction,
      comprobante,
      fecha_deuda,
      null,
      null,
    );
    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario_deuda,
      cuenta_secundaria_concepto,
      "H",
      importe_neto_total_1,
      observacion_asientos_deuda,
      transaction,
      comprobante,
      fecha_deuda,
      null,
      null,
    );
    if (cuenta_concepto_2) {
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario_deuda,
        cuenta_secundaria_concepto_2,
        "H",
        importe_neto_total_2,
        observacion_asientos_deuda,
        transaction,
        comprobante,
        fecha_deuda,
        null,
        null,
      );
    }
    if (cuenta_concepto_3) {
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario_deuda,
        cuenta_secundaria_concepto_3,
        "H",
        importe_neto_total_3,
        observacion_asientos_deuda,
        transaction,
        comprobante,
        fecha_deuda,
        null,
        null,
      );
    }
    if (iva_total_deuda > 0) {
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario_deuda,
        cuentaSecundariaIVA,
        "H",
        iva_total_deuda,
        observacion_asientos_deuda,
        transaction,
        comprobante,
        fecha_deuda,
        null,
        null,
      );
    }

    //PAGO
    if (total_cobro_1 > 0 && cuenta_forma_cobro_1) {
      await asientoContable(
        "c_movimientos",
        NroAsiento_pago,
        cuenta_forma_cobro_1,
        "D",
        total_cobro_1,
        observacion_asientos_pago,
        transaction,
        comprobante,
        fecha_pago,
        NroAsientoSecundario_pago,
      );
    }
    if (total_cobro_2 > 0 && cuenta_forma_cobro_2) {
      await asientoContable(
        "c_movimientos",
        NroAsiento_pago,
        cuenta_forma_cobro_2,
        "D",
        total_cobro_2,
        observacion_asientos_pago,
        transaction,
        comprobante,
        fecha_pago,
        NroAsientoSecundario_pago,
      );
    }
    if (total_cobro_3 > 0 && cuenta_forma_cobro_3) {
      await asientoContable(
        "c_movimientos",
        NroAsiento_pago,
        cuenta_forma_cobro_3,
        "D",
        total_cobro_3,
        observacion_asientos_pago,
        transaction,
        comprobante,
        fecha_pago,
        NroAsientoSecundario_pago,
      );
    }
    if (importe_total_cobro > 0) {
      await asientoContable(
        "c_movimientos",
        NroAsiento_pago,
        110310, //"cuenta_nueva",
        "H",
        importe_total_cobro,
        observacion_asientos_pago,
        transaction,
        comprobante,
        fecha_pago,
        NroAsientoSecundario_pago,
      );
    }

    //PAGO (secundarios)
    if (total_cobro_1 > 0 && cuenta_forma_cobro_1) {
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario_pago,
        cuenta_secundaria_forma_cobro_1,
        "D",
        total_cobro_1,
        observacion_asientos_pago,
        transaction,
        comprobante,
        fecha_pago,
        null,
      );
    }
    if (total_cobro_2 > 0 && cuenta_forma_cobro_2) {
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario_pago,
        cuenta_secundaria_forma_cobro_2,
        "D",
        total_cobro_2,
        observacion_asientos_pago,
        transaction,
        comprobante,
        fecha_pago,
        null,
      );
    }
    if (total_cobro_3 > 0 && cuenta_forma_cobro_3) {
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario_pago,
        cuenta_secundaria_forma_cobro_3,
        "D",
        total_cobro_3,
        observacion_asientos_pago,
        transaction,
        comprobante,
        fecha_pago,
        null,
      );
    }
    if (importe_total_cobro > 0) {
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario_pago,
        110310, //"cuenta_nueva_secundaria",
        "H",
        importe_total_cobro,
        observacion_asientos_pago,
        transaction,
        comprobante,
        fecha_pago,
        null,
      );
    }
  } catch (error) {
    console.log(error);
    throw error;
  }
  return;
};
//FUNCION AUXILIAR
export async function registrarCostoIngresoIndividual({
  id_vehiculo,
  fecha,
  importe_total,
  observacion,
  id_forma_cobro,
  cta_cte_proveedores,
  usuario,
  id_cliente,
  cod_proveedor,
  tipo_comprobante,
  numero_comprobante_1,
  numero_comprobante_2,

  id_concepto,
  neto_no_gravado,
  neto_21,
  neto_10,
  neto_27,
  id_concepto_2,
  neto_no_gravado_2,
  neto_21_2,
  neto_10_2,
  neto_27_2,
  id_concepto_3,
  neto_no_gravado_3,
  neto_21_3,
  neto_10_3,
  neto_27_3,
  importe_iva_21,
  importe_iva_10,
  importe_iva_27,

  importe_neto_total_1,
  importe_neto_total_2,
  importe_neto_total_3,
  importe_iva_total_1,
  importe_iva_total_2,
  importe_iva_total_3,

  tasa_IIBB_CABA,
  tasa_IIBB,
  tasa_IVA,
  importe_tasa_IIBB_CABA,
  importe_tasa_IIBB,
  importe_tasa_IVA,
  transaction_costos_ingresos,
  transaction_asientos,
}) {
  let ingreso_egreso;
  let NroAsiento;
  let NroAsientoSecundario;
  let cuenta_forma_cobro;
  let cuenta_secundaria_forma_cobro;
  let cuenta_concepto;
  let cuenta_secundaria_concepto;
  let cuenta_concepto_2;
  let cuenta_secundaria_concepto_2;
  let cuenta_concepto_3;
  let cuenta_secundaria_concepto_3;

  let nro_recibo;
  let FA_FC;
  let comprobante;
  let nro_comprobante;
  let cuenta_percepcion_IIBB;
  let cuenta_secundaria_percepcion_IIBB;
  let cuenta_percepcion_IIBB_CABA;
  let cuenta_secundaria_percepcion_IIBB_CABA;
  let cuenta_percepcion_IVA;
  let cuenta_secundaria_percepcion_IVA;

  let nombre_proveedor;
  let dominio;
  let observacion_asientos;
  let total_conceptos = 0;

  if (id_concepto) total_conceptos = total_conceptos + 1;
  if (id_concepto_2) total_conceptos = total_conceptos + 1;
  if (id_concepto_3) total_conceptos = total_conceptos + 1;

  //obtengo si es ingreso o egreso
  try {
    const result = await giama_renting.query(
      `SELECT ingreso_egreso, cuenta_contable, cuenta_secundaria
      FROM conceptos_costos WHERE id = :id_concepto`,
      {
        type: QueryTypes.SELECT,
        replacements: { id_concepto },
      },
    );
    if (!result.length)
      throw new Error("No se encontró el concepto especificado");
    ingreso_egreso = result[0]["ingreso_egreso"];
    cuenta_concepto = result[0]["cuenta_contable"];
    cuenta_secundaria_concepto = result[0]["cuenta_secundaria"];
  } catch (error) {
    console.log(error);
    throw new Error(
      `Error al buscar una cuenta contable ${error.message ? `${" :"}${error.message}` : ""
      }`,
    );
  }
  //busco el dominio del vehiculo para observacion asientos
  try {
    const result = await giama_renting.query(
      "SELECT  dominio, dominio_provisorio FROM vehiculos WHERE id = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id_vehiculo],
      },
    );

    if (result[0]["dominio"]) dominio = result[0]["dominio"];
    else if (result[0]["dominio_provisorio"] && !result[0]["dominio"])
      dominio = result[0]["dominio_provisorio"];
    else dominio = "SIN DOMINIO";
  } catch (error) {
    throw new Error(
      `Error al buscar un dominio ${error.message ? `${" :"}${error.message}` : ""
      }`,
    );
  }
  //si hay proveedor, busco el nombre para la observacion asientos
  try {
    const result = await pa7_giama_renting.query(
      "SELECT RazonSocial FROM c_proveedores WHERE Codigo = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [cod_proveedor],
      },
    );

    if (result.length > 0 && result[0]["RazonSocial"])
      nombre_proveedor = result[0]["RazonSocial"];
    else nombre_proveedor = "SIN NOMBRE PROVEEDOR";
  } catch (error) {
    throw new Error(
      `Error al buscar razon social del proveedor:  ${error.message ? `${" :"}${error.message}` : ""
      }`,
    );
  }

  //obtengo cuentas_concepto 2 y 3 si hay
  if (id_concepto_2) {
    try {
      const result = await giama_renting.query(
        `SELECT cuenta_contable, cuenta_secundaria
      FROM conceptos_costos WHERE id = :id_concepto_2`,
        {
          type: QueryTypes.SELECT,
          replacements: { id_concepto_2 },
        },
      );
      if (!result.length)
        throw new Error("No se encontró el concepto especificado");
      cuenta_concepto_2 = result[0]["cuenta_contable"];
      cuenta_secundaria_concepto_2 = result[0]["cuenta_secundaria"];
    } catch (error) {
      console.log(error);
      /*       await transaction_asientos.rollback();
            await transaction_costos_ingresos.rollback(); */
      throw new Error(
        `Error al buscar una cuenta contable ${error.message ? `${" :"}${error.message}` : ""
        }`,
      );
    }
  }

  if (id_concepto_3) {
    try {
      const result = await giama_renting.query(
        `SELECT cuenta_contable, cuenta_secundaria
      FROM conceptos_costos WHERE id = :id_concepto_3`,
        {
          type: QueryTypes.SELECT,
          replacements: { id_concepto_3 },
        },
      );
      if (!result.length)
        throw new Error("No se encontró el concepto especificado");
      cuenta_concepto_3 = result[0]["cuenta_contable"];
      cuenta_secundaria_concepto_3 = result[0]["cuenta_secundaria"];
    } catch (error) {
      console.log(error);
      throw new Error(
        `Error al buscar una cuenta contable ${error.message ? `${" :"}${error.message}` : ""
        }`,
      );
    }
  }

  //obtengo cuentas percepcion IIBB, IIBB CABA e IVA si hay importe

  try {
    const result = await giama_renting.query(
      `SELECT valor_str
        FROM parametros
        WHERE codigo IN ('PIBB', 'PIB2', 'PIBC', 'PIC2', 'PIVA', 'PIV2');`,
      {
        type: QueryTypes.SELECT,
      },
    );
    if (!result.length)
      throw new Error(
        "No se encontraron los codigos de parametros de percepcion",
      );
    cuenta_percepcion_IIBB = result[0]["valor_str"];
    cuenta_secundaria_percepcion_IIBB = result[1]["valor_str"];
    cuenta_percepcion_IIBB_CABA = result[2]["valor_str"];
    cuenta_secundaria_percepcion_IIBB_CABA = result[3]["valor_str"];
    cuenta_percepcion_IVA = result[4]["valor_str"];
    cuenta_secundaria_percepcion_IVA = result[5]["valor_str"];
  } catch (error) {
    throw new Error(
      `Error al buscar parametros de percepcion ${error.message ? `: ${error.message}` : ""
      }`,
    );
  }

  //obtengo cuentas contables de la forma de cobro/pago (si es egreso y cta cte proveedores, las cuentas son PROV Y PRO2)

  if (cta_cte_proveedores === 1) {
    try {
      const result = await giama_renting.query(
        `SELECT codigo, valor_str FROM parametros WHERE codigo = "PROV" OR codigo = "PRO2"`,
        {
          type: QueryTypes.SELECT,
        },
      );
      if (!result.length)
        throw new Error("No se encontró la forma de cobro especificada");
      cuenta_forma_cobro = result[0]["valor_str"];
      cuenta_secundaria_forma_cobro = result[1]["valor_str"];
    } catch (error) {
      throw new Error(
        `Error al buscar cuentas contables de la forma de cobro ${error.message ? `: ${error.message}` : ""
        }`,
      );
    }
  } else {
    try {
      const result = await giama_renting.query(
        "SELECT cuenta_contable, cuenta_secundaria FROM formas_cobro WHERE id = ?",
        {
          type: QueryTypes.SELECT,
          replacements: [id_forma_cobro],
        },
      );
      if (!result.length)
        throw new Error("No se encontró la forma de cobro especificada");
      cuenta_forma_cobro = result[0]["cuenta_contable"];
      cuenta_secundaria_forma_cobro = result[0]["cuenta_secundaria"];
    } catch (error) {
      throw new Error(
        `Error al buscar cuentas contables de la forma de cobro ${error.message ? `: ${error.message}` : ""
        }`,
      );
    }
  }
  if (ingreso_egreso === "E") {
    FA_FC =
      tipo_comprobante == 1 ? "FA" :
        tipo_comprobante == 3 ? "FC" :
          tipo_comprobante == 2 ? "NDA" :
            tipo_comprobante == 4 ? "NCA" :
              tipo_comprobante == 5 ? "NDC" :
                tipo_comprobante == 6 ? "NCC" : null;
    comprobante = `${FA_FC}-${padWithZeros(
      numero_comprobante_1,
      5,
    )}-${padWithZeros(numero_comprobante_2, 8)}`;
    nro_comprobante = `${padWithZeros(numero_comprobante_1, 5)}${padWithZeros(
      numero_comprobante_2,
      8,
    )}`;

    observacion_asientos = `${observacion} DOMINIO: ${dominio} PROVEEDOR: ${nombre_proveedor} FACTURA: ${comprobante}`;
  } else {
    FA_FC = null;
    comprobante = null;
  }

  //obtengo numero asiento
  try {
    NroAsiento = await getNumeroAsiento();
    NroAsientoSecundario = await getNumeroAsientoSecundario();
  } catch (error) {
    throw error;
  }
  try {
    NroAsiento = await asientos_costos_ingresos(
      fecha,
      cuenta_concepto,
      cuenta_secundaria_concepto,
      cuenta_forma_cobro,
      cuenta_secundaria_forma_cobro,
      toNumber(importe_neto_total_1),
      toNumber(importe_neto_total_2),
      toNumber(importe_neto_total_3),
      toNumber(importe_iva_total_1),
      toNumber(importe_iva_total_2),
      toNumber(importe_iva_total_3),
      toNumber(importe_tasa_IIBB_CABA),
      toNumber(importe_tasa_IIBB),
      toNumber(importe_tasa_IVA),
      cuenta_concepto_2,
      cuenta_secundaria_concepto_2,
      cuenta_concepto_3,
      cuenta_secundaria_concepto_3,
      cuenta_percepcion_IIBB,
      cuenta_secundaria_percepcion_IIBB,
      cuenta_percepcion_IIBB_CABA,
      cuenta_secundaria_percepcion_IIBB_CABA,
      cuenta_percepcion_IVA,
      cuenta_secundaria_percepcion_IVA,
      observacion_asientos,
      nro_comprobante,
      ingreso_egreso,
      transaction_asientos,
      NroAsiento,
      NroAsientoSecundario,
      FA_FC,
    );
  } catch (error) {
    throw error;
  }
  let is_nc = comprobante && (comprobante.startsWith("NCA") || comprobante.startsWith("NCC"));
  let factor = -1;
  if (ingreso_egreso === "E" && is_nc) {
    factor = 1;
  }

  if (ingreso_egreso === "E" && cta_cte_proveedores == 1) {
    const conceptos = [];
    const cuentasPorConcepto = {};

    if (id_concepto) {
      conceptos.push({
        id_concepto,
        neto_no_gravado: toNumber(neto_no_gravado),
        neto_21: toNumber(neto_21),
        neto_10: toNumber(neto_10),
        neto_27: toNumber(neto_27),
      });
      cuentasPorConcepto[id_concepto] = { cuenta_contable: cuenta_concepto };
    }

    if (id_concepto_2) {
      conceptos.push({
        id_concepto: id_concepto_2,
        neto_no_gravado: toNumber(neto_no_gravado_2),
        neto_21: toNumber(neto_21_2),
        neto_10: toNumber(neto_10_2),
        neto_27: toNumber(neto_27_2),
      });
      cuentasPorConcepto[id_concepto_2] = {
        cuenta_contable: cuenta_concepto_2,
      };
    }

    if (id_concepto_3) {
      conceptos.push({
        id_concepto: id_concepto_3,
        neto_no_gravado: toNumber(neto_no_gravado_3),
        neto_21: toNumber(neto_21_3),
        neto_10: toNumber(neto_10_3),
        neto_27: toNumber(neto_27_3),
      });
      cuentasPorConcepto[id_concepto_3] = {
        cuenta_contable: cuenta_concepto_3,
      };
    }

    await movimientosProveedoresEgresos({
      fecha,
      cod_proveedor,
      tipo_comprobante,
      numero_comprobante_1,
      numero_comprobante_2,
      importe_total,

      conceptos,
      cuentasPorConcepto,

      NroAsiento,
      NroAsientoSecundario,
      usuario,
      transaction_asientos,

      tasa_IIBB_CABA,
      tasa_IIBB,
      tasa_IVA,
      importe_tasa_IIBB_CABA: toNumber(importe_tasa_IIBB_CABA),
      importe_tasa_IIBB: toNumber(importe_tasa_IIBB),
      importe_tasa_IVA: toNumber(importe_tasa_IVA),
    });
  }

  const importe_otros_impuestos_dividido =
    ((toNumber(importe_tasa_IIBB) +
      toNumber(importe_tasa_IIBB_CABA) +
      toNumber(importe_tasa_IVA)) /
      total_conceptos) *
    factor;
  console.log("OTROS IMPUESTOS: ", importe_otros_impuestos_dividido);
  const importeNetoFinal_1 = toNumber(importe_neto_total_1) * factor;
  const importeIvaFinal_1 = importe_iva_total_1
    ? toNumber(importe_iva_total_1) * factor
    : 0;
  const suma_importes_1 =
    importeNetoFinal_1 + importeIvaFinal_1 + importe_otros_impuestos_dividido;
  console.log(
    "SUMA: ",
    importeNetoFinal_1,
    importeIvaFinal_1,
    importe_otros_impuestos_dividido,
  );
  console.log("RESULTADO: ", suma_importes_1);
  const importeTotalFinal_1 = suma_importes_1;

  const importeNetoFinal_2 = toNumber(importe_neto_total_2) * factor;
  const importeIvaFinal_2 = importe_iva_total_2
    ? toNumber(importe_iva_total_2) * factor
    : 0;
  const suma_importes_2 =
    importeNetoFinal_2 + importeIvaFinal_2 + importe_otros_impuestos_dividido;
  const importeTotalFinal_2 = suma_importes_2;

  const importeNetoFinal_3 = toNumber(importe_neto_total_3) * factor;
  const importeIvaFinal_3 = importe_iva_total_3
    ? toNumber(importe_iva_total_3) * factor
    : 0;
  const suma_importes_3 =
    importeNetoFinal_3 + importeIvaFinal_3 + importe_otros_impuestos_dividido;
  const importeTotalFinal_3 = suma_importes_3;

  try {
    await giama_renting.query(
      `INSERT INTO costos_ingresos 
      (id_vehiculo, fecha, id_concepto, comprobante, importe_neto, importe_iva, importe_otros_impuestos,
      importe_total, observacion, nro_asiento, id_forma_cobro, id_cliente, nro_recibo) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      {
        type: QueryTypes.INSERT,
        replacements: [
          id_vehiculo,
          fecha,
          id_concepto,
          comprobante ? comprobante : null,
          importeNetoFinal_1,
          importeIvaFinal_1,
          importe_otros_impuestos_dividido,
          importeTotalFinal_1,
          observacion,
          NroAsiento,
          id_forma_cobro ? id_forma_cobro : null,
          id_cliente ? id_cliente : null,
          nro_recibo ? nro_recibo : null,
        ],
        transaction: transaction_costos_ingresos,
      },
    );
    if (id_concepto_2) {
      await giama_renting.query(
        `INSERT INTO costos_ingresos 
        (id_vehiculo, fecha, id_concepto, comprobante, importe_neto, importe_iva, importe_otros_impuestos,
        importe_total, observacion, nro_asiento, id_forma_cobro, id_cliente, nro_recibo) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        {
          type: QueryTypes.INSERT,
          replacements: [
            id_vehiculo,
            fecha,
            id_concepto_2,
            comprobante ? comprobante : null,
            importeNetoFinal_2,
            importeIvaFinal_2,
            importe_otros_impuestos_dividido,
            importeTotalFinal_2,
            observacion,
            NroAsiento,
            id_forma_cobro ? id_forma_cobro : null,
            id_cliente ? id_cliente : null,
            nro_recibo ? nro_recibo : null,
          ],
          transaction: transaction_costos_ingresos,
        },
      );
    }
    if (id_concepto_3) {
      await giama_renting.query(
        `INSERT INTO costos_ingresos 
        (id_vehiculo, fecha, id_concepto, comprobante, importe_neto, importe_iva, importe_otros_impuestos,
        importe_total, observacion, nro_asiento, id_forma_cobro, id_cliente, nro_recibo) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        {
          type: QueryTypes.INSERT,
          replacements: [
            id_vehiculo,
            fecha,
            id_concepto_3,
            comprobante ? comprobante : null,
            importeNetoFinal_3,
            importeIvaFinal_3,
            importe_otros_impuestos_dividido,
            importeTotalFinal_3,
            observacion,
            NroAsiento,
            id_forma_cobro ? id_forma_cobro : null,
            id_cliente ? id_cliente : null,
            nro_recibo ? nro_recibo : null,
          ],
          transaction: transaction_costos_ingresos,
        },
      );
    }
    return {
      nro_recibo: null,
      genera_factura: 0,
    };
  } catch (error) {
    throw new Error(error.message);
  }
}

export async function registrarIngresoIndividual({
  debe_ingreso,
  id_vehiculo,
  fecha_deuda,
  fecha_pago,
  id_forma_cobro_1,
  id_forma_cobro_2,
  id_forma_cobro_3,
  total_cobro_1,
  total_cobro_2,
  total_cobro_3,
  id_cliente,
  observacion,
  observacion_pago,
  usuario,
  id_concepto,
  importe_neto, //(21)
  importe_iva,
  importe_total,
  id_concepto_2,
  importe_neto_2, //(22)
  importe_iva_2,
  importe_total_2,
  id_concepto_3,
  importe_neto_3, //(23)
  importe_iva_3,
  importe_total_3,
  transaction_costos_ingresos,
  transaction_asientos,
}) {
  let genera_factura;
  let genera_factura_2;
  let genera_factura_3;
  let NroAsiento_pago;
  let NroAsientoSecundario_pago;
  let NroAsiento_deuda;
  let NroAsientoSecundario_deuda;
  let CUIT;
  let cuenta_forma_cobro_1;
  let cuenta_secundaria_forma_cobro_1;
  let cuenta_forma_cobro_2;
  let cuenta_secundaria_forma_cobro_2;
  let cuenta_forma_cobro_3;
  let cuenta_secundaria_forma_cobro_3;
  let cuenta_concepto;
  let cuenta_secundaria_concepto;
  let cuenta_concepto_2;
  let cuenta_secundaria_concepto_2;
  let cuenta_concepto_3;
  let cuenta_secundaria_concepto_3;
  let esEmpresa = false;
  let nro_recibo;
  let nro_factura;
  let genera_factura_final;
  let conceptos_recibo = [];
  let dominio;
  let nombre_completo_cliente;
  let observacion_asientos_deuda;
  let observacion_asientos_pago;
  let importe_iva_formateado = importe_iva ? parseFloat(importe_iva) : 0;
  let importe_iva_2_formateado = importe_iva_2 ? parseFloat(importe_iva_2) : 0;
  let importe_iva_3_formateado = importe_iva_3 ? parseFloat(importe_iva_3) : 0;
  const iva_total_deuda = (
    importe_iva_formateado +
    importe_iva_2_formateado +
    importe_iva_3_formateado
  ).toFixed(2);
  //buscar CUIT del cliente
  try {
    const result = await giama_renting.query(
      "SELECT nro_documento, nombre, apellido, razon_social, no_es_chofer FROM clientes WHERE id = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id_cliente],
      },
    );
    if (result[0]["nro_documento"]) {
      CUIT = result[0]["nro_documento"];
    }
    esEmpresa = !!result[0]["razon_social"];
    if (result[0]["nombre"] && result[0]["apellido"]) {
      nombre_completo_cliente = `${result[0]["nombre"]} ${result[0]["apellido"]}`;
    } else if (result[0]["razon_social"]) {
      nombre_completo_cliente = `${result[0]["razon_social"]}`;
    } else {
      nombre_completo_cliente = "SIN NOMBRE";
    }
  } catch (error) {
    const { body } = handleError(error, "documento del cliente", acciones.get);
    return res.send(body);
  }
  //busco el dominio del vehiculo para observacion asientos
  try {
    const result = await giama_renting.query(
      "SELECT  dominio, dominio_provisorio FROM vehiculos WHERE id = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id_vehiculo],
      },
    );

    if (result[0]["dominio"]) dominio = result[0]["dominio"];
    else if (result[0]["dominio_provisorio"] && !result[0]["dominio"])
      dominio = result[0]["dominio_provisorio"];
    else dominio = "SIN DOMINIO";
  } catch (error) {
    const { body } = handleError(error, "dominio del vehiculo", acciones.get);
    return res.send(body);
  }

  try {
    const result = await giama_renting.query(
      `SELECT nombre, cuenta_contable, cuenta_secundaria, genera_factura 
      FROM conceptos_costos WHERE id = :id_concepto`,
      {
        type: QueryTypes.SELECT,
        replacements: { id_concepto },
      },
    );
    if (!result.length)
      throw new Error("No se encontró el concepto especificado");
    const nombreConcepto1 = result[0]["nombre"] || "";
    cuenta_concepto = mapCuentaPorEmpresaYConcepto({
      esEmpresa,
      tipo: "costo",
      idConcepto: id_concepto,
      nombreConcepto: nombreConcepto1,
      cuentaActual: result[0]["cuenta_contable"],
    });
    cuenta_secundaria_concepto = result[0]["cuenta_secundaria"];
    genera_factura = result[0]["genera_factura"];
    conceptos_recibo.push(nombreConcepto1);
  } catch (error) {
    console.log(error);
    throw new Error(
      `Error al buscar una cuenta contable ${error.message ? `${" :"}${error.message}` : ""
      }`,
    );
  }

  //obtengo cuentas_concepto 2 y 3 si hay
  if (id_concepto_2) {
    try {
      const result = await giama_renting.query(
        `SELECT nombre, cuenta_contable, cuenta_secundaria, genera_factura
      FROM conceptos_costos WHERE id = :id_concepto_2`,
        {
          type: QueryTypes.SELECT,
          replacements: { id_concepto_2 },
        },
      );
      if (!result.length)
        throw new Error("No se encontró el concepto especificado");
      const nombreConcepto2 = result[0]["nombre"] || "";
      cuenta_concepto_2 = mapCuentaPorEmpresaYConcepto({
        esEmpresa,
        tipo: "costo",
        idConcepto: id_concepto_2,
        nombreConcepto: nombreConcepto2,
        cuentaActual: result[0]["cuenta_contable"],
      });
      cuenta_secundaria_concepto_2 = result[0]["cuenta_secundaria"];
      genera_factura_2 = result[0]["genera_factura"];
    } catch (error) {
      console.log(error);
      throw new Error(
        `Error al buscar una cuenta contable ${error.message ? `${" :"}${error.message}` : ""
        }`,
      );
    }
  }

  if (id_concepto_3) {
    try {
      const result = await giama_renting.query(
        `SELECT nombre, cuenta_contable, cuenta_secundaria, genera_factura
      FROM conceptos_costos WHERE id = :id_concepto_3`,
        {
          type: QueryTypes.SELECT,
          replacements: { id_concepto_3 },
        },
      );
      if (!result.length)
        throw new Error("No se encontró el concepto especificado");
      const nombreConcepto3 = result[0]["nombre"] || "";
      cuenta_concepto_3 = mapCuentaPorEmpresaYConcepto({
        esEmpresa,
        tipo: "costo",
        idConcepto: id_concepto_3,
        nombreConcepto: nombreConcepto3,
        cuentaActual: result[0]["cuenta_contable"],
      });
      cuenta_secundaria_concepto_3 = result[0]["cuenta_secundaria"];
      genera_factura_3 = result[0]["genera_factura"];
      conceptos_recibo.push(nombreConcepto3);
    } catch (error) {
      console.log(error);
      throw new Error(
        `Error al buscar una cuenta contable ${error.message ? `${" :"}${error.message}` : ""
        }`,
      );
    }
  }

  //para el string que se devuelve al usuario, chequeamos tambien si se generó factura o no
  if (
    genera_factura === 1 ||
    genera_factura_2 === 1 ||
    genera_factura_3 === 1
  ) {
    genera_factura_final = true;
  } else {
    genera_factura_final = false;
  }
  //obtengo numeros de asiento
  try {
    NroAsiento_pago = await getNumeroAsientoTransaccion(transaction_asientos);
    NroAsientoSecundario_pago =
      await getNumeroAsientoSecundarioTransaccion(transaction_asientos);
    NroAsiento_deuda = await getNumeroAsientoTransaccion(transaction_asientos);
    NroAsientoSecundario_deuda =
      await getNumeroAsientoSecundarioTransaccion(transaction_asientos);
  } catch (error) {
    throw error;
  }

  //suma de importes_totales que generan recibo
  const importe_total_recibo =
    toNumber(total_cobro_1) + toNumber(total_cobro_2) + toNumber(total_cobro_3);

  //suma de importes para facturas
  const importe_neto_factura =
    (genera_factura ? toNumber(importe_neto) : 0) +
    (genera_factura_2 ? toNumber(importe_neto_2) : 0) +
    (genera_factura_3 ? toNumber(importe_neto_3) : 0);
  const importe_iva_factura =
    (genera_factura ? toNumber(importe_iva) : 0) +
    (genera_factura_2 ? toNumber(importe_iva_2) : 0) +
    (genera_factura_3 ? toNumber(importe_iva_3) : 0);
  const importe_total_factura =
    (genera_factura ? toNumber(importe_total) : 0) +
    (genera_factura_2 ? toNumber(importe_total_2) : 0) +
    (genera_factura_3 ? toNumber(importe_total_3) : 0);

  if (
    (
      parseFloat(importe_neto_factura) + parseFloat(importe_iva_factura)
    ).toFixed(2) != parseFloat(importe_total_factura)
  ) {
    return res.send({
      status: false,
      message: "La suma de los importes no coincide",
    });
  }

  //obtengo cuentas de forma_cobro
  if (id_forma_cobro_1) {
    try {
      const result = await giama_renting.query(
        "SELECT cuenta_contable, cuenta_secundaria FROM formas_cobro WHERE id = ?",
        {
          type: QueryTypes.SELECT,
          replacements: [id_forma_cobro_1],
        },
      );
      if (!result.length)
        throw new Error("No se encontró la forma de cobro especificada");
      cuenta_forma_cobro_1 = result[0]["cuenta_contable"];
      cuenta_secundaria_forma_cobro_1 = result[0]["cuenta_secundaria"];
    } catch (error) {
      throw new Error(
        `Error al buscar cuentas contables de la forma de cobro ${error.message ? `: ${error.message}` : ""
        }`,
      );
    }
  }
  if (id_forma_cobro_2) {
    try {
      const result = await giama_renting.query(
        "SELECT cuenta_contable, cuenta_secundaria FROM formas_cobro WHERE id = ?",
        {
          type: QueryTypes.SELECT,
          replacements: [id_forma_cobro_2],
        },
      );
      if (!result.length)
        throw new Error("No se encontró la forma de cobro especificada");
      cuenta_forma_cobro_2 = result[0]["cuenta_contable"];
      cuenta_secundaria_forma_cobro_2 = result[0]["cuenta_secundaria"];
    } catch (error) {
      throw new Error(
        `Error al buscar cuentas contables de la forma de cobro ${error.message ? `: ${error.message}` : ""
        }`,
      );
    }
  }
  if (id_forma_cobro_3) {
    try {
      const result = await giama_renting.query(
        "SELECT cuenta_contable, cuenta_secundaria FROM formas_cobro WHERE id = ?",
        {
          type: QueryTypes.SELECT,
          replacements: [id_forma_cobro_3],
        },
      );
      if (!result.length)
        throw new Error("No se encontró la forma de cobro especificada");
      cuenta_forma_cobro_3 = result[0]["cuenta_contable"];
      cuenta_secundaria_forma_cobro_3 = result[0]["cuenta_secundaria"];
    } catch (error) {
      throw new Error(
        `Error al buscar cuentas contables de la forma de cobro ${error.message ? `: ${error.message}` : ""
        }`,
      );
    }
  }
  //armo el detalle del recibo segun nombres de concepto que generen recibo.
  const detalle_recibo = conceptos_recibo
    .join(" + ")
    .concat(` - ASIENTO: ${NroAsiento_pago}`);
  const detalle_factura =
    conceptos_recibo.join(" + ") +
    (dominio ? ` - Dominio: ${dominio}` : "") +
    (observacion ? ` - OBS: ${observacion}` : "");

  //factura
  if (genera_factura_final) {
    try {
      nro_factura = await insertFactura(
        id_cliente,
        importe_neto_factura,
        importe_iva_factura,
        importe_total_factura,
        usuario,
        NroAsiento_deuda,
        NroAsientoSecundario_deuda,
        detalle_factura,
        transaction_costos_ingresos,
        transaction_asientos,
        fecha_deuda,
      );
    } catch (error) {
      await transaction_asientos.rollback();
      await transaction_costos_ingresos.rollback();
      console.log(error);
      throw error;
    }
  }
  //recibo
  if (importe_total_recibo > 0) {
    try {
      //inserto recibo
      nro_recibo = await insertRecibo(
        fecha_pago,
        detalle_recibo,
        importe_total_recibo,
        usuario,
        id_cliente,
        id_vehiculo,
        null,
        null,
        id_forma_cobro_1,
        id_forma_cobro_2,
        id_forma_cobro_3,
        transaction_costos_ingresos,
        total_cobro_2,
        total_cobro_3,
        total_cobro_1,
      );
    } catch (error) {
      console.log(error);
      throw error;
    }
  }
  if (nro_factura) {
    observacion_asientos_deuda = `${observacion} (${dominio}) Nombre: ${nombre_completo_cliente} CUIT/CUIL: ${CUIT} FACTURA: ${nro_factura}`;
  } else {
    observacion_asientos_deuda = `${observacion} (${dominio}) Nombre: ${nombre_completo_cliente} CUIT/CUIL: ${CUIT}`;
  }

  observacion_asientos_pago = `${observacion_pago} (${dominio}) Nombre: ${nombre_completo_cliente} CUIT/CUIL: ${CUIT} RECIBO: ${nro_recibo}`;
  //realizo el asiento
  try {
    await asientos_ingresos(
      debe_ingreso,
      fecha_deuda,
      fecha_pago,
      cuenta_concepto,
      cuenta_secundaria_concepto,
      cuenta_forma_cobro_1,
      cuenta_secundaria_forma_cobro_1,
      cuenta_forma_cobro_2,
      cuenta_secundaria_forma_cobro_2,
      cuenta_forma_cobro_3,
      cuenta_secundaria_forma_cobro_3,
      toNumber(total_cobro_1),
      toNumber(total_cobro_2),
      toNumber(total_cobro_3),
      toNumber(importe_neto),
      toNumber(importe_neto_2),
      toNumber(importe_neto_3),
      iva_total_deuda,
      cuenta_concepto_2,
      cuenta_secundaria_concepto_2,
      cuenta_concepto_3,
      cuenta_secundaria_concepto_3,
      observacion_asientos_deuda,
      observacion_asientos_pago,
      nro_recibo ? nro_recibo : null,
      transaction_asientos,
      NroAsiento_deuda,
      NroAsientoSecundario_deuda,
      NroAsiento_pago,
      NroAsientoSecundario_pago,
    );
  } catch (error) {
    throw error;
  }
  //realizo los pagos (si hay)
  try {
    if (id_forma_cobro_1) {
      await insertPago(
        id_cliente,
        fecha_pago,
        usuario,
        id_forma_cobro_1,
        total_cobro_1,
        nro_recibo,
        observacion,
        NroAsiento_pago,
        transaction_costos_ingresos,
      );
    }
    if (id_forma_cobro_2) {
      await insertPago(
        id_cliente,
        fecha_pago,
        usuario,
        id_forma_cobro_2,
        total_cobro_2,
        nro_recibo,
        observacion,
        NroAsiento_pago,
        transaction_costos_ingresos,
      );
    }
    if (id_forma_cobro_3) {
      await insertPago(
        id_cliente,
        fecha_pago,
        usuario,
        id_forma_cobro_3,
        total_cobro_3,
        nro_recibo,
        observacion,
        NroAsiento_pago,
        transaction_costos_ingresos,
      );
    }
  } catch (error) {
    throw error;
  }
  //inserto en tabla costos_ingresos
  let id_costo_ingreso;
  try {
    [id_costo_ingreso] = await giama_renting.query(
      `INSERT INTO costos_ingresos
      (id_vehiculo, fecha, id_concepto, comprobante, importe_neto, importe_iva, importe_otros_impuestos,
      importe_total, observacion, nro_asiento, id_forma_cobro, id_cliente, nro_recibo, id_factura_pa6) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      {
        type: QueryTypes.INSERT,
        replacements: [
          id_vehiculo,
          fecha_deuda,
          id_concepto,
          null,
          importe_neto,
          importe_iva,
          null,
          importe_total,
          observacion,
          NroAsiento_deuda,
          null,
          id_cliente ? id_cliente : null,
          null,
          nro_factura ? nro_factura : null,
        ],
        transaction: transaction_costos_ingresos,
      },
    );
    if (id_concepto_2) {
      await giama_renting.query(
        `INSERT INTO costos_ingresos 
        (id_vehiculo, fecha, id_concepto, comprobante, importe_neto, importe_iva, importe_otros_impuestos,
        importe_total, observacion, nro_asiento, id_forma_cobro, id_cliente, nro_recibo, id_factura_pa6) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        {
          type: QueryTypes.INSERT,
          replacements: [
            id_vehiculo,
            fecha_deuda,
            id_concepto_2,
            null,
            importe_neto_2,
            importe_iva_2,
            null,
            importe_total_2,
            observacion,
            NroAsiento_deuda,
            null,
            id_cliente ? id_cliente : null,
            null,
            nro_factura ? nro_factura : null,
          ],
          transaction: transaction_costos_ingresos,
        },
      );
    }
    if (id_concepto_3) {
      await giama_renting.query(
        `INSERT INTO costos_ingresos 
        (id_vehiculo, fecha, id_concepto, comprobante, importe_neto, importe_iva, importe_otros_impuestos,
        importe_total, observacion, nro_asiento, id_forma_cobro, id_cliente, nro_recibo, id_factura_pa6) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        {
          type: QueryTypes.INSERT,
          replacements: [
            id_vehiculo,
            fecha_deuda,
            id_concepto_3,
            null,
            importe_neto_3,
            importe_iva_3,
            null,
            importe_total_3,
            observacion,
            NroAsiento_deuda,
            null,
            id_cliente ? id_cliente : null,
            null,
            nro_factura ? nro_factura : null,
          ],
          transaction: transaction_costos_ingresos,
        },
      );
    }
  } catch (error) {
    throw new Error(error.message);
  }
  return {
    nro_recibo: nro_recibo ? nro_recibo : null,
    genera_factura: genera_factura_final,
    id_costo_ingreso,
    nro_asiento: NroAsiento_deuda,
  };
}

export const postCostos_Ingresos = async (req, res) => {
  let message;
  const { ingreso_egreso } = req.body;
  const transaction_costos_ingresos = await giama_renting.transaction();
  const transaction_asientos = await pa7_giama_renting.transaction();
  let nro_recibo_ingreso;
  let genera_factura_ingreso;
  try {
    if (ingreso_egreso === "E") {
      await registrarCostoIngresoIndividual({
        ...req.body,
        transaction_costos_ingresos: transaction_costos_ingresos,
        transaction_asientos: transaction_asientos,
      });
    } else if (ingreso_egreso === "I") {
      let { nro_recibo, genera_factura } = await registrarIngresoIndividual({
        ...req.body,
        transaction_costos_ingresos: transaction_costos_ingresos,
        transaction_asientos: transaction_asientos,
      });
      nro_recibo_ingreso = nro_recibo;
      genera_factura_ingreso = genera_factura;
    }

    if (ingreso_egreso === "I") {
      if (nro_recibo_ingreso && genera_factura_ingreso == 0) {
        message = "Ingresado correctamente. Se generó el recibo.";
      } else if (!nro_recibo_ingreso && genera_factura_ingreso == 1) {
        message = "Ingresado correctamente. Se generó la factura.";
      } else if (nro_recibo_ingreso && genera_factura_ingreso == 1) {
        message = "Ingresado correctamente. Se generó la factura y el recibo.";
      } else if (!nro_recibo_ingreso && genera_factura_ingreso == 0) {
        message = "Ingresado correctamente";
      }
    } else if (ingreso_egreso === "E") {
      message = "Ingresado correctamente";
    }
    await transaction_costos_ingresos.commit();
    await transaction_asientos.commit();
    return res.send({
      status: true,
      message: message,
      nro_recibo_ingreso: nro_recibo_ingreso ? nro_recibo_ingreso : null,
    });
  } catch (error) {
    console.log(error);
    transaction_asientos.rollback();
    transaction_costos_ingresos.rollback();
    const { body } = handleError(
      error,
      "Costo/ingreso del vehículo",
      acciones.post,
    );
    return res.send(body);
  }
};

export const ingresos_seguros = async (req, res) => {
  const {
    id_vehiculo,
    fecha,
    id_cliente,
    observacion,
    importe_total,
    usuario,
    id_concepto,
    id_forma_cobro,
  } = req.body;
  let CUIT;
  let nombre_completo_cliente;
  let cuenta_concepto;
  let nombre_concepto;
  let cuenta_secundaria_concepto;
  let dominio;
  let cuenta_forma_cobro;
  let cuenta_secundaria_forma_cobro;
  let NroAsiento;
  let NroAsientoSecundario;
  let nro_recibo;
  const transaction_costos_ingresos = await giama_renting.transaction();
  const transaction_asientos = await pa7_giama_renting.transaction();
  //info cliente
  try {
    const result = await giama_renting.query(
      "SELECT nro_documento, nombre, apellido, razon_social, no_es_chofer FROM clientes WHERE id = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id_cliente],
      },
    );
    if (result[0]["nro_documento"]) {
      CUIT = result[0]["nro_documento"];
    }
    if (result[0]["nombre"] && result[0]["apellido"]) {
      nombre_completo_cliente = `${result[0]["nombre"]} ${result[0]["apellido"]}`;
    } else if (result[0]["razon_social"]) {
      nombre_completo_cliente = `${result[0]["razon_social"]}`;
    } else {
      nombre_completo_cliente = "SIN NOMBRE";
    }
  } catch (error) {
    console.log(error);
    const { body } = handleError(error, "documento del cliente", acciones.get);
    return res.send(body);
  }
  //info vehiculo
  try {
    const result = await giama_renting.query(
      "SELECT  dominio, dominio_provisorio FROM vehiculos WHERE id = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id_vehiculo],
      },
    );

    if (result[0]["dominio"]) dominio = result[0]["dominio"];
    else if (result[0]["dominio_provisorio"] && !result[0]["dominio"])
      dominio = result[0]["dominio_provisorio"];
    else dominio = "SIN DOMINIO";
  } catch (error) {
    console.log(error);
    const { body } = handleError(error, "dominio del vehiculo", acciones.get);
    return res.send(body);
  }
  //cuenta concepto
  try {
    const result = await giama_renting.query(
      `SELECT nombre, cuenta_contable, cuenta_secundaria, genera_factura 
      FROM conceptos_costos WHERE id = :id_concepto`,
      {
        type: QueryTypes.SELECT,
        replacements: { id_concepto },
      },
    );
    if (!result.length)
      throw new Error("No se encontró el concepto especificado");
    cuenta_concepto = result[0]["cuenta_contable"];
    cuenta_secundaria_concepto = result[0]["cuenta_secundaria"];
    nombre_concepto = result[0]["nombre"];
  } catch (error) {
    console.log(error);
    const { body } = handleError(error, "cuenta concepto", acciones.get);
    return res.send(body);
  }
  // cuentas contables de la forma de cobro
  try {
    const result = await giama_renting.query(
      "SELECT cuenta_contable, cuenta_secundaria FROM formas_cobro WHERE id = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id_forma_cobro],
      },
    );
    if (!result.length)
      throw new Error("No se encontró la forma de cobro especificada");
    cuenta_forma_cobro = result[0]["cuenta_contable"];
    cuenta_secundaria_forma_cobro = result[0]["cuenta_secundaria"];
  } catch (error) {
    console.log(error);
    const { body } = handleError(
      error,
      "cuentas contables de la forma de cobro",
      acciones.get,
    );
    return res.send(body);
  }
  try {
    NroAsiento = await getNumeroAsiento();
    NroAsientoSecundario = await getNumeroAsientoSecundario();
  } catch (error) {
    throw error;
  }
  const observacion_asientos = `${observacion} (${dominio}) Nombre: ${nombre_completo_cliente} CUIT/CUIL: ${CUIT}`;
  const detalle_recibo = `${nombre_concepto} CUIT/CUIL: ${CUIT} - ASIENTO: ${NroAsiento}`;
  try {
    nro_recibo = await insertRecibo(
      fecha,
      detalle_recibo,
      importe_total,
      usuario,
      id_cliente,
      id_vehiculo,
      null,
      null,
      id_forma_cobro,
      null,
      null,
      transaction_costos_ingresos,
      null,
      null,
      importe_total,
    );
    await giama_renting.query(
      `INSERT INTO costos_ingresos 
      (id_vehiculo, fecha, id_concepto, comprobante, importe_neto, importe_iva, importe_otros_impuestos,
      importe_total, observacion, nro_asiento, id_forma_cobro, id_cliente, nro_recibo, id_factura_pa6) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      {
        type: QueryTypes.INSERT,
        replacements: [
          id_vehiculo,
          fecha,
          id_concepto,
          null,
          importe_total,
          null,
          null,
          importe_total,
          observacion,
          NroAsiento,
          null,
          id_cliente ? id_cliente : null,
          nro_recibo,
          null,
        ],
        transaction: transaction_costos_ingresos,
      },
    );

    insertPago(
      id_cliente,
      fecha,
      usuario,
      id_forma_cobro,
      importe_total,
      nro_recibo,
      observacion,
      NroAsiento,
      transaction_costos_ingresos,
    );

    await asientoContable(
      "c_movimientos",
      NroAsiento,
      cuenta_forma_cobro,
      "D",
      importe_total,
      observacion_asientos,
      transaction_asientos,
      nro_recibo,
      fecha,
      NroAsientoSecundario,
      null,
    );
    await asientoContable(
      "c_movimientos",
      NroAsiento,
      cuenta_concepto,
      "H",
      importe_total,
      observacion_asientos,
      transaction_asientos,
      nro_recibo,
      fecha,
      NroAsientoSecundario,
      null,
    );
    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario,
      cuenta_secundaria_forma_cobro,
      "D",
      importe_total,
      observacion_asientos,
      transaction_asientos,
      nro_recibo,
      fecha,
      null,
      null,
    );
    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario,
      cuenta_secundaria_concepto,
      "H",
      importe_total,
      observacion_asientos,
      transaction_asientos,
      nro_recibo,
      fecha,
      null,
      null,
    );
  } catch (error) {
    console.log(error);
    const { body } = handleError(error, "asiento contable", acciones.post);
    return res.send(body);
  }
  await transaction_asientos.commit();
  await transaction_costos_ingresos.commit();
  return res.send({ status: true, message: "Ingresado correctamente" });
};

export const prorrateo = async (req, res) => {
  const {
    arrayVehiculos,
    fecha,
    id_forma_cobro,
    /** ARRAY DE CONCEPTOS DINAMICO */
    conceptosCargados: conceptos,

    tasa_IIBB_CABA,
    tasa_IIBB,
    tasa_IVA,
    importe_tasa_IIBB_CABA,
    importe_tasa_IIBB,
    importe_tasa_IVA,
    /**PARA MOSTRAR EN FORM */
    importe_total,
    importe_neto,
    importe_iva,
    importe_otros_impuestos,

    /** GENERALES */
    observacion,
    cuenta,
    ingreso_egreso,
    cta_cte_proveedores,
    cuenta_secundaria,
    tipo_comprobante,
    numero_comprobante_1,
    numero_comprobante_2,
    cod_proveedor,
    usuario,
  } = req.body;

  let cuentaIVA;
  let cuentaSecundariaIVA;
  let cuenta_forma_cobro;
  let cuenta_secundaria_forma_cobro;

  let transaction_costos_ingresos = await giama_renting.transaction();
  let transaction_asientos = await pa7_giama_renting.transaction();

  //busco nro asiento/nro asiento secundario ANTES de las transacciones
  let NroAsiento;
  let NroAsientoSecundario;
  try {
    NroAsiento = await getNumeroAsiento();
    NroAsientoSecundario = await getNumeroAsientoSecundario();
  } catch (error) {
    await transaction_asientos.rollback();
    await transaction_costos_ingresos.rollback();
    return res.send({ status: false, message: error.message });
  }

  let cuenta_percepcion_IIBB;
  let cuenta_secundaria_percepcion_IIBB;
  let cuenta_percepcion_IIBB_CABA;
  let cuenta_secundaria_percepcion_IIBB_CABA;
  let cuenta_percepcion_IVA;
  let cuenta_secundaria_percepcion_IVA;

  // Si viene como string (por ej. desde FormData), lo parseamos
  let conceptosParseados = conceptos;
  if (typeof conceptos === "string") {
    try {
      conceptosParseados = JSON.parse(conceptos);
    } catch (error) {
      await transaction_asientos.rollback();
      await transaction_costos_ingresos.rollback();
      return res.send({
        status: false,
        message: "El formato de los conceptos no es válido",
      });
    }
  }

  // Validación dinámica usando .some()
  if (
    !conceptosParseados ||
    !Array.isArray(conceptosParseados) ||
    !conceptosParseados.some((c) => c.id_concepto)
  ) {
    await transaction_asientos.rollback();
    await transaction_costos_ingresos.rollback();
    return res.send({
      status: false,
      message: "Debe enviar al menos un concepto válido",
    });
  }

  const conceptosValidos = conceptosParseados.filter((c) => c.id_concepto);
  const total_conceptos = conceptosValidos.length;
  if (importe_total <= 0 || !importe_total) {
    await transaction_asientos.rollback();
    await transaction_costos_ingresos.rollback();
    return res.send({
      status: false,
      message: "No se puede ingresar con importes vacíos",
    });
  }

  let FA_FC =
    tipo_comprobante == 1 ? "FA" :
      tipo_comprobante == 3 ? "FC" :
        tipo_comprobante == 2 ? "NDA" :
          tipo_comprobante == 4 ? "NCA" :
            tipo_comprobante == 5 ? "NDC" :
              tipo_comprobante == 6 ? "NCC" : null;

  let numero_comprobante = `${padWithZeros(
    numero_comprobante_1,
    5,
  )}${padWithZeros(numero_comprobante_2, 8)}`;

  let comprobante = `${FA_FC}-${padWithZeros(
    numero_comprobante_1,
    5,
  )}-${padWithZeros(numero_comprobante_2, 8)}`;

  let is_nc_prorrateo = comprobante && (comprobante.startsWith("NCA") || comprobante.startsWith("NCC"));
  let dhNetoEIva = ingreso_egreso === "I" ? "H" : "D";
  let dhTotal = ingreso_egreso === "I" ? "D" : "H";

  if (is_nc_prorrateo) {
    dhNetoEIva = dhNetoEIva === "D" ? "H" : "D";
    dhTotal = dhTotal === "D" ? "H" : "D";
  }


  if (!arrayVehiculos?.length) {
    await transaction_asientos.rollback();
    await transaction_costos_ingresos.rollback();
    return res.send({
      status: false,
      message: "No hay vehículos seleccionados",
    });
  }
  // (NroAsiento ahora se obtiene arriba)
  // Obtengo cuentas contables de TODOS los conceptos de manera dinámica (Sin N+1)
  const idsConceptos = conceptosParseados
    .filter((c) => c.id_concepto)
    .map((c) => c.id_concepto);
  let cuentasPorConcepto = {};

  if (idsConceptos.length > 0) {
    try {
      // Hacemos UNA sola query pidiendo todos los IDs juntos en vez de hacer 3 queries separadas
      const result = await giama_renting.query(
        `SELECT id, nombre, cuenta_contable, cuenta_secundaria FROM conceptos_costos WHERE id IN (:ids)`,
        {
          type: QueryTypes.SELECT,
          replacements: { ids: idsConceptos },
        },
      );

      if (!result.length) {
        await transaction_asientos.rollback();
        await transaction_costos_ingresos.rollback();
        return res.send({
          status: false,
          message: "No se encontraron los conceptos especificados",
        });
      }

      // Guardamos en memoria (un diccionario) para acceso instantáneo (O(1)) más adelante
      result.forEach((row) => {
        cuentasPorConcepto[row.id] = {
          nombre: row.nombre,
          cuenta_contable: row.cuenta_contable,
          cuenta_secundaria: row.cuenta_secundaria,
        };
      });
    } catch (error) {
      await transaction_asientos.rollback();
      await transaction_costos_ingresos.rollback();
      return res.send({
        status: false,
        message: "Hubo un problema al buscar las cuentas contables",
      });
    }
  }
  //obtengo cuentas percepcion IIBB, IIBB CABA e IVA si hay importe

  try {
    const result = await giama_renting.query(
      `SELECT valor_str
        FROM parametros
        WHERE codigo IN ('PIBB', 'PIB2', 'PIBC', 'PIC2', 'PIVA', 'PIV2');`,
      {
        type: QueryTypes.SELECT,
      },
    );
    if (!result.length)
      throw new Error(
        "No se encontraron los codigos de parametros de percepcion",
      );
    cuenta_percepcion_IIBB = result[0]["valor_str"];
    cuenta_secundaria_percepcion_IIBB = result[1]["valor_str"];
    cuenta_percepcion_IIBB_CABA = result[2]["valor_str"];
    cuenta_secundaria_percepcion_IIBB_CABA = result[3]["valor_str"];
    cuenta_percepcion_IVA = result[4]["valor_str"];
    cuenta_secundaria_percepcion_IVA = result[5]["valor_str"];
  } catch (error) {
    await transaction_asientos.rollback();
    await transaction_costos_ingresos.rollback();
    return res.send({
      status: false,
      message: `Error al buscar parametros de percepcion ${error.message ? `: ${error.message}` : ""}`,
    });
  }
  //obtengo cuentas contables de la forma de cobro/pago para el TOTAL (si es cta cte proveedores, se usan esas en su lugar)
  if (cta_cte_proveedores == 1) {
    try {
      const result = await giama_renting.query(
        `SELECT codigo, valor_str FROM parametros WHERE codigo = "PROV" OR codigo = "PRO2"`,
        {
          type: QueryTypes.SELECT,
        },
      );
      if (!result.length)
        throw new Error("No se encontró la forma de cobro especificada");
      cuenta_forma_cobro = result[0]["valor_str"];
      cuenta_secundaria_forma_cobro = result[1]["valor_str"];
    } catch (error) {
      await transaction_asientos.rollback();
      await transaction_costos_ingresos.rollback();
      return res.send({
        status: false,
        message: `Error al buscar cuentas contables de la forma de cobro ${error.message ? `: ${error.message}` : ""}`,
      });
    }
  } else {
    try {
      const result = await giama_renting.query(
        "SELECT cuenta_contable, cuenta_secundaria FROM formas_cobro WHERE id = ?",
        {
          type: QueryTypes.SELECT,
          replacements: [id_forma_cobro],
        },
      );
      if (!result.length) {
        await transaction_asientos.rollback();
        await transaction_costos_ingresos.rollback();
        return res.send({
          status: false,
          message: "No se encontró la forma de cobro especificada",
        });
      }
      cuenta_forma_cobro = result[0]["cuenta_contable"];
      cuenta_secundaria_forma_cobro = result[0]["cuenta_secundaria"];
    } catch (error) {
      await transaction_asientos.rollback();
      await transaction_costos_ingresos.rollback();
      return res.send({
        status: false,
        message: `Error al buscar cuentas contables de la forma de cobro ${error.message ? `: ${error.message}` : ""}`,
      });
    }
  }
  //obtengo cuentas IVA
  try {
    cuentaIVA = await getParametro("IC21");
    cuentaSecundariaIVA = await getParametro("IC22");
  } catch (error) {
    console.log(error);
    await transaction_asientos.rollback();
    await transaction_costos_ingresos.rollback();
    const { body } = handleError(error, "Parámetro", acciones.get);
    return res.send(body);
  }

  //insert movimientos fijos (TOTAL e IVA)
  try {
    if (importe_iva) {
      //puede ser solo neto no gravado
      await asientoContable(
        "c_movimientos",
        NroAsiento,
        cuentaIVA,
        dhNetoEIva,
        importe_iva,
        observacion,
        transaction_asientos,
        numero_comprobante,
        fecha,
        NroAsientoSecundario,
        FA_FC,
      );
    }
    if (importe_iva) {
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario,
        cuentaSecundariaIVA,
        dhNetoEIva,
        importe_iva,
        observacion,
        transaction_asientos,
        numero_comprobante,
        fecha,
        null,
        FA_FC,
      );
    }
    if (importe_tasa_IIBB_CABA) {
      await asientoContable(
        "c_movimientos",
        NroAsiento,
        cuenta_percepcion_IIBB_CABA,
        dhNetoEIva,
        importe_tasa_IIBB_CABA,
        observacion,
        transaction_asientos,
        numero_comprobante,
        fecha,
        NroAsientoSecundario,
        FA_FC,
      );
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario,
        cuenta_secundaria_percepcion_IIBB_CABA,
        dhNetoEIva,
        importe_tasa_IIBB_CABA,
        observacion,
        transaction_asientos,
        numero_comprobante,
        fecha,
        null,
        FA_FC,
      );
    }
    if (importe_tasa_IIBB) {
      await asientoContable(
        "c_movimientos",
        NroAsiento,
        cuenta_percepcion_IIBB,
        dhNetoEIva,
        importe_tasa_IIBB,
        observacion,
        transaction_asientos,
        numero_comprobante,
        fecha,
        NroAsientoSecundario,
        FA_FC,
      );
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario,
        cuenta_secundaria_percepcion_IIBB,
        dhNetoEIva,
        importe_tasa_IIBB,
        observacion,
        transaction_asientos,
        numero_comprobante,
        fecha,
        null,
        FA_FC,
      );
    }
    if (importe_tasa_IVA) {
      await asientoContable(
        "c_movimientos",
        NroAsiento,
        cuenta_percepcion_IVA,
        dhNetoEIva,
        importe_tasa_IVA,
        observacion,
        transaction_asientos,
        numero_comprobante,
        fecha,
        NroAsientoSecundario,
        FA_FC,
      );
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario,
        cuenta_secundaria_percepcion_IVA,
        dhNetoEIva,
        importe_tasa_IVA,
        observacion,
        transaction_asientos,
        numero_comprobante,
        fecha,
        null,
        FA_FC,
      );
    }
    await asientoContable(
      "c_movimientos",
      NroAsiento,
      cuenta_forma_cobro,
      dhTotal,
      importe_total,
      observacion,
      transaction_asientos,
      numero_comprobante,
      fecha,
      NroAsientoSecundario,
      FA_FC,
    );
    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario,
      cuenta_secundaria_forma_cobro,
      dhTotal,
      importe_total,
      observacion,
      transaction_asientos,
      numero_comprobante,
      fecha,
      null,
      FA_FC,
    );
  } catch (error) {
    await transaction_asientos.rollback();
    await transaction_costos_ingresos.rollback();
    return res.send({ status: false, message: error.message });
  }
  if (cta_cte_proveedores == 1) {
    try {
      await movimientosProveedoresEgresos({
        fecha,
        cod_proveedor,
        tipo_comprobante,
        numero_comprobante_1,
        numero_comprobante_2,
        importe_total,

        // --- DINÁMICO ---
        conceptos: conceptosParseados,
        cuentasPorConcepto,

        NroAsiento,
        NroAsientoSecundario,
        usuario,
        transaction_asientos,
        tasa_IIBB_CABA,
        tasa_IIBB,
        tasa_IVA,
        importe_tasa_IIBB_CABA,
        importe_tasa_IIBB,
        importe_tasa_IVA,
      });
    } catch (error) {
      console.log(error);
      await transaction_asientos.rollback();
      await transaction_costos_ingresos.rollback();
      const { body } = handleError(
        error,
        "Movimientos proveedores",
        acciones.post,
      );
      return res.send(body);
    }
  }
  const cantidad = arrayVehiculos.length;

  for (const [index, id_vehiculo] of arrayVehiculos.entries()) {
    // 1. Buscamos el dominio del vehículo (se hace 1 vez por vehículo)
    let dominio = "SIN DOMINIO";
    try {
      let result = await giama_renting.query(
        "SELECT dominio, dominio_provisorio FROM vehiculos WHERE id = ?",
        { type: QueryTypes.SELECT, replacements: [id_vehiculo] },
      );
      if (result.length) {
        if (result[0]["dominio"]) dominio = result[0]["dominio"];
        else if (result[0]["dominio_provisorio"])
          dominio = result[0]["dominio_provisorio"];
      }
    } catch (error) {
      await transaction_asientos.rollback();
      await transaction_costos_ingresos.rollback();
      const { body } = handleError(error, "Dominios", acciones.get);
      return res.send(body);
    }

    // 2. Otros impuestos (esto era a nivel general, no por concepto)
    let otrosImpuestosDividido = importe_otros_impuestos
      ? importe_otros_impuestos / cantidad
      : 0;
    let otrosImpuestosIndividual = otrosImpuestosDividido / total_conceptos;

    // 3. Iteramos dinámicamente sobre los conceptos
    for (const concepto of conceptosValidos) {
      const datosCuenta = cuentasPorConcepto[concepto.id_concepto];
      if (!datosCuenta) continue;

      let importe_neto_total =
        parseFloat(concepto.neto_no_gravado || 0) +
        parseFloat(concepto.neto_21 || 0) +
        parseFloat(concepto.neto_10 || 0) +
        parseFloat(concepto.neto_27 || 0);

      let importe_iva_total =
        parseFloat(concepto.neto_21 || 0) * 0.21 +
        parseFloat(concepto.neto_10 || 0) * 0.105 +
        parseFloat(concepto.neto_27 || 0) * 0.27;

      let importe_total_concepto = importe_neto_total + importe_iva_total;

      // 1. LÓGICA CONTABLE (100% Intacta - No se toca)
      let netoDividido =
        Math.floor((importe_neto_total / cantidad) * 100) / 100;
      let diferencia = importe_neto_total - netoDividido * cantidad;

      // 2. NUEVA LÓGICA OPERATIVA (Costos)
      let netoOperativo =
        importe_neto_total - parseFloat(concepto.importe_excluido || 0);
      let netoOperativoDividido =
        Math.floor((netoOperativo / cantidad) * 100) / 100;
      let diferenciaOperativa =
        netoOperativo - netoOperativoDividido * cantidad;

      let ivaDividido = importe_iva_total / cantidad;
      let totalDividido = importe_total_concepto / cantidad;

      // 3. ASIGNACIÓN
      let importeAUsar = netoDividido; // Para c_movimientos
      let importeTotalAusar = totalDividido;
      let importeAUsarCostos = netoOperativoDividido; // NUEVO: Para costos_ingresos

      // Si es el último vehículo, le sumamos la diferencia de centavos
      if (index === cantidad - 1) {
        importeAUsar += diferencia;
        importeTotalAusar = importeAUsar + ivaDividido;
        importeAUsarCostos += diferenciaOperativa;
      }

      // A. ASIENTO CONTABLE
      try {
        await asientoContable(
          "c_movimientos",
          NroAsiento,
          datosCuenta.cuenta_contable,
          dhNetoEIva,
          importeAUsar,
          observacion + ` ${datosCuenta.nombre} (${dominio})`,
          transaction_asientos,
          numero_comprobante,
          fecha,
          NroAsientoSecundario,
          FA_FC,
        );

        if (datosCuenta.cuenta_secundaria) {
          await asientoContable(
            "c2_movimientos",
            NroAsientoSecundario,
            datosCuenta.cuenta_secundaria,
            dhNetoEIva,
            importeAUsar,
            observacion + ` ${datosCuenta.nombre} (${dominio})`,
            transaction_asientos,
            numero_comprobante,
            fecha,
            null,
            FA_FC,
          );
        }
      } catch (error) {
        await transaction_asientos.rollback();
        await transaction_costos_ingresos.rollback();
        const { body } = handleError(
          error,
          "registrar costo/ingreso",
          acciones.post,
        );
        return res.send(body);
      }

      // B. INSERT EN COSTOS INGRESOS
      try {
        let is_nc = comprobante && (comprobante.startsWith("NCA") || comprobante.startsWith("NCC"));
        let factor = -1;
        if (ingreso_egreso === "E" && is_nc) {
          factor = 1;
        }
        await giama_renting.query(
          `INSERT INTO costos_ingresos 
          (id_vehiculo, fecha, id_concepto, comprobante, importe_neto, importe_iva, importe_otros_impuestos,
          importe_total, observacion, nro_asiento, id_forma_cobro, nro_recibo) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
          {
            type: QueryTypes.INSERT,
            replacements: [
              id_vehiculo,
              fecha,
              concepto.id_concepto,
              comprobante,
              importeAUsarCostos * factor,
              ivaDividido * factor,
              otrosImpuestosIndividual * factor,
              importeTotalAusar * factor,
              observacion + ` (${dominio})`,
              NroAsiento,
              id_forma_cobro ? id_forma_cobro : null,
              null,
            ],
            transaction: transaction_costos_ingresos,
          },
        );
      } catch (error) {
        await transaction_asientos.rollback();
        await transaction_costos_ingresos.rollback();
        const { body } = handleError(error, "costos_ingresos", acciones.post);
        return res.send(body);
      }
    }
  }

  await transaction_costos_ingresos.commit();
  await transaction_asientos.commit();
  //registro en costos_ingresos
  return res.send({
    status: true,
    message: "Prorrateo realizado correctamente",
  });
};

const insertIngreso = async (data) => {
  const {
    cuenta_contable,
    cuenta_secundaria,
    genera_factura,
    debe_ingreso,
    dominio, //en vez de id vehiculo
    fecha_deuda,
    CUIT, //en vez de id cliente
    observacion,
    usuario,
    id_concepto,
    importe_neto,
    importe_iva,
    importe_total,
    transaction_costos_ingresos,
    transaction_asientos,
  } = data;
  let id_vehiculo;
  let id_cliente;
  let nombre_completo_cliente;
  let NroAsiento;
  let NroAsientoSecundario;
  //buscar id del cliente
  try {
    const result = await giama_renting.query(
      "SELECT id, nro_documento, nombre, apellido, razon_social, no_es_chofer FROM clientes WHERE CUIT = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [CUIT],
      },
    );
    if (result[0]["id"]) {
      id_cliente = result[0]["id"];
    }
    if (result[0]["nombre"] && result[0]["apellido"]) {
      nombre_completo_cliente = `${result[0]["nombre"]} ${result[0]["apellido"]}`;
    } else if (result[0]["razon_social"]) {
      nombre_completo_cliente = `${result[0]["razon_social"]}`;
    } else {
      nombre_completo_cliente = "SIN NOMBRE";
    }
  } catch (error) {
    console.log(error);
    throw new Error(`Error al buscar id del cliente (CUIT: ${CUIT})`);
  }
  //busco el id del vehiculo
  try {
    const result = await giama_renting.query(
      "SELECT  id FROM vehiculos WHERE dominio = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [dominio],
      },
    );

    if (result[0]["id"]) {
      id_vehiculo = result[0]["id"];
    }
  } catch (error) {
    console.log(error);
    throw new Error(`Error al buscar id del vehiculo (dominio: ${dominio})`);
  }
  try {
    NroAsiento = await getNumeroAsiento();
    NroAsientoSecundario = await getNumeroAsientoSecundario();
  } catch (error) {
    console.log(error);
    throw new Error("Error al generar número de asiento");
  }
};

export const postIngresosMasivos = async (req, res) => {
  try {
    if (!req.file) {
      return res.send({
        status: false,
        message: "Debe subir un archivo Excel",
      });
    }
    const usuario = req.body.usuario; // viene del formData del front

    // leer excel
    const workbook = xlsx.read(req.file.buffer, { type: "buffer" });
    const sheetName = workbook.SheetNames[0];
    const data = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName], {
      raw: false, // fuerza conversión automática de fechas
      dateNF: "yyyy-mm-dd", // formato de salida
    });
    function normalizeDate(dmy) {
      const [dia, mes, anio] = dmy.split("/");
      return `${anio}-${mes.padStart(2, "0")}-${dia.padStart(2, "0")}`;
    }
    const transaction_1 = await giama_renting.transaction();
    const transaction_2 = await pa7_giama_renting.transaction();
    // recorrer filas y llamar a insertVehiculo
    for (let row of data) {
      const vehiculo = {
        modelo: row.modelo,
        nro_chasis: row.nro_chasis,
        fecha_ingreso: normalizeDate(row.fecha_ingreso),
        nro_motor: row.nro_motor,
        kilometros: row.km_iniciales,
        costo: row.precio_inicial,
        color: row.color,
        sucursal: row.sucursal,
        numero_comprobante_1: row.punto_de_venta,
        numero_comprobante_2: row.nro_comprobante,
        proveedor_vehiculo: row.proveedor_vehiculo,
        meses_amortizacion_masiva: row.meses_amortizacion,
        transaction_1: transaction_1,
        transaction_2: transaction_2,
        importacion_masiva: true,
        usuario,
      };
      const result = await insertVehiculo({ body: vehiculo });

      if (!result.status) {
        return res.send({
          status: false,
          message: `Error al insertar vehículo: ${result.message}`,
        });
      }
    }
    transaction_1.commit();
    transaction_2.commit();
    return res.send({
      status: true,
      message: `${data.length} vehículos cargados correctamente`,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).send({
      status: false,
      message: "Error al procesar archivo",
    });
  }
};

export async function registrarIngresoMasivoConsolidado({
  id_cliente,
  es_empresa,
  detalles, // Array of { patente, id_vehiculo, importe, observacion }
  fecha_deuda,
  usuario,
  transaction_costos_ingresos,
  transaction_asientos,
}) {
  try {
    let NroAsiento_deuda = null;
    let NroAsientoSecundario_deuda = null;
    let nro_factura = null;

    const [clienteResult] = await giama_renting.query(
      `SELECT c.id, c.nombre, c.apellido, c.nro_documento, c.razon_social 
       FROM clientes c WHERE c.id = :id_cliente LIMIT 1`,
      {
        replacements: { id_cliente },
        type: QueryTypes.SELECT,
        transaction: transaction_costos_ingresos,
      }
    );

    if (!clienteResult) throw new Error("Cliente no encontrado en giama_renting");

    const nombre_completo_cliente = clienteResult.razon_social || `${clienteResult.nombre} ${clienteResult.apellido}`;
    const CUIT = clienteResult.nro_documento;
    const id_concepto = es_empresa ? 74 : 61; // Telepase

    const [conceptoResult] = await giama_renting.query(
      `SELECT nombre, cuenta_contable, cuenta_secundaria FROM conceptos_costos WHERE id = :id_concepto LIMIT 1`,
      {
        replacements: { id_concepto },
        type: QueryTypes.SELECT,
        transaction: transaction_costos_ingresos,
      }
    );

    if (!conceptoResult) throw new Error("Concepto no encontrado");
    const cuenta_concepto = conceptoResult.cuenta_contable;
    const cuenta_secundaria_concepto = conceptoResult.cuenta_secundaria;

    const cuentaIVA = await getParametro("IV21");

    const itemsArray = detalles.map(d => {
      const netoDetalle = parseFloat((parseFloat(d.importe) / 1.21).toFixed(2));
      return {
        descripcion: d.observacion,
        cantidad: 1,
        precioUnitario: netoDetalle,
        porcentaje: 21,
        subtotal: netoDetalle
      };
    });

    const importe_total = detalles.reduce((sum, d) => sum + parseFloat(d.importe), 0);
    const sumaNetosDetalles = itemsArray.reduce((sum, item) => sum + item.subtotal, 0);
    const importe_neto = parseFloat(sumaNetosDetalles.toFixed(2));
    const importe_iva = parseFloat((importe_total - importe_neto).toFixed(2));

    NroAsiento_deuda = await getNumeroAsiento(transaction_asientos);
    NroAsientoSecundario_deuda = await getNumeroAsientoSecundario(transaction_asientos);

    const detalle_factura_general = `Telepases - ${detalles.length} vehículos`;
    nro_factura = await insertFactura(
      id_cliente,
      importe_neto,
      importe_iva,
      importe_total,
      usuario,
      NroAsiento_deuda,
      NroAsientoSecundario_deuda,
      detalle_factura_general,
      transaction_costos_ingresos,
      transaction_asientos,
      fecha_deuda,
      itemsArray
    );

    const cuenta_deudores = 110310;
    const cuenta_sec_deudores = null;

    const observacion_asiento_general = `Telepases (${detalles.length} vehículos) Nombre: ${nombre_completo_cliente} CUIT/CUIL: ${CUIT} FACTURA: ${nro_factura}`;

    await asientoContable(
      "c_movimientos",
      NroAsiento_deuda,
      cuenta_deudores,
      'D',
      importe_total,
      observacion_asiento_general,
      transaction_asientos,
      nro_factura,
      fecha_deuda,
      NroAsientoSecundario_deuda,
      "FA"
    );

    for (const d of detalles) {
      const netoDetalle = parseFloat((parseFloat(d.importe) / 1.21).toFixed(2));
      const ivaDetalle = parseFloat((parseFloat(d.importe) - netoDetalle).toFixed(2));
      
      const obs_haber = `Telepase ${d.patente} Nombre: ${nombre_completo_cliente} CUIT/CUIL: ${CUIT} FACTURA: ${nro_factura}`;
      await asientoContable(
        "c_movimientos",
        NroAsiento_deuda,
        cuenta_concepto,
        'H',
        netoDetalle,
        obs_haber,
        transaction_asientos,
        nro_factura,
        fecha_deuda,
        NroAsientoSecundario_deuda,
        "FA"
      );

      await giama_renting.query(
        `INSERT INTO costos_ingresos 
            (id_vehiculo, fecha, id_concepto, comprobante, importe_neto, importe_iva, importe_otros_impuestos,
            importe_total, observacion, nro_asiento, id_forma_cobro, id_cliente, nro_recibo, id_factura_pa6) 
            VALUES (:id_vehiculo, :fecha_deuda, :id_concepto, null, :importe_neto, :importe_iva, null, 
            :importe_total, :observacion, :NroAsiento_deuda, null, :id_cliente, null, :nro_factura)`,
        {
          replacements: {
            id_vehiculo: d.id_vehiculo,
            fecha_deuda,
            id_concepto,
            importe_neto: netoDetalle,
            importe_iva: ivaDetalle,
            importe_total: d.importe,
            observacion: d.observacion,
            NroAsiento_deuda,
            id_cliente,
            nro_factura
          },
          type: QueryTypes.INSERT,
          transaction: transaction_costos_ingresos,
        }
      );
    }

    if (importe_iva > 0) {
      await asientoContable(
        "c_movimientos",
        NroAsiento_deuda,
        cuentaIVA,
        'H',
        importe_iva,
        observacion_asiento_general,
        transaction_asientos,
        nro_factura,
        fecha_deuda,
        NroAsientoSecundario_deuda,
        "FA"
      );
    }

    return { nro_factura };
  } catch (error) {
    console.error("Error en registrarIngresoMasivoConsolidado:", error);
    throw error;
  }
};

export const getDetalleAnulacionEgreso = async (req, res) => {
  const { id } = req.params;
  try {
    const registro = await giama_renting.query(
      `SELECT ci.*, cc.nombre AS concepto_nombre, cc.ingreso_egreso,
              v.dominio, v.dominio_provisorio
       FROM costos_ingresos ci
       JOIN conceptos_costos cc ON ci.id_concepto = cc.id
       LEFT JOIN vehiculos v ON ci.id_vehiculo = v.id
       WHERE ci.id = ?`,
      {
        type: QueryTypes.SELECT,
        replacements: [id],
      }
    );

    if (!registro.length) {
      return res.send({ status: false, message: "No se encontró el registro de egreso" });
    }

    const egreso = registro[0];
    if (egreso.anulado === 1) {
      return res.send({ status: false, message: "Este egreso ya se encuentra anulado" });
    }
    if (egreso.ingreso_egreso !== "E") {
      return res.send({ status: false, message: "El registro seleccionado no corresponde a un egreso" });
    }

    let vehiculosAsociados = [];
    if (egreso.nro_asiento) {
      vehiculosAsociados = await giama_renting.query(
        `SELECT ci.id_vehiculo, v.dominio, v.dominio_provisorio, SUM(ci.importe_total) AS importe_total
         FROM costos_ingresos ci
         LEFT JOIN vehiculos v ON ci.id_vehiculo = v.id
         WHERE ci.nro_asiento = ? AND ci.anulado = 0
         GROUP BY ci.id_vehiculo, v.dominio, v.dominio_provisorio`,
        {
          type: QueryTypes.SELECT,
          replacements: [egreso.nro_asiento],
        }
      );
    } else {
      vehiculosAsociados = [{
        id_vehiculo: egreso.id_vehiculo,
        dominio: egreso.dominio,
        dominio_provisorio: egreso.dominio_provisorio,
        importe_total: egreso.importe_total,
      }];
    }

    const cantidadVehiculosUnicos = vehiculosAsociados.length;

    // Verificar si tiene comprobante de proveedor en PA6 y si tiene OPR/ODP aplicada
    let tieneOPR = false;
    let oprInfo = null;
    const nroCompClean = egreso.comprobante ? egreso.comprobante.replace(/^[A-Za-z]+-/, "").replace(/-/g, "") : null;

    if (egreso.nro_asiento) {
      const rel = await pa7_giama_renting.query(
        `SELECT rel.IdMovProveedor 
         FROM c_movprovrelaasiento rel
         JOIN c_movprov mp ON rel.IdMovProveedor = mp.IdMovProv
         WHERE rel.NroAsiento1 = :nroAsiento
           ${nroCompClean ? `AND (mp.NroComprobante = :nroCompClean OR mp.NroComprobante LIKE CONCAT('%', :nroCompClean, '%'))` : ''}
         ORDER BY rel.id DESC
         LIMIT 1`,
        {
          type: QueryTypes.SELECT,
          replacements: { nroAsiento: egreso.nro_asiento, nroCompClean },
        }
      );
      if (rel.length > 0) {
        const idMovProv = rel[0].IdMovProveedor;
        // Verificar orden de pago en c_odp_movprov o en c_movprovctacte
        const odp = await pa7_giama_renting.query(
          `SELECT o.IdODP, c.NroComprobante, c.Importe 
           FROM c_odp_movprov o
           JOIN c_movprovctacte c ON o.IdMovProvCtaCte = c.IdMovProvCtaCte
           WHERE (o.IdMovProv = :idMovProv OR c.IdComprobante = :idMovProv OR c.IdAplicacion = :idMovProv)
             AND (o.Anulado = 0 OR o.Anulado IS NULL)
           LIMIT 1`,
          {
            type: QueryTypes.SELECT,
            replacements: { idMovProv },
          }
        );
        if (odp.length > 0) {
          tieneOPR = true;
          oprInfo = odp[0];
        }
      }
    }

    return res.send({
      status: true,
      egreso,
      es_prorrateado: cantidadVehiculosUnicos > 1,
      cantidad_vehiculos: cantidadVehiculosUnicos,
      vehiculos: vehiculosAsociados,
      tiene_opr: tieneOPR,
      opr_info: oprInfo,
    });
  } catch (error) {
    console.error("Error en getDetalleAnulacionEgreso:", error);
    const { body } = handleError(error, "Detalle anulación egreso", acciones.get);
    return res.send(body);
  }
};

export const anularEgresoProrrateado = async (req, res) => {
  const { id_costo_ingreso, motivo } = req.body;

  if (!id_costo_ingreso) {
    return res.send({ status: false, message: "Se requiere el ID del costo a anular" });
  }

  if (!motivo || !motivo.trim()) {
    return res.send({ status: false, message: "Debe ingresar un motivo para la anulación" });
  }

  try {
    // 1. Buscar registro original
    const rows = await giama_renting.query(
      `SELECT ci.*, cc.ingreso_egreso
       FROM costos_ingresos ci
       JOIN conceptos_costos cc ON ci.id_concepto = cc.id
       WHERE ci.id = ?`,
      {
        type: QueryTypes.SELECT,
        replacements: [id_costo_ingreso],
      }
    );

    if (!rows.length) {
      return res.send({ status: false, message: "No se encontró el registro a anular" });
    }

    const egreso = rows[0];
    if (egreso.anulado === 1) {
      return res.send({ status: false, message: "El egreso ya se encuentra anulado" });
    }
    if (egreso.ingreso_egreso !== "E") {
      return res.send({ status: false, message: "El registro seleccionado no corresponde a un egreso" });
    }

    const nro_asiento_original = egreso.nro_asiento;
    const comprobante = egreso.comprobante;

    // Buscar todos los costos vinculados al mismo asiento
    let registrosAsociados = [egreso];
    if (nro_asiento_original) {
      registrosAsociados = await giama_renting.query(
        `SELECT * FROM costos_ingresos WHERE nro_asiento = ? AND anulado = 0`,
        {
          type: QueryTypes.SELECT,
          replacements: [nro_asiento_original],
        }
      );
    }

    const cantidadVehiculos = new Set(registrosAsociados.map((r) => r.id_vehiculo)).size;
    const esProrrateado = cantidadVehiculos > 1;
    const etiquetaEgreso = esProrrateado ? "egreso prorrateado" : "egreso";

    // 2. Verificar en PA6 si hay Orden de Pago (ODP/OPR) aplicada
    let idMovProveedor = null;
    const nroCompClean = comprobante ? comprobante.replace(/^[A-Za-z]+-/, "").replace(/-/g, "") : null;

    if (nro_asiento_original) {
      const rel = await pa7_giama_renting.query(
        `SELECT rel.IdMovProveedor 
         FROM c_movprovrelaasiento rel
         JOIN c_movprov mp ON rel.IdMovProveedor = mp.IdMovProv
         WHERE rel.NroAsiento1 = :nroAsiento
           ${nroCompClean ? `AND (mp.NroComprobante = :nroCompClean OR mp.NroComprobante LIKE CONCAT('%', :nroCompClean, '%'))` : ''}
         ORDER BY rel.id DESC
         LIMIT 1`,
        {
          type: QueryTypes.SELECT,
          replacements: { nroAsiento: nro_asiento_original, nroCompClean },
        }
      );
      if (rel.length > 0) {
        idMovProveedor = rel[0].IdMovProveedor;
        const odp = await pa7_giama_renting.query(
          `SELECT o.IdODP, c.NroComprobante 
           FROM c_odp_movprov o
           JOIN c_movprovctacte c ON o.IdMovProvCtaCte = c.IdMovProvCtaCte
           WHERE (o.IdMovProv = :idMovProv OR c.IdComprobante = :idMovProv OR c.IdAplicacion = :idMovProv)
             AND (o.Anulado = 0 OR o.Anulado IS NULL)
           LIMIT 1`,
          {
            type: QueryTypes.SELECT,
            replacements: { idMovProv: idMovProveedor },
          }
        );
        if (odp.length > 0) {
          return res.send({
            status: false,
            message: `No se puede anular porque tiene una Orden de Pago (ODP N° ${odp[0].IdODP || odp[0].NroComprobante}) activa en PA6. Debe anular la orden de pago primero.`,
          });
        }
      }
    }

    // Obtener números de contra-asiento FUERA de transaction_pa7 (los SPs del numerador hacen COMMIT implícito)
    let NroAsiento_nuevo = null;
    let NroAsientoSecundario_nuevo = null;
    let asientoSecundarioOrig = null;

    if (nro_asiento_original) {
      const [usoAsiento] = await pa7_giama_renting.query(
        `SELECT COUNT(DISTINCT DATE(Fecha)) AS fechas
         FROM c_movimientos WHERE NroAsiento = ?`,
        {
          type: QueryTypes.SELECT,
          replacements: [nro_asiento_original],
        }
      );
      if (Number(usoAsiento?.fechas) > 1) {
        return res.send({
          status: false,
          message: `El asiento ${nro_asiento_original} está compartido con otros movimientos en contabilidad; no se puede anular automáticamente.`,
        });
      }

      const asientoOrig = await pa7_giama_renting.query(
        `SELECT AsientoSecundario FROM c_movimientos WHERE NroAsiento = ? AND AsientoSecundario IS NOT NULL LIMIT 1`,
        {
          type: QueryTypes.SELECT,
          replacements: [nro_asiento_original],
        }
      );
      asientoSecundarioOrig = asientoOrig.length ? asientoOrig[0].AsientoSecundario : null;
      NroAsiento_nuevo = await getNumeroAsiento();
      const [usadoC1] = await pa7_giama_renting.query(
        `SELECT 1 AS usado FROM c_movimientos WHERE NroAsiento = ? LIMIT 1`,
        {
          type: QueryTypes.SELECT,
          replacements: [NroAsiento_nuevo],
        }
      );
      if (usadoC1) {
        return res.send({
          status: false,
          message: `El numerador de asientos (NUMA) entregó el número ${NroAsiento_nuevo}, que ya está usado en c_movimientos. Actualice el numerador antes de anular.`,
        });
      }

      if (asientoSecundarioOrig) {
        NroAsientoSecundario_nuevo = await getNumeroAsientoSecundario();
      }
    }

    // 3. Iniciar transacciones
    const transaction_giama = await giama_renting.transaction();
    const transaction_pa7 = await pa7_giama_renting.transaction();

    try {
      const fechaHoy = getTodayDate();

      // A. Revertir contabilidad en PA6 si hay asiento original
      if (nro_asiento_original) {
        const nro_comprobante_asd = padWithZeros(`${NroAsiento_nuevo}`, 13);

        // Contra-asiento en c_movimientos
        await pa7_giama_renting.query(
          `INSERT INTO c_movimientos (
            Fecha, NroAsiento, Cuenta, DH, Importe, Concepto, TipoComprobante, NroComprobante, AsientoSecundario
          )
          SELECT
            :fechaHoy AS Fecha,
            :NroAsiento_nuevo AS NroAsiento,
            Cuenta,
            CASE WHEN DH = 'D' THEN 'H' ELSE 'D' END AS DH,
            Importe,
            CONCAT('Anulación de ', :etiquetaEgreso, ' asiento ', :nro_asiento_original) AS Concepto,
            'ASD' AS TipoComprobante,
            :nro_comprobante_asd AS NroComprobante,
            :NroAsientoSecundario_nuevo AS AsientoSecundario
          FROM c_movimientos
          WHERE NroAsiento = :nro_asiento_original`,
          {
            type: QueryTypes.INSERT,
            replacements: {
              fechaHoy,
              NroAsiento_nuevo,
              etiquetaEgreso,
              nro_asiento_original,
              nro_comprobante_asd,
              NroAsientoSecundario_nuevo,
            },
            transaction: transaction_pa7,
          }
        );

        // Contra-asiento en c2_movimientos
        if (asientoSecundarioOrig) {
          await pa7_giama_renting.query(
            `INSERT INTO c2_movimientos (
              Fecha, NroAsiento, Cuenta, DH, Importe, Concepto, TipoComprobante, NroComprobante
            )
            SELECT
              :fechaHoy AS Fecha,
              :NroAsientoSecundario_nuevo AS NroAsiento,
              Cuenta,
              CASE WHEN DH = 'D' THEN 'H' ELSE 'D' END AS DH,
              Importe,
              CONCAT('Anulación de ', :etiquetaEgreso, ' asiento ', :nro_asiento_original) AS Concepto,
              'ASD' AS TipoComprobante,
              :nro_comprobante_asd AS NroComprobante
            FROM c2_movimientos
            WHERE NroAsiento = :asientoSecundarioOrig`,
            {
              type: QueryTypes.INSERT,
              replacements: {
                fechaHoy,
                NroAsientoSecundario_nuevo,
                etiquetaEgreso,
                nro_asiento_original,
                nro_comprobante_asd,
                asientoSecundarioOrig,
              },
              transaction: transaction_pa7,
            }
          );
        }
      }

      // B. Revertir proveedor en PA6 (si existía c_movprov)
      if (idMovProveedor) {
        // Obtener datos clave de la factura para borrar de forma segura en c2_movprov y c_movprovctacte
        const datosFactura = await pa7_giama_renting.query(
          `SELECT Proveedor, TipoComprobante, NroComprobante FROM c_movprov WHERE IdMovProv = ? LIMIT 1`,
          {
            type: QueryTypes.SELECT,
            replacements: [idMovProveedor],
            transaction: transaction_pa7,
          }
        );

        const codProveedor = datosFactura.length ? datosFactura[0].Proveedor : null;
        const tipoCompFactura = datosFactura.length ? datosFactura[0].TipoComprobante : null;
        const nroCompFactura = datosFactura.length ? datosFactura[0].NroComprobante : null;

        // Borrar cuenta corriente asegurando proveedor y comprobantes de factura/nota
        if (codProveedor) {
          await pa7_giama_renting.query(
            `DELETE FROM c_movprovctacte 
             WHERE IdProveedor = :codProveedor 
               AND (IdComprobante = :idMovProveedor OR IdAplicacion = :idMovProveedor)
               AND DenomComprobante IN ('FPA', 'FPC', 'CPA', 'CPC', 'DPA', 'DPC')`,
            {
              type: QueryTypes.DELETE,
              replacements: { codProveedor, idMovProveedor },
              transaction: transaction_pa7,
            }
          );
        } else {
          await pa7_giama_renting.query(
            `DELETE FROM c_movprovctacte 
             WHERE (IdComprobante = ? OR IdAplicacion = ?)
               AND DenomComprobante IN ('FPA', 'FPC', 'CPA', 'CPC', 'DPA', 'DPC')`,
            {
              type: QueryTypes.DELETE,
              replacements: [idMovProveedor, idMovProveedor],
              transaction: transaction_pa7,
            }
          );
        }

        await pa7_giama_renting.query(
          `DELETE FROM c_movprovdetalles WHERE IdMovProveedor = ?`,
          {
            type: QueryTypes.DELETE,
            replacements: [idMovProveedor],
            transaction: transaction_pa7,
          }
        );
        await pa7_giama_renting.query(
          `DELETE FROM c_movprovrelaasiento WHERE IdMovProveedor = ?`,
          {
            type: QueryTypes.DELETE,
            replacements: [idMovProveedor],
            transaction: transaction_pa7,
          }
        );
        await pa7_giama_renting.query(
          `DELETE FROM c_movprov WHERE IdMovProv = ?`,
          {
            type: QueryTypes.DELETE,
            replacements: [idMovProveedor],
            transaction: transaction_pa7,
          }
        );

        // En c2_movprov NO borrar por IdMovProv (tienen autoincrementales independientes)
        if (codProveedor && tipoCompFactura && nroCompFactura) {
          await pa7_giama_renting.query(
            `DELETE FROM c2_movprov 
             WHERE Proveedor = :codProveedor 
               AND TipoComprobante = :tipoCompFactura 
               AND NroComprobante = :nroCompFactura`,
            {
              type: QueryTypes.DELETE,
              replacements: { codProveedor, tipoCompFactura, nroCompFactura },
              transaction: transaction_pa7,
            }
          );
        }
      }

      // C. Revertir en giama_renting (costos_ingresos)
      if (nro_asiento_original) {
        await giama_renting.query(
          `UPDATE costos_ingresos SET anulado = 1, fecha_anulacion = ? WHERE nro_asiento = ? AND anulado = 0`,
          {
            type: QueryTypes.UPDATE,
            replacements: [fechaHoy, nro_asiento_original],
            transaction: transaction_giama,
          }
        );
      } else {
        await giama_renting.query(
          `UPDATE costos_ingresos SET anulado = 1, fecha_anulacion = ? WHERE id = ?`,
          {
            type: QueryTypes.UPDATE,
            replacements: [fechaHoy, id_costo_ingreso],
            transaction: transaction_giama,
          }
        );
      }

      // D. Registrar auditoría en historial_anulaciones
      await registrarAnulacion({
        tipo: "costo_egreso",
        id_registro: id_costo_ingreso,
        id_movimiento: idMovProveedor || null,
        nro_asiento_anulacion: NroAsiento_nuevo || null,
        concepto: `Anulación ${etiquetaEgreso} comprobante ${comprobante || "S/C"} (asiento ${nro_asiento_original || "S/A"}) en ${cantidadVehiculos} vehículo(s)`,
        motivo,
        req,
        transaction: transaction_giama,
      });

      await transaction_pa7.commit();
      await transaction_giama.commit();

      return res.send({
        status: true,
        message: `${esProrrateado ? "Egreso prorrateado" : "Egreso"} anulado con éxito en ${cantidadVehiculos === 1 ? "el vehículo asociado" : `los ${cantidadVehiculos} vehículos asociados`}.`,
        cantidad_afectados: cantidadVehiculos,
        nro_asiento_anulacion: NroAsiento_nuevo,
      });
    } catch (errInner) {
      await transaction_pa7.rollback();
      await transaction_giama.rollback();
      throw errInner;
    }
  } catch (error) {
    console.error("Error al anular egreso prorrateado:", error);
    const { body } = handleError(error, "Anulación de egreso", acciones.post);
    return res.send(body);
  }
};
