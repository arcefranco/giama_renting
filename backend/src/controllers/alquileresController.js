import { QueryTypes } from "sequelize";
import { giama_renting, pa7_giama_renting } from "../../helpers/connection.js";
import { getTodayDate } from "../../helpers/getTodayDate.js";
import { padWithZeros } from "../../helpers/padWithZeros.js";
import { esAnteriorAHoy } from "../../helpers/esAnteriorAHoy.js";
import {
  formatearFechaISO,
  formatearFechaISOText,
} from "../../helpers/formatearFechaISO.js";
import { addDays, subDays, parseISO } from "date-fns";
import { asientoContable } from "../../helpers/asientoContable.js";
import { getParametro } from "../../helpers/getParametro.js";
import {
  getNumeroAsiento,
  getNumeroAsientoSecundario,
} from "../../helpers/getNumeroAsiento.js";
import { verificarCliente } from "../../helpers/verificarCliente.js";
import { handleError, acciones } from "../../helpers/handleError.js";
import { validateArray } from "../../helpers/handleError.js";
import { verificarCamposObligatorios } from "../../helpers/verificarCampoObligatorio.js";
import { insertRecibo } from "../../helpers/insertRecibo.js";
import { verificarEstadoVehiculo } from "../../helpers/verificarEstadoVehiculo.js";
import { insertFactura } from "../../helpers/insertFactura.js";
import { getYesterdayDate } from "../../helpers/getTodayDate.js";
import { addOneDay } from "../../helpers/addOneDay.js";
import { insertPago } from "../../helpers/insertPago.js";
import { mapCuentaPorEmpresaYConcepto } from "../../helpers/mapCuentaPorEmpresaYConcepto.js";
import {
  getCuentaContableFormaCobro,
  getCuentaSecundariaFormaCobro,
} from "../../helpers/getCuentaContableFormaCobro.js";

const insertAlquiler = async (body) => {
  const {
    id_vehiculo,
    id_cliente,
    fecha_desde_alquiler,
    fecha_hasta_alquiler,
    importe_neto,
    importe_iva,
    importe_total,
    NroAsiento,
    observacion,
    id_contrato,
    transaction,
    id_factura_pa6,
    fecha_alquiler,
  } = body;
  try {
    await giama_renting.query(
      `INSERT INTO alquileres 
    (id_vehiculo,
    id_cliente,
    fecha_desde,
    fecha_hasta,
    importe_neto,
    importe_iva,
    importe_total,
    nro_asiento,
    observacion,
    id_contrato,
    fecha_alquiler,
    id_factura_pa6) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      {
        type: QueryTypes.INSERT,
        replacements: [
          id_vehiculo,
          id_cliente,
          fecha_desde_alquiler,
          fecha_hasta_alquiler,
          importe_neto,
          importe_iva,
          importe_total,
          NroAsiento,
          observacion ? observacion : "",
          id_contrato,
          fecha_alquiler,
          id_factura_pa6,
        ],
        transaction: transaction,
      },
    );
    return true;
  } catch (error) {
    console.log(error);
    throw new Error(
      `Error al insertar alquiler${error.message ? `${" :"}${error.message}` : ""
      }`,
    );
  }
};

export const getFormasCobro = async (req, res) => {
  try {
    const resultado = await giama_renting.query("SELECT * FROM formas_cobro", {
      type: QueryTypes.SELECT,
    });
    return res.send(resultado);
  } catch (error) {
    const { body } = handleError(error, "Formas de cobro", acciones.get);
    return res.send(body);
  }
};

export const postFormaCobro = async (req, res) => {
  const { nombre, cuenta_contable, cuenta_secundaria } = req.body;
  try {
    await giama_renting.query(
      "INSERT INTO formas_cobro (nombre, cuenta_contable, cuenta_secundaria) VALUES (?,?,?)",
      {
        replacements: [nombre, cuenta_contable, cuenta_secundaria],
        type: QueryTypes.INSERT,
      },
    );
    return res.send({
      status: true,
      message: "Forma de cobro insertada correctamente!",
    });
  } catch (error) {
    const { body } = handleError(error, "Formas de cobro", acciones.post);
    return res.send(body);
  }
};

export const getAlquileresByIdVehiculo = async (req, res) => {
  const { id } = req.body;
  if (!id)
    return res.send({
      statuts: false,
      message: "No se encontró el id del vehículo",
    });
  try {
    const result = await giama_renting.query(
      "SELECT * FROM alquileres WHERE id_vehiculo = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id],
      },
    );
    return res.send(result);
  } catch (error) {
    const { body } = handleError(
      error,
      "Alquileres del vehículo",
      acciones.get,
    );
    return res.send(body);
  }
};

export const getContratosByIdVehiculo = async (req, res) => {
  const { id } = req.body;
  if (!id)
    return res.send({
      statuts: false,
      message: "No se encontró el id del vehículo",
    });
  try {
    const result = await giama_renting.query(
      `SELECT * 
      FROM contratos_alquiler 
      WHERE id_vehiculo = ?`,
      {
        type: QueryTypes.SELECT,
        replacements: [id],
      },
    );
    return res.send(result);
  } catch (error) {
    const { body } = handleError(error, "Contratos del vehículo", acciones.get);
    return res.send(body);
  }
};

export const getContratosByIdCliente = async (req, res) => {
  const { id } = req.body;
  if (!id)
    return res.send({
      statuts: false,
      message: "No se encontró el id del vehículo",
    });
  try {
    const result = await giama_renting.query(
      `SELECT * 
      FROM contratos_alquiler 
      WHERE id_cliente = ? 
      AND fecha_hasta >= CURDATE();`,
      {
        type: QueryTypes.SELECT,
        replacements: [id],
      },
    );
    return res.send(result);
  } catch (error) {
    const { body } = handleError(error, "Contratos del vehículo", acciones.get);
    return res.send(body);
  }
};

export const getContratosAVencer = async (req, res) => {
  let result;
  try {
    result = await giama_renting.query(
      `SELECT 
      c.*, 
      (
        DATEDIFF(c.fecha_hasta, c.fecha_desde) 
        - IFNULL((
            SELECT SUM(DATEDIFF(alq.fecha_hasta, alq.fecha_desde))
            FROM alquileres alq
            WHERE alq.id_contrato = c.id
          ), 0)
      ) AS dias_pendientes,
      a.id AS ultimo_alquiler_id,
      a.fecha_desde AS ultima_fecha_desde,
      a.fecha_hasta AS ultima_fecha_hasta
    FROM contratos_alquiler c
    LEFT JOIN alquileres a 
      ON a.id = (
        SELECT MAX(id)
        FROM alquileres
        WHERE alquileres.id_contrato = c.id
      )
        WHERE (a.fecha_hasta < c.fecha_hasta OR a.id IS NULL)
        AND DATEDIFF(c.fecha_hasta, CURDATE()) BETWEEN 0 AND 7
        ORDER BY a.id;`,
      { type: QueryTypes.SELECT },
    );

    return res.send(result);
  } catch (error) {
    const { body } = handleError(error, "Contratos", acciones.get);
    return res.send(body);
  }
};

export const getAlquilerByIdContrato = async (req, res) => {
  const { id } = req.body;
  if (!id)
    return res.send({
      statuts: false,
      message: "No se encontró el id del alquiler",
    });
  try {
    const result = await giama_renting.query(
      `SELECT 
        a.*, 
        r.anulado
      FROM alquileres a
      LEFT JOIN recibos r ON a.nro_recibo = r.id
      WHERE a.id_contrato = ?`,
      {
        type: QueryTypes.SELECT,
        replacements: [id],
      },
    );
    return res.send(result);
  } catch (error) {
    const { body } = handleError(
      error,
      "Alquileres del contrato",
      acciones.get,
    );
    return res.send(body);
  }
};

export const getAlquileres = async (req, res) => {
  const { fecha_desde, fecha_hasta } = req.body;
  if (!fecha_desde || !fecha_hasta) {
    try {
      const result = await giama_renting.query(
        `SELECT *
    FROM alquileres
`,
        {
          type: QueryTypes.SELECT,
        },
      );
      return res.send(result);
    } catch (error) {
      const { body } = handleError(error, "Alquileres", acciones.get);
      return res.send(body);
    }
  }
  if (fecha_desde && fecha_hasta) {
    try {
      const result = await giama_renting.query(
        `SELECT 
      *
      FROM alquileres 
      WHERE fecha_desde >= ?
      AND fecha_hasta <= ?`,
        {
          type: QueryTypes.SELECT,
          replacements: [fecha_desde, fecha_hasta],
        },
      );
      return res.send(result);
    } catch (error) {
      const { body } = handleError(error, "Alquileres", acciones.get);
      return res.send(body);
    }
  }
};

export const getContratos = async (req, res) => {
  const { vigentes } = req.body || {};

  const baseQuery = `
    SELECT 
      c.*, 
      (
        DATEDIFF(c.fecha_hasta, c.fecha_desde) 
        - IFNULL((
            SELECT SUM(DATEDIFF(alq.fecha_hasta, alq.fecha_desde))
            FROM alquileres alq
            WHERE alq.id_contrato = c.id
          ), 0)
      ) AS dias_pendientes,
      a.id AS ultimo_alquiler_id,
      a.fecha_desde AS ultima_fecha_desde,
      a.fecha_hasta AS ultima_fecha_hasta
    FROM contratos_alquiler c
    LEFT JOIN alquileres a 
      ON a.id = (
        SELECT MAX(id)
        FROM alquileres
        WHERE alquileres.id_contrato = c.id
      )
  `;

  try {
    let result;

    if (vigentes) {
      result = await giama_renting.query(
        baseQuery +
        `
        WHERE (a.fecha_hasta <= c.fecha_hasta OR a.id IS NULL)
        ORDER BY a.id;`,
        { type: QueryTypes.SELECT },
      );
    } else {
      result = await giama_renting.query(
        baseQuery +
        `
        ORDER BY c.id;`,
        { type: QueryTypes.SELECT },
      );
    }

    return res.send(result);
  } catch (error) {
    const { body } = handleError(error, "Contratos", acciones.get);
    return res.send(body);
  }
};

export const getContratoById = async (req, res) => {
  const { id } = req.body;
  if (!id)
    return res.send({
      status: false,
      message: "No se encontró el id del contrato",
    });
  try {
    const result = await giama_renting.query(
      "SELECT * FROM contratos_alquiler WHERE id = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id],
      },
    );
    return res.send(result);
  } catch (error) {
    const { body } = handleError(error, "Contrato", acciones.get);
    return res.send(body);
  }
};

export const anulacionContrato = async (req, res) => {
  const { id_contrato, fecha_desde_contrato, fecha_hasta_contrato, hora_desde_contrato, hora_hasta_contrato } = req.body;
  if (!fecha_desde_contrato || !fecha_hasta_contrato) {
    return res.send({
      status: false,
      message: "Debe seleccionar nuevas fechas desde y hasta para continuar",
    });
  }

  let contratoAnterior;
  let transaction_giama_renting = await giama_renting.transaction();

  try {
    const result = await giama_renting.query(
      `
      SELECT * FROM contratos_alquiler WHERE id = ?`,
      {
        replacements: [id_contrato],
        type: QueryTypes.SELECT,
      },
    );
    const validatorResult = validateArray(result, "Contrato");
    if (validatorResult) {
      return res.send(validatorResult);
    }
    contratoAnterior = result[0];
  } catch (error) {
    console.log(error);
    const { body } = handleError(error, "Contrato", acciones.get);
    return res.send(body);
  }

  let originalDesde;
  let originalHasta;
  let nuevaDesde;
  let nuevaHasta;

  try {
    originalDesde = parseISO(contratoAnterior.fecha_desde);
    originalHasta = parseISO(contratoAnterior.fecha_hasta);
    nuevaDesde = parseISO(fecha_desde_contrato);
    nuevaHasta = parseISO(fecha_hasta_contrato);

    originalDesde.setHours(0, 0, 0, 0);
    originalHasta.setHours(0, 0, 0, 0);
    nuevaDesde.setHours(0, 0, 0, 0);
    nuevaHasta.setHours(0, 0, 0, 0);
  } catch (error) {
    console.log(error);
    const { body } = handleError(
      error,
      "fechas de contratos vigente/nuevo",
      acciones.get,
    );
    return res.send(body);
  }

  let fechaDesdeHistorial = null;
  let fechaHastaHistorial = null;

  if (nuevaHasta > originalHasta) {
    /**alargar dureacion del contrato original */
    let contratosVehiculo;
    let contratosCliente;
    try {
      const result = await giama_renting.query(
        `SELECT * FROM contratos_alquiler WHERE id_vehiculo = ? AND id <> ?`,
        {
          type: QueryTypes.SELECT,
          replacements: [contratoAnterior.id_vehiculo, contratoAnterior.id],
        },
      );
      contratosVehiculo = result;
    } catch (error) {
      console.log(error);
      const { body } = handleError(
        error,
        "contratos del vehículo",
        acciones.get,
      );
      return res.send(body);
    }

    try {
      const result = await giama_renting.query(
        `SELECT * FROM contratos_alquiler WHERE id_cliente = ? AND id <> ?`,
        {
          type: QueryTypes.SELECT,
          replacements: [contratoAnterior.id_cliente, contratoAnterior.id],
        },
      );
      contratosCliente = result;
    } catch (error) {
      console.log(error);
      const { body } = handleError(
        error,
        "contratos del cliente",
        acciones.get,
      );
      return res.send(body);
    }
    let conflictoContratoCliente = null;
    let conflictoContratoVehiculo = null;
    if (contratosCliente.length) {
      conflictoContratoCliente = contratosCliente.find(
        (e) =>
          e.fecha_desde <= formatearFechaISO(nuevaHasta) &&
          e.fecha_hasta > formatearFechaISO(nuevaDesde),
      );
    }
    if (contratosVehiculo.length) {
      conflictoContratoVehiculo = contratosVehiculo.find(
        (e) =>
          e.fecha_desde <= formatearFechaISO(nuevaHasta) &&
          e.fecha_hasta > formatearFechaISO(nuevaDesde),
      );
    }

    if (conflictoContratoCliente) {
      return res.send({
        status: false,
        message: `El cliente tiene un contrato (${conflictoContratoCliente.id}) que entra en conflicto 
    con la nueva fecha seleccionada`,
      });
    } else if (conflictoContratoVehiculo) {
      return res.send({
        status: false,
        message: `El vehículo tiene un contrato (${conflictoContratoVehiculo.id}) que entra en conflicto 
    con la nueva fecha seleccionada`,
      });
    } else {
      if (
        formatearFechaISO(nuevaDesde).startsWith("00") ||
        formatearFechaISO(nuevaHasta).startsWith("00")
      ) {
        return res.send({ status: false, message: "Fechas inválidas" });
      }
      try {
        await giama_renting.query(
          `UPDATE contratos_alquiler SET fecha_desde = ?, 
        fecha_hasta = ? WHERE id = ?`,
          {
            type: QueryTypes.UPDATE,
            replacements: [
              formatearFechaISO(nuevaDesde),
              formatearFechaISO(nuevaHasta),
              id_contrato,
            ],
            transaction: transaction_giama_renting,
          },
        );
      } catch (error) {
        console.log(error);
        transaction_giama_renting.rollback();
        const { body } = handleError(error, "Contrato", acciones.update);
        return res.send(body);
      }
      transaction_giama_renting.commit();
      return res.send({
        status: true,
        message: "Contrato actualizado correctamente",
      });
    }
  } else {
    // Detectamos acorte al inicio
    if (nuevaDesde > originalDesde) {
      fechaDesdeHistorial = originalDesde;
      fechaHastaHistorial = subDays(nuevaDesde, 1); // día anterior
    }

    // Detectamos acorte al final
    if (nuevaHasta < originalHasta) {
      fechaDesdeHistorial = addDays(nuevaHasta, 1); // día siguiente
      fechaHastaHistorial = originalHasta;
    }

    try {
      const alquileres = await giama_renting.query(
        `
      SELECT a.id, a.fecha_desde, a.fecha_hasta
      FROM alquileres a
      WHERE a.id_contrato = ?
      ORDER BY a.fecha_desde ASC;
      `,
        {
          replacements: [id_contrato],
          type: QueryTypes.SELECT,
        },
      );

      if (alquileres.length) {
        const ultimoAlquiler = alquileres[alquileres.length - 1];
        const ultimoHasta = ultimoAlquiler.fecha_hasta;
        const id_ultimo_alquiler = ultimoAlquiler.id;

        const primerAlquiler = alquileres[0];
        const primerDesde = primerAlquiler.fecha_desde;
        const id_primer_alquiler = primerAlquiler.id;
        if (formatearFechaISO(nuevaHasta) < ultimoHasta) {
          await giama_renting.query(
            "UPDATE alquileres SET fecha_hasta = ? WHERE id = ?",
            {
              type: QueryTypes.UPDATE,
              replacements: [formatearFechaISO(nuevaHasta), id_ultimo_alquiler],
              transaction: transaction_giama_renting,
            },
          );
        }
        if (formatearFechaISO(nuevaDesde) > primerDesde) {
          await giama_renting.query(
            "UPDATE alquileres SET fecha_desde = ? WHERE id = ?",
            {
              type: QueryTypes.UPDATE,
              replacements: [formatearFechaISO(nuevaDesde), id_primer_alquiler],
              transaction: transaction_giama_renting,
            },
          );
        }

        await giama_renting.query(
          `INSERT INTO historial_anulaciones_contratos
         (id_contrato, id_vehiculo, id_cliente, fecha_desde, fecha_hasta, deposito_garantia, 
         id_forma_cobro, nro_asiento) VALUES (?,?,?,?,?,?,?,?)`,
          {
            replacements: [
              id_contrato,
              contratoAnterior["id_vehiculo"],
              contratoAnterior["id_cliente"],
              formatearFechaISO(fechaDesdeHistorial),
              formatearFechaISO(fechaHastaHistorial),
              contratoAnterior["deposito_garantia"],
              contratoAnterior["id_forma_cobro"],
              contratoAnterior["nro_asiento"],
            ],
            type: QueryTypes.INSERT,
            transaction: transaction_giama_renting,
          },
        );

        await giama_renting.query(
          `UPDATE contratos_alquiler SET fecha_desde = ?, 
        fecha_hasta = ?, hora_desde = COALESCE(?, hora_desde), hora_hasta = COALESCE(?, hora_hasta) WHERE id = ?`,
          {
            type: QueryTypes.UPDATE,
            replacements: [
              formatearFechaISO(nuevaDesde),
              formatearFechaISO(nuevaHasta),
              hora_desde_contrato || null,
              hora_hasta_contrato || null,
              id_contrato,
            ],
            transaction: transaction_giama_renting,
          },
        );

        await transaction_giama_renting.commit();
        return res.send({
          status: true,
          message: "Contrato y alquiler modificados correctamente.",
        });
      }
    } catch (error) {
      console.log(error);
      transaction_giama_renting.rollback();
      const { body } = handleError(error, "contrato", acciones.post);
      return res.send(body);
    }

    console.log(formatearFechaISO(nuevaDesde));
    console.log(formatearFechaISO(nuevaHasta));

    //inserto en historial el contrato anterior
    if (fechaDesdeHistorial && fechaHastaHistorial) {
      if (
        formatearFechaISO(fechaDesdeHistorial).startsWith("19") ||
        formatearFechaISO(fechaHastaHistorial).startsWith("19")
      ) {
        return res.send({ status: false, message: "Fechas inválidas" });
      }
      try {
        await giama_renting.query(
          `INSERT INTO historial_anulaciones_contratos
           (id_contrato, id_vehiculo, id_cliente, fecha_desde, fecha_hasta, deposito_garantia, 
           id_forma_cobro, nro_asiento) VALUES (?,?,?,?,?,?,?,?)`,
          {
            replacements: [
              id_contrato,
              contratoAnterior["id_vehiculo"],
              contratoAnterior["id_cliente"],
              formatearFechaISO(fechaDesdeHistorial),
              formatearFechaISO(fechaHastaHistorial),
              contratoAnterior["deposito_garantia"],
              contratoAnterior["id_forma_cobro"],
              contratoAnterior["nro_asiento"],
            ],
            type: QueryTypes.INSERT,
            transaction: transaction_giama_renting,
          },
        );
      } catch (error) {
        console.log(error);
        transaction_giama_renting.rollback();
        const { body } = handleError(
          error,
          "Historial de anulaciones",
          acciones.post,
        );
        return res.send(body);
      }
    }
    //actualizo el contrato en tabla contratos_alquiler
    if (
      formatearFechaISO(nuevaDesde).startsWith("00") ||
      formatearFechaISO(nuevaHasta).startsWith("00")
    ) {
      return res.send({ status: false, message: "Fechas inválidas" });
    }
    try {
      await giama_renting.query(
        `UPDATE contratos_alquiler SET fecha_desde = ?, 
        fecha_hasta = ?, hora_desde = COALESCE(?, hora_desde), hora_hasta = COALESCE(?, hora_hasta) WHERE id = ?`,
        {
          type: QueryTypes.UPDATE,
          replacements: [
            formatearFechaISO(nuevaDesde),
            formatearFechaISO(nuevaHasta),
            hora_desde_contrato || null,
            hora_hasta_contrato || null,
            id_contrato,
          ],
          transaction: transaction_giama_renting,
        },
      );
    } catch (error) {
      console.log(error);
      transaction_giama_renting.rollback();
      const { body } = handleError(error, "contrato", acciones.update);
      return res.send(body);
    }
  }
  await transaction_giama_renting.commit();
  return res.send({
    status: true,
    message: "Contrato actualizado correctamente",
  });
};

export const cambioVehiculo = async (req, res) => {
  const { id_contrato, id_vehiculo } = req.body;
  /**restriccion segun alquileres cobrados */
  /**fecha desde: si el contrato no empezo se mantiene igual;
   *  si el contrato empezo y no tiene alquileres la fecha desde del nuevo es hoy, la fecha hasta del nuevo es la misma
   *  la fecha desde del anterior es la misma y la fecha hasta del anterior es ayer
   *
   * si el contrato empezo y SI tiene alquileres: la fecha desde del nuevo es un dia despues del ultimo dia de alquiler,
   * la fecha hasta del nuevo es la misma
   * la fecha desde del anterior es la misma y la fecha hasta del anterior es el ultimo dia de alquiler  */

  let original;
  let transaction = await giama_renting.transaction();
  let nuevaDesde;
  let nuevaHasta;
  let originalDesde;
  let originalHasta;
  let alquileres;
  const hoy = getTodayDate();
  //busco el contrato original
  try {
    const result = await giama_renting.query(
      `SELECT * FROM contratos_alquiler WHERE id = ?`,
      {
        type: QueryTypes.SELECT,
        replacements: [id_contrato],
      },
    );
    if (!result.length) {
      return res.send({ status: false, message: "Contrato no encontrado" });
    }
    original = result[0];
  } catch (error) {
    console.log(error);
    const { body } = handleError(error, "contrato", acciones.get);
    return res.send(body);
  }
  if (original["id_vehiculo"] === id_vehiculo) {
    return res.send({
      status: false,
      message: "Debe modificar el vehículo para realizar esta acción",
    });
  }

  try {
    let result = await giama_renting.query(
      `
    SELECT id, fecha_desde, fecha_hasta
    FROM alquileres
    WHERE id_contrato = ?
    ORDER BY fecha_desde ASC
    `,
      {
        replacements: [id_contrato],
        type: QueryTypes.SELECT,
      },
    );
    alquileres = result;
  } catch (error) {
    console.log(error);
    const { body } = handleError(
      error,
      "Validación de alquileres",
      acciones.get,
    );
    return res.send(body);
  }

  const vigente = hoy >= original.fecha_desde && hoy <= original.fecha_hasta;

  if (alquileres.length && vigente) {
    const ultimoAlquiler = alquileres[alquileres.length - 1];
    const ultimoHasta = ultimoAlquiler.fecha_hasta;
    nuevaDesde = addOneDay(parseISO(ultimoHasta));
    nuevaHasta = original.fecha_hasta;
    originalDesde = original.fecha_desde;
    originalHasta = ultimoHasta;
  } else if (!alquileres.length && vigente) {
    nuevaDesde = hoy;
    nuevaHasta = original.fecha_hasta;
    originalDesde = original.fecha_desde;
    originalHasta = getYesterdayDate();
  }
  if (!vigente && alquileres.length) {
    return res.send({
      status: false,
      message: `No se puede actualizar el contrato debido 
      a que tiene alquieres cargados y no está en vigencia`,
    });
  }

  if (vigente) {
    // caso 1: hoy está dentro del rango del contrato
    // → cerrar contrato actual (fecha_hasta = ayer) y abrir nuevo
    //actualizo el contrato original
    /**elimino deposito del anterior y lo pongo en el nuevo asi como asiento y nro recibo */
    try {
      await giama_renting.query(
        `UPDATE contratos_alquiler SET fecha_desde = ?, fecha_hasta = ?,
      deposito_garantia = NULL, id_forma_cobro = NULL, id_forma_cobro_2 = NULL, id_forma_cobro_3 = NULL, fecha_cobro = NULL
      WHERE id = ?`,
        {
          type: QueryTypes.UPDATE,
          replacements: [originalDesde, originalHasta, id_contrato],
          transaction: transaction,
        },
      );
    } catch (error) {
      console.log(error);
      await transaction.rollback();
      const { body } = handleError(error, "contrato", acciones.update);
      return res.send(body);
    }
    //genero el nuevo contrato igual al original pero con fecha desde y id_vehiculo cambiados
    //FALTA: actualizar contrato actual, dejar en nulos los datos del deposito para pasarselos al nuevo
    try {
      await giama_renting.query(
        `INSERT INTO contratos_alquiler (id_vehiculo, id_cliente, fecha_desde, fecha_hasta, 
      deposito_garantia, id_forma_cobro, id_forma_cobro_2, id_forma_cobro_3, fecha_cobro, nro_asiento, nro_recibo) 
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        {
          type: QueryTypes.INSERT,
          replacements: [
            id_vehiculo,
            original["id_cliente"],
            nuevaDesde,
            nuevaHasta,
            original.deposito_garantia,
            original.id_forma_cobro,
            original.id_forma_cobro_2,
            original.id_forma_cobro_3,
            original.fecha_cobro,
            original.nro_asiento,
            original.nro_recibo,
          ],
          transaction: transaction,
        },
      );
    } catch (error) {
      console.log(error);
      await transaction.rollback();
      const { body } = handleError(error, "contrato", acciones.post);
      return res.send(body);
    }
    try {
      await giama_renting.query(
        `UPDATE vehiculos SET estado_actual = ? WHERE id = ?`,
        {
          type: QueryTypes.UPDATE,
          replacements: [1, id_vehiculo],
          transaction: transaction,
        },
      );
    } catch (error) {
      console.log(error);
      await transaction.rollback();
      const { body } = handleError(error, "contrato", acciones.update);
      return res.send(body);
    }
  } else {
    // caso 2: hoy está fuera del rango (antes o después)
    // → solo actualizar el vehículo, sin duplicar contrato
    try {
      await giama_renting.query(
        `UPDATE contratos_alquiler SET id_vehiculo = ? WHERE id = ?`,
        {
          type: QueryTypes.UPDATE,
          replacements: [id_vehiculo, id_contrato],
          transaction: transaction,
        },
      );
    } catch (error) {
      console.log(error);
      await transaction.rollback();
      const { body } = handleError(error, "contrato", acciones.update);
      return res.send(body);
    }
    try {
      await giama_renting.query(
        `UPDATE vehiculos SET estado_actual = ? WHERE id = ?`,
        {
          type: QueryTypes.UPDATE,
          replacements: [1, id_vehiculo],
          transaction: transaction,
        },
      );
    } catch (error) {
      console.log(error);
      await transaction.rollback();
      const { body } = handleError(error, "contrato", acciones.update);
      return res.send(body);
    }
  }

  await transaction.commit();
  return res.send({
    status: true,
    message: "Contrato actualizado correctamente",
  });
};

export const anulacionAlquiler = async (req, res) => {
  //ANULACION DE CONTRATO
  const {
    id_alquiler,
    id_vehiculo,
    id_cliente,
    fecha_hasta_actual,
    fecha_hasta_anterior,
    observacion,
    importe_neto,
    importe_iva,
    importe_total,
    id_forma_cobro,
  } = req.body;
  let apellido_cliente;
  let cuenta_contable_forma_cobro;
  let cuenta_secundaria_forma_cobro;
  let NroAsiento;
  let NroAsientoSecundario;
  let cuentaIV21;
  let cuentaIV21_2;
  let cuentaALQU;
  let cuentaALQU_2;
  let concepto;
  let transaction_giama_renting = await giama_renting.transaction();
  let transaction_pa7_giama_renting = await pa7_giama_renting.transaction();
  let fechaLimite;
  let esAnulacion;
  //BUSCAR APELLIDO Y CUENTAS CONTABLES
  try {
    const result = await giama_renting.query(
      `SELECT cuenta_contable FROM formas_cobro WHERE id = ?`,
      {
        type: QueryTypes.SELECT,
        replacements: [id_forma_cobro],
      },
    );
    const validatorResult = validateArray(result, "Cuenta contable");
    if (validatorResult) {
      return res.send(validatorResult);
    }
    cuenta_contable_forma_cobro = result[0]["cuenta_contable"];
  } catch (error) {
    console.log(error);
    const { body } = handleError(error, "Cuenta contable", acciones.get);
    return res.send(body);
  }
  try {
    const result = await giama_renting.query(
      `SELECT cuenta_secundaria FROM formas_cobro WHERE id = ?`,
      {
        type: QueryTypes.SELECT,
        replacements: [id_forma_cobro],
      },
    );
    const validatorResult = validateArray(result, "Cuenta secundaria");
    if (validatorResult) {
      return res.send(validatorResult);
    }
    cuenta_secundaria_forma_cobro = result[0]["cuenta_secundaria"];
  } catch (error) {
    console.log(error);
    const { body } = handleError(error, "Cuenta secundaria", acciones.get);
    return res.send(body);
  }
  try {
    const result = await giama_renting.query(
      `SELECT apellido FROM clientes WHERE id = ?`,
      {
        type: QueryTypes.SELECT,
        replacements: [id_cliente],
      },
    );
    const validatorResult = validateArray(result, "Cliente");
    if (validatorResult) {
      return res.send(validatorResult);
    }
    apellido_cliente = result[0]["apellido"];
  } catch (error) {
    console.log(error);
    const { body } = handleError(error, "Apellido del cliente", acciones.get);
    return res.send(body);
  }

  try {
    const result = await giama_renting.query(
      `SELECT fecha_hasta, id_alquiler_original FROM alquileres WHERE id = ?`,
      {
        type: QueryTypes.SELECT,
        replacements: [id_alquiler],
      },
    );
    const validatorResult = validateArray(result, "Alquiler");
    if (validatorResult) {
      return res.send(validatorResult);
    }
    fechaLimite = result[0]["fecha_hasta"];
    esAnulacion = result[0]["id_alquiler_original"];
  } catch (error) {
    console.log(error);
    const { body } = handleError(
      error,
      "Fechas del alquiler original",
      acciones.get,
    );
    return res.send(body);
  }
  if (esAnulacion) {
    return res.send({
      status: false,
      message: "No se puede modificar una anulación",
    });
  }
  if (esAnteriorAHoy(fechaLimite)) {
    return res.send({
      status: false,
      message: "Se ha excedido el tiempo límite para modificar el alquiler",
    });
  }
  concepto = `Anulacion alquiler - ${apellido_cliente} - desde: ${formatearFechaISOText(
    fecha_hasta_actual,
  )} hasta: 
  ${formatearFechaISOText(fecha_hasta_anterior)}`;
  //obtengo parametros IVA21/22, ALQU Y ALQ2
  try {
    cuentaIV21 = await getParametro("IV21");
    cuentaIV21_2 = await getParametro("IV22");
    cuentaALQU = await getParametro("ALQU");
    cuentaALQU_2 = await getParametro("ALQ2");
  } catch (error) {
    const { body } = handleError(error, "parámetro");
    return res.send(body);
  }

  //obtengo numero de asiento y asiento secundario
  try {
    NroAsiento = await getNumeroAsiento();
    NroAsientoSecundario = await getNumeroAsientoSecundario();
  } catch (error) {
    const { body } = handleError(error, "número de asiento");
    return res.send(body);
  }
  //alquiler negativo
  try {
    await giama_renting.query(
      `INSERT INTO alquileres 
    (id_vehiculo,
    id_cliente,
    fecha_desde,
    fecha_hasta,
    importe_neto,
    importe_iva,
    importe_total,
    id_forma_cobro,
    fecha_cobro,
    observacion,
    id_alquiler_original,
    nro_asiento) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      {
        type: QueryTypes.INSERT,
        replacements: [
          id_vehiculo,
          id_cliente,
          formatearFechaISO(fecha_hasta_actual),
          fecha_hasta_anterior,
          importe_neto * -1,
          importe_iva * -1,
          importe_total * -1,
          id_forma_cobro,
          getTodayDate(),
          observacion ? observacion : null,
          id_alquiler,
          NroAsiento,
        ],
        transaction: transaction_giama_renting,
      },
    );
  } catch (error) {
    console.log(error);
    transaction_giama_renting.rollback();
    const { body } = handleError(error, "Alquiler", acciones.post);
    return res.send(body);
  }
  //movimientos contables
  try {
    await asientoContable(
      "c_movimientos",
      NroAsiento,
      cuenta_contable_forma_cobro,
      "H",
      importe_total,
      concepto,
      transaction_pa7_giama_renting,
    );
    await asientoContable(
      "c_movimientos",
      NroAsiento,
      cuentaALQU,
      "D",
      importe_neto,
      concepto,
      transaction_pa7_giama_renting,
    );
    await asientoContable(
      "c_movimientos",
      NroAsiento,
      cuentaIV21,
      "D",
      importe_iva,
      concepto,
      transaction_pa7_giama_renting,
    );
    //movimientos contables en C2_MOVIMIENTOS
    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario,
      cuenta_secundaria_forma_cobro,
      "H",
      importe_total,
      concepto,
      transaction_pa7_giama_renting,
    );
    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario,
      cuentaALQU_2,
      "D",
      importe_neto,
      concepto,
      transaction_pa7_giama_renting,
    );
    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario,
      cuentaIV21_2,
      "D",
      importe_iva,
      concepto,
      transaction_pa7_giama_renting,
    );
  } catch (error) {
    console.log(error);
    transaction_giama_renting.rollback();
    transaction_pa7_giama_renting.rollback();
    const { body } = handleError(error, "Asiento contable", acciones.post);
    return res.send(body);
  }
  transaction_giama_renting.commit();
  transaction_pa7_giama_renting.commit();
  return res.send({ status: true, message: "Alquiler modificado con éxito" });
};

export const getAnulaciones = async (req, res) => {
  const { id_alquiler } = req.body;
  if (!id_alquiler)
    return res.send({
      statuts: false,
      message: "No se encontró el id del alquiler",
    });
  let anulaciones;
  try {
    anulaciones = await giama_renting.query(
      "SELECT fecha_desde, fecha_hasta FROM alquileres WHERE id_alquiler_original = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id_alquiler],
      },
    );
  } catch (error) {
    console.log(error);
    const { body } = handleError(error, "Anulaciones", acciones.get);
    return res.send(body);
  }

  return res.send(anulaciones);
};

export const postAlquiler = async (req, res) => {
  const {
    debe_alquiler,
    debe_alquiler_neto,
    debe_alquiler_iva,
    id_contrato,
    //datos del cliente para el concepto:
    apellido_cliente,
    //no incluye fecha_cobro, hasta ahora se coloca fecha de hoy
    id_vehiculo,
    id_cliente,
    fecha_desde_alquiler,
    fecha_hasta_alquiler,
    fecha_recibo_alquiler,
    fecha_factura_alquiler,
    importe_total_1,
    id_forma_cobro_alquiler_1,

    importe_total_2,
    id_forma_cobro_alquiler_2,
    importe_total_3,
    id_forma_cobro_alquiler_3,
    usuario,
    observacion,
  } = req.body;
  let fechaDesdeSplit = fecha_desde_alquiler.split("T")[0].split("-");
  let fechaHastaSplit = fecha_hasta_alquiler.split("T")[0].split("-");
  let alquileresVigentes;

  let NroAsiento_deuda;
  let NroAsientoSecundario_deuda;
  let NroAsiento_pago;
  let NroAsientoSecundario_pago;

  let cuentaIV21;
  let cuentaIV21_2;
  let cuentaALQU;
  let cuentaALQU_2;
  let transaction_giama_renting = await giama_renting.transaction();
  let transaction_pa7_giama_renting = await pa7_giama_renting.transaction();
  let nro_recibo;
  let nro_factura;
  let estadoCliente;
  let CUIT;
  let dominio;
  let esEmpresa = false;
  let concepto_deuda;
  let concepto_pago;

  let cuenta_contable_forma_cobro_alquiler_1;
  let cuenta_secundaria_forma_cobro_alquiler_1;
  let cuenta_contable_forma_cobro_alquiler_2;
  let cuenta_secundaria_forma_cobro_alquiler_2;
  let cuenta_contable_forma_cobro_alquiler_3;
  let cuenta_secundaria_forma_cobro_alquiler_3;

  let importe_total_1_formateado = importe_total_1
    ? parseFloat(importe_total_1)
    : 0;
  let importe_total_2_formateado = importe_total_2
    ? parseFloat(importe_total_2)
    : 0;
  let importe_total_3_formateado = importe_total_3
    ? parseFloat(importe_total_3)
    : 0;

  const importe_total_pago = (
    importe_total_1_formateado +
    importe_total_2_formateado +
    importe_total_3_formateado
  ).toFixed(2);

  if (!(debe_alquiler > 0)) {
    return res.send({
      status: false,
      message: "Debe aclarar el importe total del alquiler",
    });
  }
  if (!fecha_factura_alquiler) {
    return res.send({
      status: false,
      message: "Debe aclarar la fecha de factura",
    });
  }

  //buscar el estado del cliente
  try {
    estadoCliente = await verificarCliente(id_cliente);
    if (estadoCliente)
      return res.send({ status: false, message: estadoCliente });
  } catch (error) {
    const { body } = handleError(error, "Estado del cliente", acciones.get);
    return res.send(body);
  }

  if (fecha_desde_alquiler > fecha_hasta_alquiler) {
    return res.send({
      status: false,
      message: `La fecha "desde" del alquiler no puede ser posterior a su fecha "hasta"`,
    });
  }

  //buscar si el vehiculo está vendido // dominio
  try {
    const result = await giama_renting.query(
      "SELECT fecha_venta, dominio, dominio_provisorio FROM vehiculos WHERE id = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id_vehiculo],
      },
    );
    if (result[0]["fecha_venta"]) {
      return res.send({
        status: false,
        message: "El vehículo se encuentra vendido",
      });
    }
    if (result[0]["dominio"]) dominio = result[0]["dominio"];
    else if (result[0]["dominio_provisorio"] && !result[0]["dominio"])
      dominio = result[0]["dominio_provisorio"];
    else dominio = "SIN DOMINIO";
  } catch (error) {
    const { body } = handleError(
      error,
      "Fecha de venta del vehiculo",
      acciones.get,
    );
    return res.send(body);
  }

  //buscar CUIT del cliente y determinar si es empresa
  try {
    const result = await giama_renting.query(
      "SELECT nro_documento, razon_social, no_es_chofer FROM clientes WHERE id = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id_cliente],
      },
    );
    if (result[0]["nro_documento"]) CUIT = result[0]["nro_documento"];
    esEmpresa = !!result[0]["razon_social"];
  } catch (error) {
    const { body } = handleError(error, "documento del cliente", acciones.get);
    return res.send(body);
  }
  //buscar si las fechas se exceden del limite permitido
  try {
    let contrato = await giama_renting.query(
      "SELECT fecha_desde, fecha_hasta FROM contratos_alquiler WHERE id = ?",
      {
        replacements: [id_contrato],
        type: QueryTypes.SELECT,
      },
    );
    const { fecha_desde, fecha_hasta } = contrato[0];
    if (fecha_desde_alquiler < fecha_desde) {
      return res.send({
        status: false,
        message: "La fecha desde del alquiler es anterior a la del contrato.",
      });
    }

    if (fecha_hasta_alquiler > fecha_hasta) {
      return res.send({
        status: false,
        message: "La fecha hasta del alquiler es posterior a la del contrato.",
      });
    }
  } catch (error) {
    const { body } = handleError(error, "Fechas del contrato", acciones.get);
    return res.send(body);
  }
  //buscar si el vehiculo está alquilado (en la tabla alquileres por id) en las fechas seleccionadas
  try {
    const result = await giama_renting.query(
      `SELECT fecha_desde, 
      fecha_hasta
      FROM alquileres 
      WHERE id_vehiculo = ? AND anulado = 0`,
      {
        type: QueryTypes.SELECT,
        replacements: [id_vehiculo],
      },
    );
    alquileresVigentes = result;
    const parseDate = (str) => new Date(str);
    const nuevaDesde = parseDate(fecha_desde_alquiler);
    const nuevaHasta = parseDate(fecha_hasta_alquiler);
    console.log(nuevaDesde);
    console.log(nuevaHasta);
    // Recorremos los alquileres existentes y verificamos si se superponen
    const hayConflicto = alquileresVigentes?.some(
      ({ fecha_desde, fecha_hasta }) => {
        const desdeExistente = parseDate(fecha_desde);
        const hastaExistente = parseDate(fecha_hasta);

        return nuevaDesde <= hastaExistente && desdeExistente <= nuevaHasta;
      },
    );

    if (hayConflicto) {
      return res.send({
        status: false,
        message:
          "El vehículo ya está alquilado en alguna de las fechas seleccionadas.",
      });
    }
  } catch (error) {
    console.log(error);
    const { body } = handleError(
      error,
      "Alquileres del vehiculo",
      acciones.get,
    );
    return res.send(body);
  }
  //OBTENGO NUMEROS DE CUENTA IV21, IV21_2, ALQU Y ALQU_2(cuenta secundaria)
  try {
    cuentaIV21 = await getParametro("IV21");
    cuentaIV21_2 = await getParametro("IV22");
    cuentaALQU = await getParametro("ALQU");
    cuentaALQU_2 = await getParametro("ALQ2");
  } catch (error) {
    console.log(error);
    const { body } = handleError(error, "parámetro");
    return res.send(body);
  }
  //obtengo cuentas contables de las formas de cobro
  try {
    if (id_forma_cobro_alquiler_1) {
      cuenta_contable_forma_cobro_alquiler_1 =
        await getCuentaContableFormaCobro(id_forma_cobro_alquiler_1);
      cuenta_secundaria_forma_cobro_alquiler_1 =
        await getCuentaSecundariaFormaCobro(id_forma_cobro_alquiler_1);
    }

    if (id_forma_cobro_alquiler_2) {
      cuenta_contable_forma_cobro_alquiler_2 =
        await getCuentaContableFormaCobro(id_forma_cobro_alquiler_2);
      cuenta_secundaria_forma_cobro_alquiler_2 =
        await getCuentaSecundariaFormaCobro(id_forma_cobro_alquiler_2);
    }

    if (id_forma_cobro_alquiler_3) {
      cuenta_contable_forma_cobro_alquiler_3 =
        await getCuentaContableFormaCobro(id_forma_cobro_alquiler_3);
      cuenta_secundaria_forma_cobro_alquiler_3 =
        await getCuentaSecundariaFormaCobro(id_forma_cobro_alquiler_3);
    }

    if (esEmpresa) {
      cuentaALQU = mapCuentaPorEmpresaYConcepto({
        esEmpresa,
        tipo: "alquiler",
        cuentaActual: cuentaALQU,
      });
      cuentaALQU_2 = mapCuentaPorEmpresaYConcepto({
        esEmpresa,
        tipo: "alquiler",
        cuentaActual: cuentaALQU_2,
      });
    }
  } catch (error) {
    console.log(error);
    const { body } = handleError(error, "parámetro");
    return res.send(body);
  }
  try {
    NroAsiento_deuda = await getNumeroAsiento();
    NroAsientoSecundario_deuda = await getNumeroAsientoSecundario();
    NroAsiento_pago = await getNumeroAsiento();
    NroAsientoSecundario_pago = await getNumeroAsientoSecundario();
  } catch (error) {
    console.log("THIS: ", error);
    const { body } = handleError(error, "número de asiento");
    return res.send(body);
  }

  let concepto_factura = `Alquiler - ${apellido_cliente} - desde: ${fechaDesdeSplit[2]}/${fechaDesdeSplit[1]}/${fechaDesdeSplit[0]} 
  hasta: ${fechaHastaSplit[2]}/${fechaHastaSplit[1]}/${fechaHastaSplit[0]} Dominio: ${dominio} CUIT/CUIL: ${CUIT} Observación: ${observacion}`;
  let concepto_recibo = `(PAGO) Alquiler - ${apellido_cliente} - desde: ${fechaDesdeSplit[2]}/${fechaDesdeSplit[1]}/${fechaDesdeSplit[0]} 
  hasta: ${fechaHastaSplit[2]}/${fechaHastaSplit[1]}/${fechaHastaSplit[0]} Dominio: ${dominio} CUIT/CUIL: ${CUIT}`;
  //inserto factura
  if (debe_alquiler > 0) {
    try {
      nro_factura = await insertFactura(
        id_cliente,
        debe_alquiler_neto,
        debe_alquiler_iva,
        debe_alquiler,
        usuario,
        NroAsiento_deuda,
        NroAsientoSecundario_deuda,
        concepto_factura,
        transaction_giama_renting,
        transaction_pa7_giama_renting,
        fecha_factura_alquiler,
      );
    } catch (error) {
      await transaction_giama_renting.rollback();
      await transaction_pa7_giama_renting.rollback();
      const { body } = handleError(error, "Factura", acciones.post);
      return res.send(body);
    }
  }

  //inserto recibo si hay alguna forma de cobro
  if (
    (id_forma_cobro_alquiler_1 ||
      id_forma_cobro_alquiler_2 ||
      id_forma_cobro_alquiler_3) &&
    debe_alquiler > 0
  ) {
    try {
      nro_recibo = await insertRecibo(
        fecha_recibo_alquiler,
        concepto_recibo,
        importe_total_pago,
        usuario,
        id_cliente,
        id_vehiculo,
        id_contrato,
        null,
        id_forma_cobro_alquiler_1 ? id_forma_cobro_alquiler_1 : null,
        id_forma_cobro_alquiler_2 ? id_forma_cobro_alquiler_2 : null,
        id_forma_cobro_alquiler_3 ? id_forma_cobro_alquiler_3 : null,
        transaction_giama_renting,
        importe_total_2_formateado > 0 ? importe_total_2_formateado : null,
        importe_total_3_formateado > 0 ? importe_total_3_formateado : null,
        importe_total_1_formateado > 0 ? importe_total_1_formateado : null,
      );
    } catch (error) {
      console.log(error);
      transaction_giama_renting.rollback();
      const { body } = handleError(error, "Recibo de alquiler", acciones.post);
      return res.send(body);
    }
  }

  //inserto alquiler
  try {
    await insertAlquiler({
      id_vehiculo: id_vehiculo,
      id_cliente: id_cliente,
      fecha_desde_alquiler: fecha_desde_alquiler,
      fecha_hasta_alquiler: fecha_hasta_alquiler,
      importe_neto: debe_alquiler_neto,
      importe_iva: debe_alquiler_iva,
      importe_total: debe_alquiler,
      NroAsiento: NroAsiento_deuda,
      observacion: observacion,
      id_contrato: id_contrato,
      transaction: transaction_giama_renting,
      id_factura_pa6: nro_factura,
      fecha_alquiler: fecha_factura_alquiler,
    });
  } catch (error) {
    console.log(error);
    transaction_giama_renting.rollback();
    const { body } = handleError(
      error,
      "semana adelantada de alquiler",
      acciones.post,
    );
    return res.send(body);
  }

  //se insertan pagos en pagos_clientes segun cantidad de medios de pago
  if (id_forma_cobro_alquiler_1) {
    try {
      await insertPago(
        id_cliente,
        fecha_recibo_alquiler,
        usuario,
        id_forma_cobro_alquiler_1,
        importe_total_1_formateado,
        nro_recibo,
        observacion,
        NroAsiento_pago,
        transaction_giama_renting,
      );
    } catch (error) {
      console.log(error);
      transaction_giama_renting.rollback();
      const { body } = handleError(error, "pago", acciones.post);
      return res.send(body);
    }
  }

  if (id_forma_cobro_alquiler_2) {
    try {
      await insertPago(
        id_cliente,
        fecha_recibo_alquiler,
        usuario,
        id_forma_cobro_alquiler_2,
        importe_total_2_formateado,
        nro_recibo,
        observacion,
        NroAsiento_pago,
        transaction_giama_renting,
      );
    } catch (error) {
      console.log(error);
      transaction_giama_renting.rollback();
      const { body } = handleError(error, "pago", acciones.post);
      return res.send(body);
    }
  }

  if (id_forma_cobro_alquiler_3) {
    try {
      await insertPago(
        id_cliente,
        fecha_recibo_alquiler,
        usuario,
        id_forma_cobro_alquiler_3,
        importe_total_3_formateado,
        nro_recibo,
        observacion,
        NroAsiento_pago,
        transaction_giama_renting,
      );
    } catch (error) {
      console.log(error);
      transaction_giama_renting.rollback();
      const { body } = handleError(error, "pago", acciones.post);
      return res.send(body);
    }
  }
  concepto_deuda = `Alquiler - ${apellido_cliente} - desde: ${fechaDesdeSplit[2]}/${fechaDesdeSplit[1]}/${fechaDesdeSplit[0]} 
  hasta: ${fechaHastaSplit[2]}/${fechaHastaSplit[1]}/${fechaHastaSplit[0]} Dominio: ${dominio} CUIT/CUIL: ${CUIT} - 
  FACTURA: ${nro_factura}`;

  concepto_pago = `Alquiler - ${apellido_cliente} - desde: ${fechaDesdeSplit[2]}/${fechaDesdeSplit[1]}/${fechaDesdeSplit[0]} 
  hasta: ${fechaHastaSplit[2]}/${fechaHastaSplit[1]}/${fechaHastaSplit[0]} Dominio: ${dominio} CUIT/CUIL: ${CUIT} - 
  RECIBO: ${nro_recibo}`;

  //movimientos contables por deuda alquiler
  try {
    await asientoContable(
      "c_movimientos",
      NroAsiento_deuda,
      110310, //"cuenta_nueva",
      "D",
      debe_alquiler,
      concepto_deuda,
      transaction_pa7_giama_renting,
      null,
      fecha_factura_alquiler,
      NroAsientoSecundario_deuda,
      null,
    );
    await asientoContable(
      "c_movimientos",
      NroAsiento_deuda,
      cuentaALQU,
      "H",
      debe_alquiler_neto,
      concepto_deuda,
      transaction_pa7_giama_renting,
      null,
      fecha_factura_alquiler,
      NroAsientoSecundario_deuda,
      null,
    );
    await asientoContable(
      "c_movimientos",
      NroAsiento_deuda,
      cuentaIV21,
      "H",
      debe_alquiler_iva,
      concepto_deuda,
      transaction_pa7_giama_renting,
      null,
      fecha_factura_alquiler,
      NroAsientoSecundario_deuda,
      null,
    );
    //mov secundarios
    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario_deuda,
      110310, //cuenta_nueva_secundaria
      "D",
      debe_alquiler,
      concepto_deuda,
      transaction_pa7_giama_renting,
      null,
      fecha_factura_alquiler,
      null,
      null,
    );
    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario_deuda,
      cuentaALQU_2,
      "H",
      debe_alquiler_neto,
      concepto_deuda,
      transaction_pa7_giama_renting,
      null,
      fecha_factura_alquiler,
      null,
      null,
    );
    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario_deuda,
      cuentaIV21_2,
      "H",
      debe_alquiler_iva,
      concepto_deuda,
      transaction_pa7_giama_renting,
      null,
      fecha_factura_alquiler,
      null,
      null,
    );
  } catch (error) {
    console.log(error);
    transaction_giama_renting.rollback();
    transaction_pa7_giama_renting.rollback();
    const { body } = handleError(error);
    return res.send(body);
  }
  //movimientos contables pago
  try {
    if (cuenta_contable_forma_cobro_alquiler_1) {
      await asientoContable(
        "c_movimientos",
        NroAsiento_pago,
        cuenta_contable_forma_cobro_alquiler_1,
        "D",
        importe_total_1,
        concepto_pago,
        transaction_pa7_giama_renting,
        nro_recibo,
        fecha_recibo_alquiler,
        NroAsientoSecundario_pago,
        null,
      );
    }
    if (cuenta_contable_forma_cobro_alquiler_2) {
      await asientoContable(
        "c_movimientos",
        NroAsiento_pago,
        cuenta_contable_forma_cobro_alquiler_2,
        "D",
        importe_total_2,
        concepto_pago,
        transaction_pa7_giama_renting,
        nro_recibo,
        fecha_recibo_alquiler,
        NroAsientoSecundario_pago,
        null,
      );
    }
    if (cuenta_contable_forma_cobro_alquiler_3) {
      await asientoContable(
        "c_movimientos",
        NroAsiento_pago,
        cuenta_contable_forma_cobro_alquiler_3,
        "D",
        importe_total_3,
        concepto_pago,
        transaction_pa7_giama_renting,
        nro_recibo,
        fecha_recibo_alquiler,
        NroAsientoSecundario_pago,
        null,
      );
    }
    if (
      cuenta_contable_forma_cobro_alquiler_1 ||
      cuenta_contable_forma_cobro_alquiler_2 ||
      cuenta_contable_forma_cobro_alquiler_3
    ) {
      await asientoContable(
        "c_movimientos",
        NroAsiento_pago,
        110310, //"cuenta_nueva",
        "H",
        importe_total_pago,
        concepto_pago,
        transaction_pa7_giama_renting,
        nro_recibo,
        fecha_recibo_alquiler,
        NroAsientoSecundario_pago,
        null,
      );
    }

    //asientos secundarios
    if (cuenta_secundaria_forma_cobro_alquiler_1) {
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario_pago,
        cuenta_secundaria_forma_cobro_alquiler_1,
        "D",
        importe_total_1,
        concepto_pago,
        transaction_pa7_giama_renting,
        nro_recibo,
        fecha_recibo_alquiler,
      );
    }
    if (cuenta_secundaria_forma_cobro_alquiler_2) {
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario_pago,
        cuenta_secundaria_forma_cobro_alquiler_2,
        "D",
        importe_total_2,
        concepto_pago,
        transaction_pa7_giama_renting,
        nro_recibo,
        fecha_recibo_alquiler,
      );
    }
    if (cuenta_secundaria_forma_cobro_alquiler_3) {
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario_pago,
        cuenta_secundaria_forma_cobro_alquiler_3,
        "D",
        importe_total_3,
        concepto_pago,
        transaction_pa7_giama_renting,
        nro_recibo,
        fecha_recibo_alquiler,
      );
    }
    if (
      cuenta_secundaria_forma_cobro_alquiler_1 ||
      cuenta_secundaria_forma_cobro_alquiler_2 ||
      cuenta_secundaria_forma_cobro_alquiler_3
    ) {
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario_pago,
        110310, //cuenta_nueva_secundaria
        "H",
        importe_total_pago,
        concepto_pago,
        transaction_pa7_giama_renting,
        nro_recibo,
        fecha_recibo_alquiler,
        null,
        null,
      );
    }
  } catch (error) {
    console.log(error);
    transaction_giama_renting.rollback();
    transaction_pa7_giama_renting.rollback();
    const { body } = handleError(error);
    return res.send(body);
  }
  await transaction_giama_renting.commit();
  await transaction_pa7_giama_renting.commit();
  return res.send({
    status: true,
    message: "Alquiler ingresado con éxito",
    data: nro_recibo,
  });
};

export const postContratoAlquiler = async (req, res) => {
  const {
    usuario,
    //datos del cliente para el concepto:
    apellido_cliente,
    //contrato
    debe_alquiler,
    debe_alquiler_neto,
    debe_alquiler_iva,
    debe_deposito,
    id_vehiculo,
    id_cliente,
    fecha_desde_contrato,
    fecha_hasta_contrato,
    hora_desde_contrato,
    hora_hasta_contrato,
    ingresa_deposito,
    deposito,
    id_forma_cobro_contrato,

    deposito_2,
    id_forma_cobro_contrato_2,

    deposito_3,
    id_forma_cobro_contrato_3,

    //alquiler
    ingresa_alquiler,
    fecha_desde_alquiler,
    fecha_hasta_alquiler,
    fecha_recibo_alquiler,
    fecha_recibo_deposito,
    fecha_factura_alquiler,
    fecha_deuda_deposito,
    observacion,

    importe_neto_1,
    importe_iva_1,
    importe_total_1,
    id_forma_cobro_alquiler_1,

    importe_neto_2,
    importe_iva_2,
    importe_total_2,
    id_forma_cobro_alquiler_2,

    importe_neto_3,
    importe_iva_3,
    importe_total_3,
    id_forma_cobro_alquiler_3,
    es_flota,
  } = req.body;

  if (es_flota) {
    return await postContratoFlota(req, res);
  }

  console.log(req.body);
  let alquileresVigentes;
  let NroAsiento_alquiler_deuda;
  let NroAsientoSecundario_alquiler_deuda;
  let NroAsiento_alquiler_pago;
  let NroAsientoSecundario_alquiler_pago;
  let NroAsiento_deposito_deuda;
  let NroAsientoSecundario_deposito_deuda;
  let NroAsiento_deposito_pago;
  let NroAsientoSecundario_deposito_pago;
  let cuentaIV21;
  let cuentaIV21_2;
  let cuentaALQU;
  let cuentaALQU_2;
  let cuentaDEPO;
  let cuentaDEP2;
  let idContrato;
  let CUIT;
  let no_es_chofer;
  let esEmpresa = false;
  let id_factura;
  let cuenta_contable_forma_cobro_contrato;
  let cuenta_secundaria_forma_cobro_contrato;
  let cuenta_contable_forma_cobro_contrato_2;
  let cuenta_secundaria_forma_cobro_contrato_2;
  let cuenta_contable_forma_cobro_contrato_3;
  let cuenta_secundaria_forma_cobro_contrato_3;

  let cuenta_contable_forma_cobro_alquiler_1;
  let cuenta_secundaria_forma_cobro_alquiler_1;
  let cuenta_contable_forma_cobro_alquiler_2;
  let cuenta_secundaria_forma_cobro_alquiler_2;
  let cuenta_contable_forma_cobro_alquiler_3;
  let cuenta_secundaria_forma_cobro_alquiler_3;
  let contratosVigentes;
  let nro_recibo_alquiler;
  let nro_recibo_deposito;
  let fecha_desde_alquiler_parseada = formatearFechaISO(fecha_desde_alquiler);
  let fecha_hasta_alquiler_parseada = formatearFechaISO(fecha_hasta_alquiler);
  let fecha_desde_contrato_parseada = formatearFechaISO(fecha_desde_contrato);
  let fecha_hasta_contrato_parseada = formatearFechaISO(fecha_hasta_contrato);

  let importe_total_1_formateado = importe_total_1
    ? parseFloat(importe_total_1)
    : 0;
  let importe_total_2_formateado = importe_total_2
    ? parseFloat(importe_total_2)
    : 0;
  let importe_total_3_formateado = importe_total_3
    ? parseFloat(importe_total_3)
    : 0;

  const importe_total_pago_alquiler =
    importe_total_1_formateado +
    importe_total_2_formateado +
    importe_total_3_formateado;

  let deposito_formateado = deposito ? parseFloat(deposito) : 0;
  let deposito_2_formateado = deposito_2 ? parseFloat(deposito_2) : 0;
  let deposito_3_formateado = deposito_3 ? parseFloat(deposito_3) : 0;

  const deposito_total_pago =
    deposito_formateado + deposito_2_formateado + deposito_3_formateado;
  const importe_neto_alquiler_deuda = (
    parseFloat(debe_alquiler) / 1.21
  ).toFixed(2);
  const importe_iva_alquiler_deuda = (
    debe_alquiler - importe_neto_alquiler_deuda
  ).toFixed(2);

  //verificar campos obligatorios
  const camposObligatorios = ["fecha_desde_contrato", "fecha_hasta_contrato"];
  const campoFaltante = verificarCamposObligatorios(
    req.body,
    camposObligatorios,
    "cliente",
  );
  let dominio;
  if (campoFaltante) {
    return res.send({
      status: false,
      message: `Falta completar el campo obligatorio: ${campoFaltante}`,
    });
  }

  //si adeuda deposito/alquiler debe aclarar e importe
  if (ingresa_alquiler && !debe_alquiler) {
    return res.send({
      status: false,
      message: "Debe aclarar el importe que se adeuda de alquiler",
    });
  }

  if (ingresa_deposito && !debe_deposito) {
    return res.send({
      status: false,
      message: "Debe aclarar el importe que se adeuda de depósito",
    });
  }
  //buscar el estado del cliente
  try {
    let estadoCliente = await verificarCliente(id_cliente);
    if (estadoCliente?.length)
      return res.send({ status: false, message: estadoCliente });
  } catch (error) {
    const { body } = handleError(error, "Estado del cliente", acciones.get);
    return res.send(body);
  }
  //buscar CUIT del cliente
  try {
    const result = await giama_renting.query(
      "SELECT nro_documento, no_es_chofer, razon_social FROM clientes WHERE id = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id_cliente],
      },
    );
    if (result[0]["nro_documento"]) CUIT = result[0]["nro_documento"];
    if (result[0]["no_es_chofer"]) no_es_chofer = result[0]["no_es_chofer"];
    esEmpresa = !!result[0]["razon_social"];
  } catch (error) {
    const { body } = handleError(error, "documento del cliente", acciones.get);
    return res.send(body);
  }
  //buscar el estado del vehículo
  try {
    let estadoVehiculo = await verificarEstadoVehiculo(id_vehiculo);
    if (estadoVehiculo?.length)
      return res.send({ status: false, message: estadoVehiculo });
  } catch (error) {
    const { body } = handleError(error, "Estado del vehículo", acciones.get);
    return res.send(body);
  }
  //buscar si el cliente tiene un contrato vigente en fechas seleccionadas
  if (no_es_chofer == 0) {
    try {
      const result = await giama_renting.query(
        `
    SELECT fecha_desde, fecha_hasta 
    FROM contratos_alquiler 
    WHERE id_cliente = ?
      AND fecha_desde <= ? 
      AND fecha_hasta >= ? 
    `,
        {
          type: QueryTypes.SELECT,
          replacements: [
            id_cliente,
            fecha_hasta_contrato_parseada,
            fecha_desde_contrato_parseada,
          ],
        },
      );
      if (result.length > 0) {
        return res.send({
          status: false,
          message:
            "El cliente ya tiene un contrato en las fechas seleccionadas",
        });
      }
    } catch (error) {
      const { body } = handleError(
        error,
        "Contratos del cliente",
        acciones.get,
      );
      return res.send(body);
    }
  }
  //buscar si el vehiculo está vendido // dominio del vehiculo
  try {
    const result = await giama_renting.query(
      "SELECT fecha_venta, dominio, dominio_provisorio FROM vehiculos WHERE id = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id_vehiculo],
      },
    );
    if (result[0]["fecha_venta"]) {
      return res.send({
        status: false,
        message: "El vehículo se encuentra vendido",
      });
    }
    if (result[0]["dominio"]) dominio = result[0]["dominio"];
    else if (result[0]["dominio_provisorio"] && !result[0]["dominio"])
      dominio = result[0]["dominio_provisorio"];
    else dominio = "SIN DOMINIO";
  } catch (error) {
    console.log(error);
    const { body } = handleError(
      error,
      "Fecha de venta del vehiculo",
      acciones.get,
    );
    return res.send(body);
  }
  //buscar si el vehiculo está reservado (en la tabla contratos por id) en las fechas seleccionadas
  try {
    const result = await giama_renting.query(
      "SELECT fecha_desde, fecha_hasta FROM contratos_alquiler WHERE id_vehiculo = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id_vehiculo],
      },
    );
    alquileresVigentes = result;
    const parseDate = (str) => new Date(str);
    const nuevaDesde = parseDate(fecha_desde_alquiler);
    const nuevaHasta = parseDate(fecha_hasta_alquiler);
    console.log(nuevaDesde);
    console.log(nuevaHasta);
    // Recorremos los alquileres existentes y verificamos si se superponen
    const hayConflicto = alquileresVigentes?.some(
      ({ fecha_desde, fecha_hasta }) => {
        const desdeExistente = parseDate(fecha_desde);
        const hastaExistente = parseDate(fecha_hasta);

        return nuevaDesde <= hastaExistente && desdeExistente <= nuevaHasta;
      },
    );

    if (hayConflicto) {
      return res.send({
        status: false,
        message:
          "El vehículo ya está contratado en alguna de las fechas seleccionadas.",
      });
    }
  } catch (error) {
    console.log(error);
    const { body } = handleError(
      error,
      "alquileres del vehiculo",
      acciones.get,
    );
    return res.send(body);
  }

  if (
    ingresa_alquiler == 1 &&
    (!fecha_desde_alquiler || !fecha_hasta_alquiler)
  ) {
    return res.send({
      status: false,
      message:
        "Debe especificar que no ingresa alquiler. Faltan datos para el ingreso del mismo.",
    });
  }

  //OBTENGO CUENTAS CONTABLES DE FORMAS COBRO
  try {
    if (id_forma_cobro_contrato) {
      cuenta_contable_forma_cobro_contrato = await getCuentaContableFormaCobro(
        id_forma_cobro_contrato,
      );
      cuenta_secundaria_forma_cobro_contrato =
        await getCuentaSecundariaFormaCobro(id_forma_cobro_contrato);
    }
    if (id_forma_cobro_contrato_2) {
      cuenta_contable_forma_cobro_contrato_2 =
        await getCuentaContableFormaCobro(id_forma_cobro_contrato_2);
      cuenta_secundaria_forma_cobro_contrato_2 =
        await getCuentaSecundariaFormaCobro(id_forma_cobro_contrato_2);
    }

    if (id_forma_cobro_contrato_3) {
      cuenta_contable_forma_cobro_contrato_3 =
        await getCuentaContableFormaCobro(id_forma_cobro_contrato_3);
      cuenta_secundaria_forma_cobro_contrato_3 =
        await getCuentaSecundariaFormaCobro(id_forma_cobro_contrato_3);
    }

    if (id_forma_cobro_alquiler_1) {
      cuenta_contable_forma_cobro_alquiler_1 =
        await getCuentaContableFormaCobro(id_forma_cobro_alquiler_1);
      cuenta_secundaria_forma_cobro_alquiler_1 =
        await getCuentaSecundariaFormaCobro(id_forma_cobro_alquiler_1);
    }

    if (id_forma_cobro_alquiler_2) {
      cuenta_contable_forma_cobro_alquiler_2 =
        await getCuentaContableFormaCobro(id_forma_cobro_alquiler_2);
      cuenta_secundaria_forma_cobro_alquiler_2 =
        await getCuentaSecundariaFormaCobro(id_forma_cobro_alquiler_2);
    }

    if (id_forma_cobro_alquiler_3) {
      cuenta_contable_forma_cobro_alquiler_3 =
        await getCuentaContableFormaCobro(id_forma_cobro_alquiler_3);
      cuenta_secundaria_forma_cobro_alquiler_3 =
        await getCuentaSecundariaFormaCobro(id_forma_cobro_alquiler_3);
    }
  } catch (error) {
    console.log(error);
    const { body } = handleError(error, "parámetro");
    return res.send(body);
  }
  //OBTENGO NUMEROS DE CUENTA IV21, IV21_2, ALQU, ALQU_2, DEPO Y DEP2
  try {
    cuentaIV21 = await getParametro("IV21");
    cuentaIV21_2 = await getParametro("IV22");
    cuentaALQU = await getParametro("ALQU");
    cuentaALQU_2 = await getParametro("ALQ2");
    cuentaDEPO = await getParametro("DEPO");
    cuentaDEP2 = await getParametro("DEP2");
    if (esEmpresa) {
      cuentaALQU = mapCuentaPorEmpresaYConcepto({
        esEmpresa,
        tipo: "alquiler",
        cuentaActual: cuentaALQU,
      });
      cuentaALQU_2 = mapCuentaPorEmpresaYConcepto({
        esEmpresa,
        tipo: "alquiler",
        cuentaActual: cuentaALQU_2,
      });
    }
  } catch (error) {
    console.log(error);
    const { body } = handleError(error, "parámetro");
    return res.send(body);
  }
  if (ingresa_alquiler == 1 && debe_alquiler > 0) {
    //buscar si el vehiculo está alquilado (en la tabla alquileres por id) en las fechas seleccionadas
    try {
      const result = await giama_renting.query(
        `SELECT fecha_desde, 
      fecha_hasta
      FROM alquileres 
      WHERE id_vehiculo = ? AND anulado = 0`,
        {
          type: QueryTypes.SELECT,
          replacements: [id_vehiculo],
        },
      );
      alquileresVigentes = result;
      const parseDate = (str) => new Date(str);
      const nuevaDesde = parseDate(fecha_desde_alquiler);
      const nuevaHasta = parseDate(fecha_hasta_alquiler);

      // Recorremos los alquileres existentes y verificamos si se superponen
      const hayConflicto = alquileresVigentes?.some(
        ({ fecha_desde, fecha_hasta }) => {
          const desdeExistente = parseDate(fecha_desde);
          const hastaExistente = parseDate(fecha_hasta);

          return nuevaDesde <= hastaExistente && desdeExistente <= nuevaHasta;
        },
      );

      if (hayConflicto) {
        return res.send({
          status: false,
          message:
            "El vehículo ya está alquilado en alguna de las fechas seleccionadas.",
        });
      }
    } catch (error) {
      console.log(error);
      const { body } = handleError(
        error,
        "Alquileres del vehiculo",
        acciones.get,
      );
      return res.send(body);
    }
  }

  if (ingresa_alquiler == 1 && debe_alquiler > 0) {
    //creo numeros de asiento alquiler
    try {
      NroAsiento_alquiler_deuda = await getNumeroAsiento();
      NroAsientoSecundario_alquiler_deuda = await getNumeroAsiento();
      NroAsiento_alquiler_pago = await getNumeroAsiento();
      NroAsientoSecundario_alquiler_pago = await getNumeroAsiento();
    } catch (error) {
      console.log(error);
      const { body } = handleError(error, "número de asiento");
      return res.send(body);
    }
  }

  if (ingresa_deposito == 1) {
    //creo numeros de asiento deposito
    try {
      NroAsiento_deposito_deuda = await getNumeroAsiento();
      NroAsientoSecundario_deposito_deuda = await getNumeroAsiento();
      NroAsiento_deposito_pago = await getNumeroAsiento();
      NroAsientoSecundario_deposito_pago = await getNumeroAsiento();
    } catch (error) {
      console.log(error);
      const { body } = handleError(error, "número de asiento");
      return res.send(body);
    }
  }
  const transaction_giama_renting = await giama_renting.transaction();
  const transaction_pa7_giama_renting = await pa7_giama_renting.transaction();
  try {
    const [result] = await giama_renting.query(
      `INSERT INTO contratos_alquiler 
        (id_vehiculo, id_cliente, fecha_desde, fecha_hasta, hora_desde, hora_hasta, deposito_garantia,
        nro_asiento, fecha_contrato) VALUES (?,?,?,?,?,?,?,?,?)`,
      {
        type: QueryTypes.INSERT,
        replacements: [
          id_vehiculo,
          id_cliente,
          fecha_desde_contrato_parseada,
          fecha_hasta_contrato_parseada,
          hora_desde_contrato || "00:00:00",
          hora_hasta_contrato || "00:00:00",
          debe_deposito ? debe_deposito : null,
          NroAsiento_deposito_deuda ? NroAsiento_deposito_deuda : null,
          getTodayDate(),
        ],
        transaction: transaction_giama_renting,
      },
    );
    idContrato = result;
    //cambio el estado del vehiculo a "listo para alquilar" (2)
    await giama_renting.query(
      "UPDATE vehiculos SET estado_actual = 2 WHERE id = ?",
      {
        type: QueryTypes.UPDATE,
        replacements: [id_vehiculo],
        transaction: transaction_giama_renting,
      },
    );
    let concepto_deuda_alquiler = `Alquiler - ${apellido_cliente} - desde: ${formatearFechaISOText(
      fecha_desde_alquiler,
    )} hasta: ${formatearFechaISOText(fecha_hasta_alquiler)} CUIT/CUIL: ${CUIT}- 
    ASIENTO: ${NroAsiento_alquiler_deuda}`;

    let concepto_deuda_alquiler_FACTURA = `Alquiler - ${apellido_cliente} - desde: ${formatearFechaISOText(
      fecha_desde_alquiler,
    )} hasta: ${formatearFechaISOText(fecha_hasta_alquiler)} CUIT/CUIL: ${CUIT} DOMINIO: ${dominio} 
    Observación: ${observacion}`;

    let concepto_pago_alquiler = `(PAGO) Alquiler - ${apellido_cliente} - desde: ${formatearFechaISOText(
      fecha_desde_alquiler,
    )} hasta: ${formatearFechaISOText(fecha_hasta_alquiler)} CUIT/CUIL: ${CUIT}- 
    ASIENTO: ${NroAsiento_alquiler_pago}`;
    let concepto_deuda_deposito = `Deposito en garantía - Dominio: ${dominio} CUIT/CUIL: ${CUIT} - 
    ASIENTO: ${NroAsiento_deposito_deuda}`;
    let concepto_pago_deposito = `(PAGO) Deposito en garantía - Dominio: ${dominio} CUIT/CUIL: ${CUIT} - 
    ASIENTO: ${NroAsiento_deposito_pago}`;
    //inserto factura
    if (ingresa_alquiler === 1 && debe_alquiler > 0) {
      id_factura = await insertFactura(
        id_cliente,
        debe_alquiler_neto,
        debe_alquiler_iva,
        debe_alquiler,
        usuario,
        NroAsiento_alquiler_deuda,
        NroAsientoSecundario_alquiler_deuda,
        concepto_deuda_alquiler_FACTURA,
        transaction_giama_renting,
        transaction_pa7_giama_renting,
        fecha_factura_alquiler,
      );
    }

    //inserto recibo alquiler

    if (ingresa_alquiler == 1 && importe_total_pago_alquiler > 0) {
      nro_recibo_alquiler = await insertRecibo(
        fecha_recibo_alquiler,
        concepto_pago_alquiler,
        importe_total_pago_alquiler,
        usuario,
        id_cliente,
        id_vehiculo,
        idContrato,
        null,
        id_forma_cobro_alquiler_1 ? id_forma_cobro_alquiler_1 : null,
        id_forma_cobro_alquiler_2 ? id_forma_cobro_alquiler_2 : null,
        id_forma_cobro_alquiler_3 ? id_forma_cobro_alquiler_3 : null,
        transaction_giama_renting,
        importe_total_2_formateado > 0 ? importe_total_2_formateado : null,
        importe_total_3_formateado > 0 ? importe_total_3_formateado : null,
        importe_total_1_formateado > 0 ? importe_total_1_formateado : null,
      );
    }

    //inserto recibo del depósito del contrato
    if (ingresa_deposito == 1 && deposito_total_pago > 0) {
      nro_recibo_deposito = await insertRecibo(
        fecha_recibo_deposito,
        concepto_pago_deposito,
        deposito_total_pago,
        usuario,
        id_cliente,
        id_vehiculo,
        idContrato,
        null,
        id_forma_cobro_contrato ? id_forma_cobro_contrato : null,
        id_forma_cobro_contrato_2 ? id_forma_cobro_contrato_2 : null,
        id_forma_cobro_contrato_3 ? id_forma_cobro_contrato_3 : null,
        transaction_giama_renting,
        deposito_2_formateado > 0 ? deposito_2_formateado : null,
        deposito_3_formateado > 0 ? deposito_3_formateado : null,
        deposito_formateado > 0 ? deposito_formateado : null,
      );
    }
    //inserto alquiler
    if (ingresa_alquiler == 1 && debe_alquiler > 0) {
      await insertAlquiler({
        id_vehiculo: id_vehiculo,
        id_cliente: id_cliente,
        fecha_desde_alquiler: fecha_desde_alquiler_parseada,
        fecha_hasta_alquiler: fecha_hasta_alquiler_parseada,
        importe_neto: debe_alquiler_neto,
        importe_iva: debe_alquiler_iva,
        importe_total: debe_alquiler,
        NroAsiento: NroAsiento_alquiler_deuda,
        observacion: observacion,
        id_contrato: idContrato,
        transaction: transaction_giama_renting,
        id_factura_pa6: id_factura ? id_factura : null,
        fecha_alquiler: fecha_factura_alquiler,
      });
    }

    //se insertan los pagos del alquiler

    if (importe_total_pago_alquiler > 0) {
      if (id_forma_cobro_alquiler_1) {
        await insertPago(
          id_cliente,
          fecha_recibo_alquiler,
          usuario,
          id_forma_cobro_alquiler_1,
          importe_total_1_formateado,
          nro_recibo_alquiler,
          observacion,
          NroAsiento_alquiler_pago,
          transaction_giama_renting,
        );
      }

      if (id_forma_cobro_alquiler_2) {
        await insertPago(
          id_cliente,
          fecha_recibo_alquiler,
          usuario,
          id_forma_cobro_alquiler_2,
          importe_total_2_formateado,
          nro_recibo_alquiler,
          observacion,
          NroAsiento_alquiler_pago,
          transaction_giama_renting,
        );
      }

      if (id_forma_cobro_alquiler_3) {
        await insertPago(
          id_cliente,
          fecha_recibo_alquiler,
          usuario,
          id_forma_cobro_alquiler_3,
          importe_total_3_formateado,
          nro_recibo_alquiler,
          observacion,
          NroAsiento_alquiler_pago,
          transaction_giama_renting,
        );
      }
    }

    //se insertan los pagos del deposito
    if (deposito_total_pago > 0) {
      if (id_forma_cobro_contrato) {
        await insertPago(
          id_cliente,
          fecha_recibo_deposito,
          usuario,
          id_forma_cobro_contrato,
          deposito_formateado,
          nro_recibo_deposito,
          observacion,
          NroAsiento_deposito_pago,
          transaction_giama_renting,
        );
      }
      if (id_forma_cobro_contrato_2) {
        await insertPago(
          id_cliente,
          fecha_recibo_deposito,
          usuario,
          id_forma_cobro_contrato_2,
          deposito_2_formateado,
          nro_recibo_deposito,
          observacion,
          NroAsiento_deposito_pago,
          transaction_giama_renting,
        );
      }
      if (id_forma_cobro_contrato_3) {
        await insertPago(
          id_cliente,
          fecha_recibo_deposito,
          usuario,
          id_forma_cobro_contrato_3,
          deposito_3_formateado,
          nro_recibo_deposito,
          observacion,
          NroAsiento_deposito_pago,
          transaction_giama_renting,
        );
      }
    }

    //movimientos contables
    if (ingresa_alquiler == 1 && debe_alquiler > 0) {
      //por la deuda
      await asientoContable(
        "c_movimientos",
        NroAsiento_alquiler_deuda,
        110310, //"cuenta_nueva",
        "D",
        debe_alquiler,
        concepto_deuda_alquiler,
        transaction_pa7_giama_renting,
        null,
        fecha_factura_alquiler,
        NroAsientoSecundario_alquiler_deuda,
        null,
      );
      await asientoContable(
        "c_movimientos",
        NroAsiento_alquiler_deuda,
        cuentaALQU,
        "H",
        importe_neto_alquiler_deuda,
        concepto_deuda_alquiler,
        transaction_pa7_giama_renting,
        null,
        fecha_factura_alquiler,
        NroAsientoSecundario_alquiler_deuda,
        null,
      );
      await asientoContable(
        "c_movimientos",
        NroAsiento_alquiler_deuda,
        cuentaIV21,
        "H",
        importe_iva_alquiler_deuda,
        concepto_deuda_alquiler,
        transaction_pa7_giama_renting,
        null,
        fecha_factura_alquiler,
        NroAsientoSecundario_alquiler_deuda,
        null,
      );
      //mov secundarios
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario_alquiler_deuda,
        110310, //"cuenta_nueva_secundaria",
        "D",
        debe_alquiler,
        concepto_deuda_alquiler,
        transaction_pa7_giama_renting,
        null,
        fecha_factura_alquiler,
        null,
        null,
      );
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario_alquiler_deuda,
        cuentaALQU_2,
        "H",
        importe_neto_alquiler_deuda,
        concepto_deuda_alquiler,
        transaction_pa7_giama_renting,
        null,
        fecha_factura_alquiler,
        null,
        null,
      );
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario_alquiler_deuda,
        cuentaIV21_2,
        "H",
        importe_iva_alquiler_deuda,
        concepto_deuda_alquiler,
        transaction_pa7_giama_renting,
        null,
        fecha_factura_alquiler,
        null,
        null,
      );

      //por el pago
      if (importe_total_pago_alquiler > 0) {
        if (cuenta_contable_forma_cobro_alquiler_1) {
          await asientoContable(
            "c_movimientos",
            NroAsiento_alquiler_pago,
            cuenta_contable_forma_cobro_alquiler_1,
            "D",
            importe_total_1_formateado,
            concepto_pago_alquiler,
            transaction_pa7_giama_renting,
            nro_recibo_alquiler,
            fecha_recibo_alquiler,
            NroAsientoSecundario_alquiler_pago,
            null,
          );
        }
        if (cuenta_contable_forma_cobro_alquiler_2) {
          await asientoContable(
            "c_movimientos",
            NroAsiento_alquiler_pago,
            cuenta_contable_forma_cobro_alquiler_2,
            "D",
            importe_total_2_formateado,
            concepto_pago_alquiler,
            transaction_pa7_giama_renting,
            nro_recibo_alquiler,
            fecha_recibo_alquiler,
            NroAsientoSecundario_alquiler_pago,
            null,
          );
        }
        if (cuenta_contable_forma_cobro_alquiler_3) {
          await asientoContable(
            "c_movimientos",
            NroAsiento_alquiler_pago,
            cuenta_contable_forma_cobro_alquiler_3,
            "D",
            importe_total_3_formateado,
            concepto_pago_alquiler,
            transaction_pa7_giama_renting,
            nro_recibo_alquiler,
            fecha_recibo_alquiler,
            NroAsientoSecundario_alquiler_pago,
            null,
          );
        }
        if (
          cuenta_contable_forma_cobro_alquiler_1 ||
          cuenta_contable_forma_cobro_alquiler_2 ||
          cuenta_contable_forma_cobro_alquiler_3
        ) {
          await asientoContable(
            "c_movimientos",
            NroAsiento_alquiler_pago,
            110310, //"cuenta_nueva",
            "H",
            importe_total_pago_alquiler,
            concepto_pago_alquiler,
            transaction_pa7_giama_renting,
            nro_recibo_alquiler,
            fecha_recibo_alquiler,
            NroAsientoSecundario_alquiler_pago,
          );
        }

        //movimientos contables secundarios (por el pago del alquiler)
        if (cuenta_secundaria_forma_cobro_alquiler_1) {
          await asientoContable(
            "c2_movimientos",
            NroAsientoSecundario_alquiler_pago,
            cuenta_secundaria_forma_cobro_alquiler_1,
            "D",
            importe_total_1,
            concepto_pago_alquiler,
            transaction_pa7_giama_renting,
            nro_recibo_alquiler,
            fecha_recibo_alquiler,
          );
        }
        if (cuenta_secundaria_forma_cobro_alquiler_2) {
          await asientoContable(
            "c2_movimientos",
            NroAsientoSecundario_alquiler_pago,
            cuenta_secundaria_forma_cobro_alquiler_2,
            "D",
            importe_total_2,
            concepto_pago_alquiler,
            transaction_pa7_giama_renting,
            nro_recibo_alquiler,
            fecha_recibo_alquiler,
          );
        }
        if (cuenta_secundaria_forma_cobro_alquiler_3) {
          await asientoContable(
            "c2_movimientos",
            NroAsientoSecundario_alquiler_pago,
            cuenta_secundaria_forma_cobro_alquiler_3,
            "D",
            importe_total_3,
            concepto_pago_alquiler,
            transaction_pa7_giama_renting,
            nro_recibo_alquiler,
            fecha_recibo_alquiler,
          );
        }
        if (
          cuenta_secundaria_forma_cobro_alquiler_1 ||
          cuenta_secundaria_forma_cobro_alquiler_2 ||
          cuenta_secundaria_forma_cobro_alquiler_3
        ) {
          await asientoContable(
            "c2_movimientos",
            NroAsientoSecundario_alquiler_pago,
            110310, //"cuenta_nueva_secundaria",
            "H",
            importe_total_pago_alquiler,
            concepto_pago_alquiler,
            transaction_pa7_giama_renting,
            nro_recibo_alquiler,
            fecha_recibo_alquiler,
          );
        }
      }
    }
    if (ingresa_deposito == 1) {
      //por la deuda

      await asientoContable(
        "c_movimientos",
        NroAsiento_deposito_deuda,
        110310, //"cuenta_nueva",
        "D",
        debe_deposito,
        concepto_deuda_deposito,
        transaction_pa7_giama_renting,
        null,
        fecha_deuda_deposito,
        NroAsientoSecundario_deposito_deuda,
        null,
      );
      await asientoContable(
        "c_movimientos",
        NroAsiento_deposito_deuda,
        cuentaDEPO,
        "H",
        debe_deposito,
        concepto_deuda_deposito,
        transaction_pa7_giama_renting,
        null,
        fecha_deuda_deposito,
        NroAsientoSecundario_deposito_deuda,
        null,
      );
      //mov secundarios
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario_deposito_deuda,
        110310, //"cuenta_nueva_secundaria",
        "D",
        debe_deposito,
        concepto_deuda_deposito,
        transaction_pa7_giama_renting,
        null,
        fecha_deuda_deposito,
        null,
        null,
      );
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario_deposito_deuda,
        cuentaDEP2,
        "H",
        debe_deposito,
        concepto_deuda_deposito,
        transaction_pa7_giama_renting,
        null,
        fecha_deuda_deposito,
        null,
        null,
      );

      //por el pago
      if (deposito_total_pago > 0) {
        if (cuenta_contable_forma_cobro_contrato) {
          await asientoContable(
            "c_movimientos",
            NroAsiento_deposito_pago,
            cuenta_contable_forma_cobro_contrato,
            "D",
            deposito_formateado,
            concepto_pago_deposito,
            transaction_pa7_giama_renting,
            nro_recibo_deposito,
            fecha_recibo_deposito,
            NroAsientoSecundario_deposito_pago,
          );
        }
        if (cuenta_contable_forma_cobro_contrato_2) {
          await asientoContable(
            "c_movimientos",
            NroAsiento_deposito_pago,
            cuenta_contable_forma_cobro_contrato_2,
            "D",
            deposito_2_formateado,
            concepto_pago_deposito,
            transaction_pa7_giama_renting,
            nro_recibo_deposito,
            fecha_recibo_deposito,
            NroAsientoSecundario_deposito_pago,
          );
        }
        if (cuenta_contable_forma_cobro_contrato_3) {
          await asientoContable(
            "c_movimientos",
            NroAsiento_deposito_pago,
            cuenta_contable_forma_cobro_contrato_3,
            "D",
            deposito_3_formateado,
            concepto_pago_deposito,
            transaction_pa7_giama_renting,
            nro_recibo_deposito,
            fecha_recibo_deposito,
            NroAsientoSecundario_deposito_pago,
          );
        }
        await asientoContable(
          "c_movimientos",
          NroAsiento_deposito_pago,
          110310, //"cuenta_nueva",
          "H",
          deposito_total_pago,
          concepto_pago_deposito,
          transaction_pa7_giama_renting,
          nro_recibo_deposito,
          fecha_recibo_deposito,
          NroAsientoSecundario_deposito_pago,
        );
        //movimientos contables secundarios
        if (cuenta_secundaria_forma_cobro_contrato) {
          await asientoContable(
            "c2_movimientos",
            NroAsientoSecundario_deposito_pago,
            cuenta_secundaria_forma_cobro_contrato,
            "D",
            deposito_formateado,
            concepto_pago_deposito,
            transaction_pa7_giama_renting,
            nro_recibo_deposito,
            fecha_recibo_deposito,
          );
        }
        if (cuenta_secundaria_forma_cobro_contrato_2) {
          await asientoContable(
            "c2_movimientos",
            NroAsientoSecundario_deposito_pago,
            cuenta_secundaria_forma_cobro_contrato_2,
            "D",
            deposito_2_formateado,
            concepto_pago_deposito,
            transaction_pa7_giama_renting,
            nro_recibo_deposito,
            fecha_recibo_deposito,
          );
        }
        if (cuenta_secundaria_forma_cobro_contrato_3) {
          await asientoContable(
            "c2_movimientos",
            NroAsientoSecundario_deposito_pago,
            cuenta_secundaria_forma_cobro_contrato_3,
            "D",
            deposito_3_formateado,
            concepto_pago_deposito,
            transaction_pa7_giama_renting,
            nro_recibo_deposito,
            fecha_recibo_deposito,
          );
        }
        if (
          cuenta_secundaria_forma_cobro_contrato ||
          cuenta_secundaria_forma_cobro_contrato_2 ||
          cuenta_secundaria_forma_cobro_contrato_3
        ) {
          await asientoContable(
            "c2_movimientos",
            NroAsientoSecundario_deposito_pago,
            110310, //"cuenta_nueva_secundaria",
            "H",
            deposito_total_pago,
            concepto_pago_deposito,
            transaction_pa7_giama_renting,
            nro_recibo_deposito,
            fecha_recibo_deposito,
          );
        }
      }
    }

    await transaction_giama_renting.commit();
    await transaction_pa7_giama_renting.commit();
    return res.send({
      nro_recibo_alquiler: nro_recibo_alquiler,
      nro_recibo_deposito: nro_recibo_deposito,
      status: true,
      message: "Contrato y alquiler ingresados con éxito",
    });
  } catch (error) {
    if (transaction_giama_renting) await transaction_giama_renting.rollback();
    if (transaction_pa7_giama_renting)
      await transaction_pa7_giama_renting.rollback();
    const { body } = handleError(error, "Contrato alquiler");
    return res.send(body);
  }
};

export const postContratoFlotaSinAlquiler = async (req, res) => {
  const {
    id_cliente,
    vehiculos_flota,
    fecha_desde_contrato,
    fecha_hasta_contrato,
  } = req.body;

  if (
    !id_cliente ||
    !vehiculos_flota?.length ||
    !fecha_desde_contrato ||
    !fecha_hasta_contrato
  ) {
    return res.send({
      status: false,
      message:
        "Faltan datos obligatorios (fechas, cliente o vehículos) para registrar la flota.",
    });
  }

  const fecha_desde_contrato_parseada = formatearFechaISO(fecha_desde_contrato);
  const fecha_hasta_contrato_parseada = formatearFechaISO(fecha_hasta_contrato);

  try {
    const estadoCliente = await verificarCliente(id_cliente);
    if (estadoCliente?.length) {
      return res.send({ status: false, message: estadoCliente });
    }
  } catch (error) {
    const { body } = handleError(error, "Estado del cliente", acciones.get);
    return res.send(body);
  }

  let transaction_giama_renting;
  try {
    transaction_giama_renting = await giama_renting.transaction();

    for (let i = 0; i < vehiculos_flota.length; i++) {
      const id_vehiculo = vehiculos_flota[i];

      const resultVehiculo = await giama_renting.query(
        "SELECT v.fecha_venta, v.dominio, v.dominio_provisorio FROM vehiculos v WHERE v.id = ?",
        {
          type: QueryTypes.SELECT,
          replacements: [id_vehiculo],
          transaction: transaction_giama_renting,
        },
      );

      if (!resultVehiculo.length) {
        throw new Error(`No se encontró el vehículo ID ${id_vehiculo}.`);
      }

      if (resultVehiculo[0]["fecha_venta"]) {
        throw new Error(`El vehículo ID ${id_vehiculo} se encuentra vendido.`);
      }

      const dominio =
        resultVehiculo[0]["dominio"] ||
        resultVehiculo[0]["dominio_provisorio"] ||
        "SIN DOMINIO";

      const resultContratos = await giama_renting.query(
        "SELECT fecha_desde, fecha_hasta FROM contratos_alquiler WHERE id_vehiculo = ?",
        {
          type: QueryTypes.SELECT,
          replacements: [id_vehiculo],
          transaction: transaction_giama_renting,
        },
      );

      const parseDate = (str) => new Date(str);
      const nuevaDesde = parseDate(fecha_desde_contrato);
      const nuevaHasta = parseDate(fecha_hasta_contrato);

      const hayConflicto = resultContratos.some(
        ({ fecha_desde, fecha_hasta }) => {
          const desdeExistente = parseDate(fecha_desde);
          const hastaExistente = parseDate(fecha_hasta);
          return nuevaDesde <= hastaExistente && desdeExistente <= nuevaHasta;
        },
      );

      if (hayConflicto) {
        throw new Error(
          `El vehículo ${dominio} ya tiene un contrato en las fechas seleccionadas.`,
        );
      }

      await giama_renting.query(
        "INSERT INTO contratos_alquiler (id_vehiculo, id_cliente, fecha_desde, fecha_hasta, hora_desde, hora_hasta, deposito_garantia, fecha_contrato) VALUES (?,?,?,?,?,?,?,?)",
        {
          type: QueryTypes.INSERT,
          replacements: [
            id_vehiculo,
            id_cliente,
            fecha_desde_contrato_parseada,
            fecha_hasta_contrato_parseada,
            req.body.hora_desde_contrato || "00:00:00",
            req.body.hora_hasta_contrato || "00:00:00",
            0, // deposito_garantia = 0 para flotas
            formatearFechaISO(new Date()), // fecha_contrato
          ],
          transaction: transaction_giama_renting,
        },
      );

      await giama_renting.query(
        "UPDATE vehiculos SET estado_actual = 2 WHERE id = ?",
        {
          type: QueryTypes.UPDATE,
          replacements: [id_vehiculo],
          transaction: transaction_giama_renting,
        },
      );
    }

    await transaction_giama_renting.commit();

    return res.send({
      status: true,
      message:
        "Contratos de flota registrados exitosamente (sin alquiler ni factura).",
    });
  } catch (error) {
    console.log("Error en postContratoFlotaSinAlquiler:", error);

    if (transaction_giama_renting && !transaction_giama_renting.finished) {
      await transaction_giama_renting.rollback();
    }

    return res.send({
      status: false,
      message:
        error.message || "Error al generar contratos de flota sin alquiler",
    });
  }
};

export const postContratoFlota = async (req, res) => {
  if (Number(req.body.ingresa_alquiler ?? 1) === 0) {
    return await postContratoFlotaSinAlquiler(req, res);
  }

  const {
    id_cliente,
    vehiculos_flota,
    fecha_desde_contrato,
    fecha_hasta_contrato,
    fecha_desde_alquiler,
    fecha_hasta_alquiler,
    debe_alquiler,
    importe_total_1,
    usuario,
    apellido_cliente,
  } = req.body;

  if (
    !id_cliente ||
    !vehiculos_flota?.length ||
    !fecha_desde_contrato ||
    !fecha_hasta_contrato ||
    !fecha_desde_alquiler ||
    !fecha_hasta_alquiler
  ) {
    return res.send({
      status: false,
      message:
        "Faltan datos obligatorios (fechas, cliente o vehículos) para registrar la flota.",
    });
  }

  let fecha_desde_contrato_parseada = formatearFechaISO(fecha_desde_contrato);
  let fecha_hasta_contrato_parseada = formatearFechaISO(fecha_hasta_contrato);
  let fecha_desde_alquiler_parseada = formatearFechaISO(fecha_desde_alquiler);
  let fecha_hasta_alquiler_parseada = formatearFechaISO(fecha_hasta_alquiler);

  let CUIT;

  // --- VALIDACIONES INICIALES ---
  // 1. Buscar el estado del cliente (Empresa)
  try {
    let estadoCliente = await verificarCliente(id_cliente);
    if (estadoCliente?.length) {
      return res.send({ status: false, message: estadoCliente });
    }
  } catch (error) {
    const { body } = handleError(error, "Estado del cliente", acciones.get);
    return res.send(body);
  }

  // 2. Buscar CUIT del cliente (Empresa)
  try {
    const result = await giama_renting.query(
      "SELECT nro_documento FROM clientes WHERE id = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id_cliente],
      },
    );
    if (result[0] && result[0]["nro_documento"]) {
      CUIT = result[0]["nro_documento"];
    } else {
      return res.send({
        status: false,
        message: "La empresa no tiene un CUIT válido cargado.",
      });
    }
  } catch (error) {
    const { body } = handleError(error, "documento del cliente", acciones.get);
    return res.send(body);
  }

  // Parseamos el importe total enviado por el frontend (fuera del bucle)
  const importe_total_formateado = debe_alquiler
    ? parseFloat(debe_alquiler)
    : importe_total_1
      ? parseFloat(importe_total_1)
      : 0;
  if (importe_total_formateado <= 0) {
    return res.send({
      status: false,
      message: "El importe total debe ser mayor a 0 para facturar la flota.",
    });
  }

  const divisor = vehiculos_flota.length;
  let restanteTotal = importe_total_formateado;
  let restanteNeto = parseFloat((importe_total_formateado / 1.21).toFixed(2));

  let transaction_giama_renting;
  let transaction_pa7_giama_renting;
  try {
    // 1. Iniciar transacciones (giama_renting local y pa7_giama_renting para el facturador BA6)
    transaction_giama_renting = await giama_renting.transaction();
    transaction_pa7_giama_renting = await pa7_giama_renting.transaction();

    // Array para ir recolectando las patentes de todos los vehículos
    let patentesFlota = [];
    let facturaItems = [];

    // Detección de empresa y mapeo contable
    const resultClienteFlota = await giama_renting.query(
      "SELECT razon_social FROM clientes WHERE id = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id_cliente],
        transaction: transaction_giama_renting,
      },
    );
    const esEmpresaFlota = !!(
      resultClienteFlota.length && resultClienteFlota[0]["razon_social"]
    );

    let cuentaALQU = await getParametro("ALQU");
    let cuentaALQU_2 = await getParametro("ALQ2");
    let cuentaIV21 = await getParametro("IV21");
    let cuentaIV21_2 = await getParametro("IV22");

    if (esEmpresaFlota) {
      cuentaALQU = mapCuentaPorEmpresaYConcepto({
        esEmpresa: esEmpresaFlota,
        tipo: "alquiler",
        cuentaActual: cuentaALQU,
      });
      cuentaALQU_2 = mapCuentaPorEmpresaYConcepto({
        esEmpresa: esEmpresaFlota,
        tipo: "alquiler",
        cuentaActual: cuentaALQU_2,
      });
    }

    // Obtener números de asiento para los alquileres (deuda) y facturación
    let NroAsiento_deuda = await getNumeroAsiento();
    let NroAsientoSecundario_deuda = await getNumeroAsientoSecundario();

    // 2. Iterar por cada vehículo en vehiculos_flota
    for (let i = 0; i < divisor; i++) {
      const id_vehiculo = vehiculos_flota[i];
      try {
        const resultVehiculo = await giama_renting.query(
          "SELECT v.fecha_venta, v.dominio, v.dominio_provisorio, m.nombre as modelo_nombre FROM vehiculos v LEFT JOIN modelos m ON v.modelo = m.id WHERE v.id = ?",
          {
            type: QueryTypes.SELECT,
            replacements: [id_vehiculo],
            transaction: transaction_giama_renting,
          },
        );

        if (resultVehiculo[0]["fecha_venta"]) {
          throw new Error(
            `El vehículo ID ${id_vehiculo} se encuentra vendido.`,
          );
        }

        let dominio =
          resultVehiculo[0]["dominio"] ||
          resultVehiculo[0]["dominio_provisorio"] ||
          "SIN DOMINIO";
        let modeloStr = resultVehiculo[0]["modelo_nombre"] || "";
        patentesFlota.push(dominio);

        let itemTotal, itemNeto, itemIva;
        if (i === divisor - 1) {
          itemTotal = restanteTotal;
          itemNeto = restanteNeto;
          itemIva = parseFloat((itemTotal - itemNeto).toFixed(2));
        } else {
          itemTotal = parseFloat(
            (importe_total_formateado / divisor).toFixed(2),
          );
          itemNeto = parseFloat(
            (
              parseFloat((importe_total_formateado / 1.21).toFixed(2)) / divisor
            ).toFixed(2),
          );
          itemIva = parseFloat((itemTotal - itemNeto).toFixed(2));

          restanteTotal = parseFloat((restanteTotal - itemTotal).toFixed(2));
          restanteNeto = parseFloat((restanteNeto - itemNeto).toFixed(2));
        }

        facturaItems.push({
          descripcion: `Alquiler ${dominio} ${modeloStr}`,
          cantidad: 1,
          precioUnitario: itemNeto,
          porcentaje: 21,
          subtotal: itemTotal,
        });

        const resultContratos = await giama_renting.query(
          "SELECT fecha_desde, fecha_hasta FROM contratos_alquiler WHERE id_vehiculo = ?",
          {
            type: QueryTypes.SELECT,
            replacements: [id_vehiculo],
            transaction: transaction_giama_renting,
          },
        );

        const parseDate = (str) => new Date(str);
        const nuevaDesde = parseDate(fecha_desde_contrato);
        const nuevaHasta = parseDate(fecha_hasta_contrato);

        const hayConflicto = resultContratos.some(
          ({ fecha_desde, fecha_hasta }) => {
            const desdeExistente = parseDate(fecha_desde);
            const hastaExistente = parseDate(fecha_hasta);
            return nuevaDesde <= hastaExistente && desdeExistente <= nuevaHasta;
          },
        );

        if (hayConflicto) {
          throw new Error(
            `El vehículo ${dominio} ya tiene un contrato en las fechas seleccionadas.`,
          );
        }

        // --- PASO 3: INSERTAR CONTRATO Y ALQUILER ---
        // Insertamos el contrato "padre" para este auto en particular
        const [insertContrato] = await giama_renting.query(
          "INSERT INTO contratos_alquiler (id_vehiculo, id_cliente, fecha_desde, fecha_hasta, hora_desde, hora_hasta, deposito_garantia, fecha_contrato) VALUES (?,?,?,?,?,?,?,?)",
          {
            type: QueryTypes.INSERT,
            replacements: [
              id_vehiculo,
              id_cliente,
              fecha_desde_contrato_parseada,
              fecha_hasta_contrato_parseada,
              req.body.hora_desde_contrato || "00:00:00",
              req.body.hora_hasta_contrato || "00:00:00",
              0, // deposito_garantia = 0 para flotas
              formatearFechaISO(new Date()), // fecha_contrato
            ],
            transaction: transaction_giama_renting,
          },
        );

        let idContratoNuevo = insertContrato;

        // Insertamos el primer mes ("alquiler")
        await giama_renting.query(
          `INSERT INTO alquileres 
          (id_vehiculo, id_cliente, fecha_desde, fecha_hasta, importe_neto, importe_iva, importe_total, id_contrato, observacion, fecha_alquiler, nro_asiento) 
          VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
          {
            type: QueryTypes.INSERT,
            replacements: [
              id_vehiculo,
              id_cliente,
              fecha_desde_alquiler_parseada,
              fecha_hasta_alquiler_parseada,
              itemNeto,
              itemIva,
              itemTotal,
              idContratoNuevo,
              "Vehículo parte de Flota Empresarial",
              formatearFechaISO(new Date()), // Se factura el mismo día
              NroAsiento_deuda,
            ],
            transaction: transaction_giama_renting,
          },
        );

        // --- PASO 4: BLOQUEAR EL VEHÍCULO ---
        await giama_renting.query(
          "UPDATE vehiculos SET estado_actual = 2 WHERE id = ?",
          {
            type: QueryTypes.UPDATE,
            replacements: [id_vehiculo],
            transaction: transaction_giama_renting,
          },
        );
      } catch (error) {
        // Lanzamos el error hacia afuera para que el catch principal haga rollback de ambas bases de datos
        throw error;
      }
    }
    // 3. Generar contratos individuales finalizado

    // --- PASO 5: FACTURACIÓN Y ASIENTOS (AFUERA DEL BUCLE) ---

    // B) Insertar Factura en BA6 (por el total)
    let importe_neto_total = (importe_total_formateado / 1.21).toFixed(2);
    let importe_iva_total = (
      importe_total_formateado - importe_neto_total
    ).toFixed(2);

    const fechaDesdeSplit = fecha_desde_alquiler.split("-");
    const fechaHastaSplit = fecha_hasta_alquiler.split("-");
    const dominiosJuntos = patentesFlota.join(", ");
    const concepto_factura = `Alquiler Flota - desde: ${fechaDesdeSplit[2]}/${fechaDesdeSplit[1]}/${fechaDesdeSplit[0]} hasta: ${fechaHastaSplit[2]}/${fechaHastaSplit[1]}/${fechaHastaSplit[0]} Dominios: ${dominiosJuntos}`;

    let nro_factura = await insertFactura(
      id_cliente,
      importe_neto_total,
      importe_iva_total,
      importe_total_formateado,
      usuario,
      NroAsiento_deuda,
      NroAsientoSecundario_deuda,
      concepto_factura,
      transaction_giama_renting,
      transaction_pa7_giama_renting,
      fecha_desde_alquiler, // usamos esta como fecha de factura
      facturaItems,
    );

    // Asignar la factura a los alquileres que generamos recién
    await giama_renting.query(
      `UPDATE alquileres SET id_factura_pa6 = ? WHERE nro_asiento = ?`,
      {
        type: QueryTypes.UPDATE,
        replacements: [nro_factura, NroAsiento_deuda],
        transaction: transaction_giama_renting,
      },
    );

    // C) Movimientos contables por la deuda de la flota
    await asientoContable(
      "c_movimientos",
      NroAsiento_deuda,
      110310,
      "D",
      importe_total_formateado,
      concepto_factura,
      transaction_pa7_giama_renting,
      null,
      fecha_desde_alquiler,
      NroAsientoSecundario_deuda,
      null,
    );
    await asientoContable(
      "c_movimientos",
      NroAsiento_deuda,
      cuentaALQU,
      "H",
      importe_neto_total,
      concepto_factura,
      transaction_pa7_giama_renting,
      null,
      fecha_desde_alquiler,
      NroAsientoSecundario_deuda,
      null,
    );
    await asientoContable(
      "c_movimientos",
      NroAsiento_deuda,
      cuentaIV21,
      "H",
      importe_iva_total,
      concepto_factura,
      transaction_pa7_giama_renting,
      null,
      fecha_desde_alquiler,
      NroAsientoSecundario_deuda,
      null,
    );
    // Movimientos secundarios
    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario_deuda,
      110310,
      "D",
      importe_total_formateado,
      concepto_factura,
      transaction_pa7_giama_renting,
      null,
      fecha_desde_alquiler,
      null,
      null,
    );
    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario_deuda,
      cuentaALQU_2,
      "H",
      importe_neto_total,
      concepto_factura,
      transaction_pa7_giama_renting,
      null,
      fecha_desde_alquiler,
      null,
      null,
    );
    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario_deuda,
      cuentaIV21_2,
      "H",
      importe_iva_total,
      concepto_factura,
      transaction_pa7_giama_renting,
      null,
      fecha_desde_alquiler,
      null,
      null,
    );

    // Confirmar todo si llegamos hasta acá sin que nada explote
    await transaction_giama_renting.commit();
    await transaction_pa7_giama_renting.commit();

    return res.send({
      status: true,
      message: `Contratos de flota procesados exitosamente. Factura N° ${nro_factura} generada por el total de la flota.`,
    });
  } catch (error) {
    console.log("Error en postContratoFlota:", error);

    // Si algo explota en cualquier lado, hacemos rollback en AMBAS bases de datos
    if (transaction_giama_renting && !transaction_giama_renting.finished) {
      await transaction_giama_renting.rollback();
    }
    if (
      transaction_pa7_giama_renting &&
      !transaction_pa7_giama_renting.finished
    ) {
      await transaction_pa7_giama_renting.rollback();
    }

    return res.send({
      status: false,
      message: error.message || "Error al generar contratos de flota",
    });
  }
};
export const renovacionContratoFlota = async (req, res) => {
  let transaction_giama_renting;
  let transaction_pa7_giama_renting;
  const {
    id_alquiler,
    alquileres_ids,
    fecha_desde_nuevo,
    fecha_hasta_nuevo,
    importe_total_nuevo,
    usuario,
  } = req.body;

  const alquileresIdsValidos = Array.isArray(alquileres_ids)
    ? alquileres_ids.filter(Boolean)
    : [];

  if (!id_alquiler && !alquileresIdsValidos.length) {
    return res.send({
      status: false,
      message:
        "No se puede renovar la flota porque el contrato fue dado de alta sin un alquiler previo.",
    });
  }

  if (
    !fecha_desde_nuevo ||
    !fecha_hasta_nuevo ||
    !importe_total_nuevo
  ) {
    return res.send({
      status: false,
      message: "Faltan datos para renovar la flota",
    });
  }

  if (fecha_desde_nuevo > fecha_hasta_nuevo) {
    return res.send({
      status: false,
      message: `La fecha "desde" de la renovación no puede ser posterior a su fecha "hasta"`,
    });
  }

  try {
    transaction_giama_renting = await giama_renting.transaction();
    transaction_pa7_giama_renting = await pa7_giama_renting.transaction();

    // 1. Obtener el alquiler de referencia para conseguir el nro_asiento de la flota
    const resultAlquilerRef = await giama_renting.query(
      "SELECT nro_asiento, id_cliente FROM alquileres WHERE id = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [
          alquileresIdsValidos.length > 0
            ? alquileresIdsValidos[0]
            : id_alquiler,
        ],
        transaction: transaction_giama_renting,
      },
    );
    if (!resultAlquilerRef.length)
      throw new Error("No se encontró el alquiler de referencia");

    const id_cliente = resultAlquilerRef[0].id_cliente;

    let alquileresFlota;

    if (alquileresIdsValidos.length > 0) {
      // 2. Traer TODOS los alquileres especificados desde el frontend (ideal para contratos viejos sin mismo nro_asiento)
      alquileresFlota = await giama_renting.query(
        `SELECT a.id, a.id_vehiculo, a.id_contrato,
                v.dominio, v.dominio_provisorio, m.nombre as modelo_nombre,
                c.fecha_hasta AS contrato_fecha_hasta
         FROM alquileres a
         LEFT JOIN vehiculos v ON v.id = a.id_vehiculo
         LEFT JOIN modelos m ON m.id = v.modelo
         LEFT JOIN contratos_alquiler c ON c.id = a.id_contrato
         WHERE a.id IN (?)`,
        {
          type: QueryTypes.SELECT,
          replacements: [alquileresIdsValidos],
          transaction: transaction_giama_renting,
        },
      );
    } else {
      // Fallback a lógica anterior (por nro_asiento)
      const nro_asiento_flota = resultAlquilerRef[0].nro_asiento;
      if (!nro_asiento_flota)
        throw new Error(
          "Este alquiler no pertenece a una flota (sin nro_asiento)",
        );

      alquileresFlota = await giama_renting.query(
        `SELECT a.id, a.id_vehiculo, a.id_contrato,
                v.dominio, v.dominio_provisorio, m.nombre as modelo_nombre,
                c.fecha_hasta AS contrato_fecha_hasta
         FROM alquileres a
         LEFT JOIN vehiculos v ON v.id = a.id_vehiculo
         LEFT JOIN modelos m ON m.id = v.modelo
         LEFT JOIN contratos_alquiler c ON c.id = a.id_contrato
         WHERE a.nro_asiento = ? AND a.anulado = 0`,
        {
          type: QueryTypes.SELECT,
          replacements: [nro_asiento_flota],
          transaction: transaction_giama_renting,
        },
      );
    }
    if (!alquileresFlota.length)
      throw new Error("No se encontraron alquileres vigentes para esta flota");

    const contratoFechaHasta = alquileresFlota[0].contrato_fecha_hasta;
    if (fecha_hasta_nuevo > contratoFechaHasta) {
      throw new Error(
        "La fecha hasta de la renovación es posterior a la del contrato original.",
      );
    }

    const cantidadVehiculos = alquileresFlota.length;
    const importeTotal = parseFloat(importe_total_nuevo);
    if (importeTotal <= 0) {
      throw new Error(
        "El importe total debe ser mayor a 0 para facturar la renovación de la flota.",
      );
    }

    let restanteTotal = importeTotal;
    let restanteNeto = parseFloat((importeTotal / 1.21).toFixed(2));

    // 5. Formateo de fechas para el detalle
    const fechaDesdeSplit = fecha_desde_nuevo.split("-");
    const fechaHastaSplit = fecha_hasta_nuevo.split("-");
    const fechaDesdeStr = `${fechaDesdeSplit[2]}/${fechaDesdeSplit[1]}/${fechaDesdeSplit[0]}`;
    const fechaHastaStr = `${fechaHastaSplit[2]}/${fechaHastaSplit[1]}/${fechaHastaSplit[0]}`;

    // Detección de empresa y mapeo contable
    const resultClienteRenov = await giama_renting.query(
      "SELECT razon_social, nro_documento FROM clientes WHERE id = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id_cliente],
        transaction: transaction_giama_renting,
      },
    );
    const CUIT = resultClienteRenov.length
      ? resultClienteRenov[0]["nro_documento"] || ""
      : "";
    const esEmpresaRenov = !!(
      resultClienteRenov.length && resultClienteRenov[0]["razon_social"]
    );

    let cuentaALQU = await getParametro("ALQU");
    let cuentaALQU_2 = await getParametro("ALQ2");
    let cuentaIV21 = await getParametro("IV21");
    let cuentaIV21_2 = await getParametro("IV22");

    if (esEmpresaRenov) {
      cuentaALQU = mapCuentaPorEmpresaYConcepto({
        esEmpresa: esEmpresaRenov,
        tipo: "alquiler",
        cuentaActual: cuentaALQU,
      });
      cuentaALQU_2 = mapCuentaPorEmpresaYConcepto({
        esEmpresa: esEmpresaRenov,
        tipo: "alquiler",
        cuentaActual: cuentaALQU_2,
      });
    }

    // 3. Obtener número de asiento para la nueva deuda
    const NroAsiento_deuda = await getNumeroAsiento();
    const NroAsientoSecundario_deuda = await getNumeroAsientoSecundario();

    // 4. Insertar un nuevo renglón de alquiler para cada auto de la flota
    let facturaItems = [];
    let patentesFlota = [];
    for (let i = 0; i < cantidadVehiculos; i++) {
      const alq = alquileresFlota[i];
      const dominio = alq.dominio || alq.dominio_provisorio || "SIN DOMINIO";
      const modeloStr = alq.modelo_nombre || "";
      patentesFlota.push(dominio);

      let itemTotal, itemNeto, itemIva;
      if (i === cantidadVehiculos - 1) {
        itemTotal = restanteTotal;
        itemNeto = restanteNeto;
        itemIva = parseFloat((itemTotal - itemNeto).toFixed(2));
      } else {
        itemTotal = parseFloat((importeTotal / cantidadVehiculos).toFixed(2));
        itemNeto = parseFloat(
          (
            parseFloat((importeTotal / 1.21).toFixed(2)) / cantidadVehiculos
          ).toFixed(2),
        );
        itemIva = parseFloat((itemTotal - itemNeto).toFixed(2));

        restanteTotal = parseFloat((restanteTotal - itemTotal).toFixed(2));
        restanteNeto = parseFloat((restanteNeto - itemNeto).toFixed(2));
      }

      await giama_renting.query(
        `INSERT INTO alquileres
         (id_vehiculo, id_cliente, fecha_desde, fecha_hasta, importe_neto, importe_iva, importe_total,
          id_contrato, observacion, fecha_alquiler, nro_asiento)
         VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        {
          type: QueryTypes.INSERT,
          replacements: [
            alq.id_vehiculo,
            id_cliente,
            fecha_desde_nuevo,
            fecha_hasta_nuevo,
            itemNeto,
            itemIva,
            itemTotal,
            alq.id_contrato,
            "Renovación Flota Empresarial",
            formatearFechaISO(new Date()),
            NroAsiento_deuda,
          ],
          transaction: transaction_giama_renting,
        },
      );

      facturaItems.push({
        descripcion: `Renovación Alquiler - desde: ${fechaDesdeStr} hasta: ${fechaHastaStr} Dominio: ${dominio} CUIT/CUIL: ${CUIT}`,
        cantidad: 1,
        precioUnitario: itemNeto,
        porcentaje: 21,
        subtotal: itemTotal,
      });
    }

    // 5. Emitir una única factura consolidada en BA6
    const dominiosJuntos = patentesFlota.join(", ");
    const concepto_factura = `Renovación Flota - desde: ${fechaDesdeStr} hasta: ${fechaHastaStr} Dominios: ${dominiosJuntos}`;

    const importe_neto_total = (importeTotal / 1.21).toFixed(2);
    const importe_iva_total = (
      importeTotal - parseFloat(importe_neto_total)
    ).toFixed(2);

    const nro_factura = await insertFactura(
      id_cliente,
      importe_neto_total,
      importe_iva_total,
      importeTotal,
      usuario,
      NroAsiento_deuda,
      NroAsientoSecundario_deuda,
      concepto_factura,
      transaction_giama_renting,
      transaction_pa7_giama_renting,
      fecha_desde_nuevo,
      facturaItems,
    );

    // 6. Asignar el nro de factura a los nuevos alquileres
    await giama_renting.query(
      "UPDATE alquileres SET id_factura_pa6 = ? WHERE nro_asiento = ? AND id_factura_pa6 IS NULL",
      {
        type: QueryTypes.UPDATE,
        replacements: [nro_factura, NroAsiento_deuda],
        transaction: transaction_giama_renting,
      },
    );

    // 7. Generar asiento contable de la deuda
    const nro_comprobante_deuda = padWithZeros(`${NroAsiento_deuda}`, 13);
    await asientoContable(
      "c_movimientos",
      NroAsiento_deuda,
      110310,
      "D",
      importeTotal,
      concepto_factura,
      transaction_pa7_giama_renting,
      nro_comprobante_deuda,
      fecha_desde_nuevo,
      NroAsientoSecundario_deuda,
      "ASD",
    );
    await asientoContable(
      "c_movimientos",
      NroAsiento_deuda,
      cuentaALQU,
      "H",
      importe_neto_total,
      concepto_factura,
      transaction_pa7_giama_renting,
      nro_comprobante_deuda,
      fecha_desde_nuevo,
      NroAsientoSecundario_deuda,
      "ASD",
    );
    await asientoContable(
      "c_movimientos",
      NroAsiento_deuda,
      cuentaIV21,
      "H",
      importe_iva_total,
      concepto_factura,
      transaction_pa7_giama_renting,
      nro_comprobante_deuda,
      fecha_desde_nuevo,
      NroAsientoSecundario_deuda,
      "ASD",
    );
    // Movimientos secundarios
    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario_deuda,
      110310,
      "D",
      importeTotal,
      concepto_factura,
      transaction_pa7_giama_renting,
      nro_comprobante_deuda,
      fecha_desde_nuevo,
      null,
      "ASD",
    );
    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario_deuda,
      cuentaALQU_2,
      "H",
      importe_neto_total,
      concepto_factura,
      transaction_pa7_giama_renting,
      nro_comprobante_deuda,
      fecha_desde_nuevo,
      null,
      "ASD",
    );
    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario_deuda,
      cuentaIV21_2,
      "H",
      importe_iva_total,
      concepto_factura,
      transaction_pa7_giama_renting,
      nro_comprobante_deuda,
      fecha_desde_nuevo,
      null,
      "ASD",
    );

    await transaction_giama_renting.commit();
    await transaction_pa7_giama_renting.commit();

    return res.send({
      status: true,
      message: `Renovación de flota procesada. Factura N° ${nro_factura} generada por $${importeTotal.toLocaleString("es-AR")}.`,
    });
  } catch (error) {
    console.log("Error en renovacionContratoFlota:", error);
    if (transaction_giama_renting && !transaction_giama_renting.finished) {
      await transaction_giama_renting.rollback();
    }
    if (
      transaction_pa7_giama_renting &&
      !transaction_pa7_giama_renting.finished
    ) {
      await transaction_pa7_giama_renting.rollback();
    }
    return res.send({
      status: false,
      message: error.message || "Error al renovar contratos de flota",
    });
  }
};

export const getMovimientosContrato = async (req, res) => {
  const { id_contrato } = req.body;
  if (!id_contrato) {
    return res.send({
      status: false,
      message: "Se requiere el ID del contrato",
    });
  }
  try {
    const movimientos = await giama_renting.query(
      `SELECT um.*,
              r.id AS id_remito,
              r.numero AS remito_numero,
              r.punto_venta AS remito_punto_venta,
              r.estado AS remito_estado
       FROM unidad_movimientos um
       LEFT JOIN remito_detalles rd ON rd.id_movimiento = um.id
       LEFT JOIN remitos r ON r.id = rd.id_remito
       WHERE um.id_contrato = ?
       ORDER BY um.fecha_movimiento DESC, um.id DESC`,
      {
        replacements: [id_contrato],
        type: QueryTypes.SELECT,
      }
    );
    return res.send({
      status: true,
      data: movimientos,
    });
  } catch (error) {
    const { body } = handleError(error, "Movimientos del Contrato", acciones.get);
    return res.send(body);
  }
};

export const postMovimientoContrato = async (req, res) => {
  const {
    id_contrato,
    fecha_movimiento,
    tipo,
    observaciones,
    id_chofer,
    retira,
    autorizo,
    usuario_alta,
    punto_venta = 1,
  } = req.body;

  if (!id_contrato || !fecha_movimiento || !tipo) {
    return res.send({
      status: false,
      message: "Faltan campos obligatorios (id_contrato, fecha_movimiento, tipo)",
    });
  }

  const transaction = await giama_renting.transaction();
  try {
    const [contrato] = await giama_renting.query(
      `SELECT c.id, c.id_vehiculo, c.id_cliente, cli.nombre, cli.apellido, cli.razon_social
       FROM contratos_alquiler c
       LEFT JOIN clientes cli ON c.id_cliente = cli.id
       WHERE c.id = ?`,
      {
        replacements: [id_contrato],
        type: QueryTypes.SELECT,
        transaction,
      }
    );

    if (!contrato) {
      await transaction.rollback();
      return res.send({
        status: false,
        message: "No se encontró el contrato especificado",
      });
    }

    const tipoNormalizado = tipo.toLowerCase();
    const motivo = "alquiler";
    const id_unidad = contrato.id_vehiculo;

    const obsRemito = observaciones || null;

    // Obtener siguiente correlativo de remito
    const [numResult] = await giama_renting.query(
      `SELECT COALESCE(MAX(numero), 0) + 1 AS siguiente_numero FROM remitos WHERE punto_venta = ? FOR UPDATE`,
      {
        replacements: [punto_venta],
        type: QueryTypes.SELECT,
        transaction,
      }
    );

    const numero = numResult.siguiente_numero;
    const nroFormatted = `${String(punto_venta).padStart(4, "0")}-${String(numero).padStart(8, "0")}`;

    // 1. Insertar Remito asociado al contrato
    const [id_remito] = await giama_renting.query(
      `INSERT INTO remitos 
       (numero, punto_venta, fecha_emision, estado, id_contrato, observaciones, usuario_alta, created_at)
       VALUES (?, ?, ?, 'EMITIDO', ?, ?, ?, NOW())`,
      {
        replacements: [
          numero,
          punto_venta,
          fecha_movimiento,
          id_contrato,
          obsRemito,
          usuario_alta || null,
        ],
        type: QueryTypes.INSERT,
        transaction,
      }
    );

    // 2. Insertar Movimiento de Unidad
    const [id_movimiento] = await giama_renting.query(
      `INSERT INTO unidad_movimientos 
       (id_unidad, fecha_movimiento, tipo, motivo, observaciones, id_contrato, id_chofer, retira, autorizo, usuario_alta, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      {
        replacements: [
          id_unidad,
          fecha_movimiento,
          tipoNormalizado,
          motivo,
          observaciones || null,
          id_contrato,
          id_chofer || null,
          retira || null,
          autorizo || null,
          usuario_alta || null,
        ],
        type: QueryTypes.INSERT,
        transaction,
      }
    );

    // 3. Insertar Detalle del Remito vinculando remito y movimiento
    await giama_renting.query(
      `INSERT INTO remito_detalles (id_remito, id_unidad, id_movimiento, created_at)
       VALUES (?, ?, ?, NOW())`,
      {
        replacements: [id_remito, id_unidad, id_movimiento],
        type: QueryTypes.INSERT,
        transaction,
      }
    );

    // 4. Actualizar contrato según corresponda
    if (tipoNormalizado === "egreso") {
      await giama_renting.query(
        `UPDATE contratos_alquiler SET id_unidad_movimiento_entrega = ? WHERE id = ?`,
        {
          replacements: [id_movimiento, id_contrato],
          type: QueryTypes.UPDATE,
          transaction,
        }
      );
    } else if (tipoNormalizado === "ingreso") {
      await giama_renting.query(
        `UPDATE contratos_alquiler SET id_unidad_movimiento_devolucion = ? WHERE id = ?`,
        {
          replacements: [id_movimiento, id_contrato],
          type: QueryTypes.UPDATE,
          transaction,
        }
      );
    }

    await transaction.commit();
    return res.send({
      status: true,
      message: `Movimiento de ${tipoNormalizado} y Remito N° ${nroFormatted} registrados con éxito.`,
      id_movimiento,
      id_remito,
      numero_remito: nroFormatted,
    });
  } catch (error) {
    if (transaction && !transaction.finished) {
      await transaction.rollback();
    }
    console.error("Error en postMovimientoContrato:", error);
    return res.send({
      status: false,
      message: error.message || "Error al registrar el movimiento del contrato",
    });
  }
};

export const postFacturacionMasiva = async (req, res) => {
  const { alquileres, usuario } = req.body;

  if (!alquileres || !Array.isArray(alquileres) || alquileres.length === 0) {
    return res.send({ status: false, message: "No se enviaron contratos para facturar" });
  }

  const resultados = [];
  let cuentaIV21_base, cuentaIV21_2_base, cuentaALQU_base, cuentaALQU_2_base;
  
  try {
    cuentaIV21_base = await getParametro("IV21");
    cuentaIV21_2_base = await getParametro("IV22");
    cuentaALQU_base = await getParametro("ALQU");
    cuentaALQU_2_base = await getParametro("ALQ2");
  } catch (error) {
    console.log(error);
    return res.send({ status: false, message: "Error al obtener parámetros contables (ALQU, IV21)" });
  }

  // Agrupar los contratos recibidos por id_cliente
  const alquileresAgrupados = alquileres.reduce((acc, alq) => {
    if (!acc[alq.id_cliente]) acc[alq.id_cliente] = [];
    acc[alq.id_cliente].push(alq);
    return acc;
  }, {});

  for (const grupo of Object.values(alquileresAgrupados)) {
    const id_cliente = grupo[0].id_cliente;
    let transaction_giama_renting = await giama_renting.transaction();
    let transaction_pa7_giama_renting = await pa7_giama_renting.transaction();

    try {
      // 1. Validar cliente general
      let estadoCliente = await verificarCliente(id_cliente);
      if (estadoCliente) throw new Error(estadoCliente);

      const clResult = await giama_renting.query(
        "SELECT nro_documento, razon_social FROM clientes WHERE id = ?",
        { type: QueryTypes.SELECT, replacements: [id_cliente], transaction: transaction_giama_renting }
      );
      let CUIT = clResult[0]["nro_documento"] || "";
      let esEmpresa = !!clResult[0]["razon_social"];
      let apellido_cliente = clResult[0]["razon_social"] || grupo[0].apellido_cliente;

      let importeTotalGrupo = 0;
      let importeNetoGrupo = 0;
      let importeIvaGrupo = 0;
      let patentesGrupo = [];
      let facturaItems = [];
      let fecha_factura_alquiler = grupo[0].fecha_factura_alquiler;

      let NroAsiento_deuda = await getNumeroAsiento();
      let NroAsientoSecundario_deuda = await getNumeroAsientoSecundario();

      // 2. Validar cada vehículo y acumular importes
      for (const alq of grupo) {
        if (!(alq.debe_alquiler > 0)) throw new Error(`El importe a facturar debe ser mayor a $0 (Contrato ${alq.id_contrato})`);
        if (!fecha_factura_alquiler) throw new Error("Falta definir la fecha de emisión de factura");
        if (alq.fecha_desde_alquiler > alq.fecha_hasta_alquiler) throw new Error(`Fecha desde (${alq.fecha_desde_alquiler}) es posterior a fecha hasta (${alq.fecha_hasta_alquiler}) en contrato ${alq.id_contrato}`);

        // Vehiculo vendido
        const vhResult = await giama_renting.query(
          "SELECT fecha_venta, dominio, dominio_provisorio FROM vehiculos WHERE id = ?",
          { type: QueryTypes.SELECT, replacements: [alq.id_vehiculo], transaction: transaction_giama_renting }
        );
        if (!vhResult.length) throw new Error(`Vehículo ID ${alq.id_vehiculo} no encontrado`);
        let dominio = vhResult[0]["dominio"] || vhResult[0]["dominio_provisorio"] || "SIN DOMINIO";
        alq.dominio_detectado = dominio;

        if (vhResult[0]["fecha_venta"]) throw new Error(`El vehículo ${dominio} figura como vendido`);

        // Limites contrato
        let contrato = await giama_renting.query(
          "SELECT fecha_desde, fecha_hasta FROM contratos_alquiler WHERE id = ?",
          { type: QueryTypes.SELECT, replacements: [alq.id_contrato], transaction: transaction_giama_renting }
        );
        if (!contrato.length) throw new Error(`Contrato de alquiler ${alq.id_contrato} no encontrado`);
        if (alq.fecha_desde_alquiler < contrato[0].fecha_desde) throw new Error(`Fecha desde (${alq.fecha_desde_alquiler}) es anterior al inicio del contrato (${contrato[0].fecha_desde})`);
        if (alq.fecha_hasta_alquiler > contrato[0].fecha_hasta) throw new Error(`Fecha hasta (${alq.fecha_hasta_alquiler}) es posterior al vencimiento del contrato (${contrato[0].fecha_hasta})`);

        // Superposicion
        const alquileresVigentes = await giama_renting.query(
          `SELECT fecha_desde, fecha_hasta FROM alquileres WHERE id_vehiculo = ? AND anulado = 0`,
          { type: QueryTypes.SELECT, replacements: [alq.id_vehiculo], transaction: transaction_giama_renting }
        );
        const parseDate = (str) => new Date(str.split("T")[0]);
        const nuevaDesde = parseDate(alq.fecha_desde_alquiler);
        const nuevaHasta = parseDate(alq.fecha_hasta_alquiler);
        const hayConflicto = alquileresVigentes.some(({ fecha_desde, fecha_hasta }) => {
          return nuevaDesde <= parseDate(fecha_desde) && parseDate(fecha_desde) <= nuevaHasta ||
                 nuevaDesde <= parseDate(fecha_hasta) && parseDate(fecha_hasta) <= nuevaHasta ||
                 parseDate(fecha_desde) <= nuevaDesde && nuevaHasta <= parseDate(fecha_hasta);
        });
        if (hayConflicto) throw new Error(`El vehículo ${dominio} ya posee un alquiler registrado en el período seleccionado (${alq.fecha_desde_alquiler} al ${alq.fecha_hasta_alquiler})`);

        importeTotalGrupo += parseFloat(alq.debe_alquiler);
        importeNetoGrupo += parseFloat(alq.debe_alquiler_neto);
        importeIvaGrupo += parseFloat(alq.debe_alquiler_iva);
        patentesGrupo.push(dominio);

        // Para obtener el modelo
        const vhModeloResult = await giama_renting.query(
          "SELECT m.nombre as modelo_nombre FROM vehiculos v LEFT JOIN modelos m ON v.modelo = m.id WHERE v.id = ?",
          { type: QueryTypes.SELECT, replacements: [alq.id_vehiculo], transaction: transaction_giama_renting }
        );
        let modeloStr = vhModeloResult[0] && vhModeloResult[0]["modelo_nombre"] ? vhModeloResult[0]["modelo_nombre"] : "";

        let fDesdeItem = alq.fecha_desde_alquiler.split("T")[0].split("-");
        let fHastaItem = alq.fecha_hasta_alquiler.split("T")[0].split("-");
        let fechaDesdeItemStr = `${fDesdeItem[2]}/${fDesdeItem[1]}/${fDesdeItem[0]}`;
        let fechaHastaItemStr = `${fHastaItem[2]}/${fHastaItem[1]}/${fHastaItem[0]}`;

        facturaItems.push({
          descripcion: `Renovación Alquiler - desde: ${fechaDesdeItemStr} hasta: ${fechaHastaItemStr} Dominio: ${dominio} CUIT/CUIL: ${CUIT}`,
          cantidad: 1,
          precioUnitario: parseFloat(alq.debe_alquiler_neto),
          porcentaje: 21,
          subtotal: parseFloat(alq.debe_alquiler),
        });
        
        // Guardamos el dominio adentro del obj para usarlo en la insercion despues si hiciera falta
        alq.dominio_detectado = dominio;
      }

      // 3. Emitir Factura consolidada
      const dominiosJuntos = patentesGrupo.join(", ");
      let fechaDesdeStrGlo = grupo[0].fecha_desde_alquiler.split("T")[0].split("-");
      let fechaHastaStrGlo = grupo[0].fecha_hasta_alquiler.split("T")[0].split("-");
      let concepto_factura = `Renovación Flota - desde: ${fechaDesdeStrGlo[2]}/${fechaDesdeStrGlo[1]}/${fechaDesdeStrGlo[0]} hasta: ${fechaHastaStrGlo[2]}/${fechaHastaStrGlo[1]}/${fechaHastaStrGlo[0]} Dominios: ${dominiosJuntos}`;
      
      if (concepto_factura.length > 255) concepto_factura = concepto_factura.substring(0, 250) + "...";

      let nro_factura = await insertFactura(
        id_cliente,
        importeNetoGrupo.toFixed(2),
        importeIvaGrupo.toFixed(2),
        importeTotalGrupo.toFixed(2),
        usuario,
        NroAsiento_deuda,
        NroAsientoSecundario_deuda,
        concepto_factura,
        transaction_giama_renting,
        transaction_pa7_giama_renting,
        fecha_factura_alquiler,
        facturaItems
      );

      // 4. Insertar cada alquiler con el mismo nro_factura y NroAsiento_deuda
      for (const alq of grupo) {
        await insertAlquiler({
          id_vehiculo: alq.id_vehiculo,
          id_cliente: id_cliente,
          fecha_desde_alquiler: alq.fecha_desde_alquiler,
          fecha_hasta_alquiler: alq.fecha_hasta_alquiler,
          importe_neto: alq.debe_alquiler_neto,
          importe_iva: alq.debe_alquiler_iva,
          importe_total: alq.debe_alquiler,
          NroAsiento: NroAsiento_deuda,
          observacion: alq.observacion || "",
          id_contrato: alq.id_contrato,
          transaction: transaction_giama_renting,
          id_factura_pa6: nro_factura,
          fecha_alquiler: fecha_factura_alquiler,
        });
      }

      // 5. Cuentas contables y Asientos
      let cuentaALQU = cuentaALQU_base;
      let cuentaALQU_2 = cuentaALQU_2_base;
      let cuentaIV21 = cuentaIV21_base;
      let cuentaIV21_2 = cuentaIV21_2_base;

      if (esEmpresa) {
        cuentaALQU = mapCuentaPorEmpresaYConcepto({ esEmpresa, tipo: "alquiler", cuentaActual: cuentaALQU });
        cuentaALQU_2 = mapCuentaPorEmpresaYConcepto({ esEmpresa, tipo: "alquiler", cuentaActual: cuentaALQU_2 });
      }

      // El asiento contable en Renovar Flota usa concepto_factura tal cual
      let concepto_deuda = concepto_factura;
      
      await asientoContable("c_movimientos", NroAsiento_deuda, 110310, "D", importeTotalGrupo.toFixed(2), concepto_deuda, transaction_pa7_giama_renting, null, fecha_factura_alquiler, NroAsientoSecundario_deuda, null);
      await asientoContable("c_movimientos", NroAsiento_deuda, cuentaALQU, "H", importeNetoGrupo.toFixed(2), concepto_deuda, transaction_pa7_giama_renting, null, fecha_factura_alquiler, NroAsientoSecundario_deuda, null);
      await asientoContable("c_movimientos", NroAsiento_deuda, cuentaIV21, "H", importeIvaGrupo.toFixed(2), concepto_deuda, transaction_pa7_giama_renting, null, fecha_factura_alquiler, NroAsientoSecundario_deuda, null);
      
      await asientoContable("c2_movimientos", NroAsientoSecundario_deuda, 110310, "D", importeTotalGrupo.toFixed(2), concepto_deuda, transaction_pa7_giama_renting, null, fecha_factura_alquiler, null, null);
      await asientoContable("c2_movimientos", NroAsientoSecundario_deuda, cuentaALQU_2, "H", importeNetoGrupo.toFixed(2), concepto_deuda, transaction_pa7_giama_renting, null, fecha_factura_alquiler, null, null);
      await asientoContable("c2_movimientos", NroAsientoSecundario_deuda, cuentaIV21_2, "H", importeIvaGrupo.toFixed(2), concepto_deuda, transaction_pa7_giama_renting, null, fecha_factura_alquiler, null, null);

      await transaction_giama_renting.commit();
      await transaction_pa7_giama_renting.commit();

      // Guardar resultados exitosos
      for (const alq of grupo) {
        resultados.push({ id_contrato: alq.id_contrato, success: true, nro_factura });
      }

    } catch (err) {
      await transaction_giama_renting.rollback();
      await transaction_pa7_giama_renting.rollback();
      console.log(`Error facturando grupo cliente ${id_cliente}:`, err);
      
      // Guardar resultados fallidos con información detallada para reporte / Excel
      for (const alq of grupo) {
        resultados.push({ 
          id_contrato: alq.id_contrato, 
          id_cliente: alq.id_cliente,
          cliente: alq.apellido_cliente || "",
          id_vehiculo: alq.id_vehiculo,
          dominio: alq.dominio_detectado || "",
          fecha_desde: alq.fecha_desde_alquiler,
          fecha_hasta: alq.fecha_hasta_alquiler,
          importe: alq.debe_alquiler,
          success: false, 
          error: err.message 
        });
      }
    }
  }

  const exito = resultados.filter(r => r.success).length;
  const fallos = resultados.filter(r => !r.success).length;

  if (exito === 0 && fallos > 0) {
    const primerError = resultados.find(r => r.error)?.error || "Error al facturar contratos.";
    return res.send({
      status: false,
      message: primerError,
      data: resultados
    });
  }

  if (fallos > 0) {
    return res.send({
      status: true,
      message: `Facturación parcial: ${exito} procesados, ${fallos} fallidos.`,
      data: resultados
    });
  }

  return res.send({
    status: true,
    message: "Facturación exitosa",
    data: resultados
  });
};

export const getValoresModelos = async (req, res) => {
  try {
    // Asegurar que la tabla exista antes de consultarla por primera vez
    await giama_renting.query(`
      CREATE TABLE IF NOT EXISTS modelos_valores_alquiler (
        id_modelo INT PRIMARY KEY, 
        valor DECIMAL(18,2) DEFAULT 0.00
      );
    `);

    const result = await giama_renting.query(`
      SELECT m.id AS id_modelo, m.nombre AS modelo_nombre, IFNULL(v.valor, 0) AS valor
      FROM modelos m
      LEFT JOIN modelos_valores_alquiler v ON m.id = v.id_modelo
      ORDER BY m.nombre ASC
    `, { type: QueryTypes.SELECT });
    return res.send(result);
  } catch (error) {
    return res.send({ status: false, message: error.message });
  }
};

export const postValoresModelos = async (req, res) => {
  const { id_modelo, valor } = req.body;
  if (!id_modelo) {
    return res.send({ status: false, message: "Falta id_modelo" });
  }
  try {
    // Asegurar que la tabla exista por si en producción no se corrió la query
    await giama_renting.query(`
      CREATE TABLE IF NOT EXISTS modelos_valores_alquiler (
        id_modelo INT PRIMARY KEY, 
        valor DECIMAL(18,2) DEFAULT 0.00
      );
    `);

    await giama_renting.query(`
      INSERT INTO modelos_valores_alquiler (id_modelo, valor) 
      VALUES (?, ?) 
      ON DUPLICATE KEY UPDATE valor = ?
    `, {
      replacements: [id_modelo, valor, valor],
      type: QueryTypes.INSERT
    });
    return res.send({ status: true, message: "Valor actualizado" });
  } catch (error) {
    console.log(error);
    return res.send({ status: false, message: error.message });
  }
};


