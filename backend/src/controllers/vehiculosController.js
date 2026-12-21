import { QueryTypes } from "sequelize";
import { giama_renting, pa7_giama_renting } from "../../helpers/connection.js";
import { s3 } from "../../helpers/s3Connection.js";
import { v4 as uuidv4 } from "uuid";
import { asientoContable } from "../../helpers/asientoContable.js";
import moment from "moment";
import {
  PutObjectCommand,
  S3Client,
  ListObjectsV2Command,
  GetObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  handleError,
  acciones,
  validateArray,
} from "../../helpers/handleError.js";
import { getTodayDate } from "../../helpers/getTodayDate.js";
import { normalizarFecha } from "../../helpers/normalizarFecha.js";
import { diferenciaDias } from "../../helpers/diferenciaDias.js";
import { insertFactura } from "../../helpers/insertFactura.js";
import { getParametro } from "../../helpers/getParametro.js";
import {
  getNumeroAsiento,
  getNumeroAsientoSecundario,
} from "../../helpers/getNumeroAsiento.js";
import { validarCamposObligatorios } from "../../helpers/verificarCampoObligatorio.js";
import { uploadImagesToS3 } from "../../helpers/s3Services.js";
import { movimientosProveedores } from "../../helpers/movimientosProveedores.js";
import { validarArchivo } from "../../helpers/validarArchivo.js";
import { padWithZeros } from "../../helpers/padWithZeros.js";
import * as xlsx from "xlsx";
import { registrarAnulacion } from "../../helpers/registrarAnulacion.js";

/*FUNCIONES DEPRECADAS */
/* export const getAllCostosPeriodo = async (req, res) => {
  const { mes, anio } = req.body;
  let arrayAllCostos = [];
  let arrayAllIds = [];
  let result;
  try {
    result = await giama_renting.query("SELECT id FROM vehiculos", {
      type: QueryTypes.SELECT,
    });
    arrayAllIds = result;
  } catch (error) {
    console.log(error);
    const { body } = handleError(error, "vehículos", acciones.get);
    return res.send(body);
  }
  const validatorResult = validateArray(result, "vehículos");
  if (validatorResult) {
    return res.send(validatorResult);
  }
  arrayAllIds = arrayAllIds?.map((item) => item.id);
  if (!mes && !anio) {
    for (let i = 0; i < arrayAllIds.length; i++) {
      try {
        let result = await giama_renting.query(
          `SELECT costos_ingresos.id_vehiculo, conceptos_costos.nombre, 
        SUM(costos_ingresos.importe_neto)
        FROM costos_ingresos
        LEFT JOIN conceptos_costos ON costos_ingresos.id_concepto = conceptos_costos.id
        WHERE costos_ingresos.id_vehiculo = ?
        GROUP BY costos_ingresos.id_concepto
        ORDER BY conceptos_costos.ingreso_egreso DESC`,
          {
            type: QueryTypes.SELECT,
            replacements: [arrayAllIds[i]],
          }
        );
        if (result.length === 0) {
          arrayAllCostos.push([
            {
              id_vehiculo: arrayAllIds[i],
            },
          ]);
        } else {
          arrayAllCostos.push(result);
        }
      } catch (error) {
        console.log(error);
        const { body } = handleError(
          error,
          "ficha de costos del vehículo",
          acciones.get
        );
        return res.send(body);
      }
    }
  } else if (mes && anio) {
    for (let i = 0; i < arrayAllIds.length; i++) {
      try {
        let result = await giama_renting.query(
          `
        SELECT costos_ingresos.id_vehiculo, conceptos_costos.nombre, SUM(costos_ingresos.importe_neto)
        FROM costos_ingresos
        LEFT JOIN conceptos_costos ON costos_ingresos.id_concepto = conceptos_costos.id
        WHERE costos_ingresos.id_vehiculo = ?
        AND YEAR(costos_ingresos.fecha) = ? AND MONTH(costos_ingresos.fecha) = ?
        GROUP BY costos_ingresos.id_concepto
        ORDER BY conceptos_costos.ingreso_egreso DESC`,
          {
            type: QueryTypes.SELECT,
            replacements: [arrayAllIds[i], anio, mes],
          }
        );
        if (result.length === 0) {
          arrayAllCostos.push([
            {
              id_vehiculo: arrayAllIds[i],
            },
          ]);
        } else {
          arrayAllCostos.push(result);
        }
      } catch (error) {
        console.log(error);
        const { body } = handleError(
          error,
          "ficha de costos del vehículo",
          acciones.get
        );
        return res.send(body);
      }
    }
  }
  return res.send(arrayAllCostos);
}; */
/* export const getAllAlquileresPeriodo = async (req, res) => {
  const { mes, anio } = req.body;

  let arrayAllAlquileres = [];

  let inicioMes = new Date(anio, mes - 1, 1); // Ej: 2025-02-01 si mes=3
  let finMes = new Date(anio, mes, 0); // Ej: 2025-02-28 si mes=3

  let vehiculos = [];

  try {
    vehiculos = await giama_renting.query(
      "SELECT id, dominio, dominio_provisorio FROM vehiculos",
      {
        type: QueryTypes.SELECT,
      }
    );
  } catch (error) {
    console.log(error);
    return res.send({ status: false, message: "Error al obtener vehículos" });
  }
  const validatorResult = validateArray(vehiculos, "vehículos");
  if (validatorResult) {
    return res.send(validatorResult);
  }

  if (!mes || !anio) {
    // Sin filtro por mes y año
    for (const vehiculo of vehiculos) {
      try {
        const alquileres = await giama_renting.query(
          `SELECT * FROM alquileres WHERE id_vehiculo = ?`,
          {
            type: QueryTypes.SELECT,
            replacements: [vehiculo.id],
          }
        );
        const validatorResult = validateArray(alquileres, "alquileres");
        if (validatorResult) {
          return res.send(validatorResult);
        }
        const normalizados = alquileres?.map((e) => {
          const fechaDesde = normalizarFecha(e.fecha_desde);
          const fechaHasta = normalizarFecha(e.fecha_hasta);
          const diasEnMes = diferenciaDias(fechaDesde, fechaHasta);

          return {
            id_vehiculo: vehiculo.id,
            dominio: vehiculo.dominio,
            dominio_provisorio: vehiculo.dominio_provisorio,
            importe_neto: e.importe_neto,
            importe_iva: e.importe_iva,
            dias_en_mes: diasEnMes,
          };
        });

        arrayAllAlquileres.push(
          normalizados.length > 0
            ? normalizados
            : [
                {
                  id_vehiculo: vehiculo.id,
                  dominio: vehiculo.dominio,
                  dominio_provisorio: vehiculo.dominio_provisorio,
                },
              ]
        );
      } catch (error) {
        const { body } = handleError(error, "alquileres", acciones.get);
        return res.send(body);
      }
    }
  } else {
    // Con filtro de mes y año
    for (const vehiculo of vehiculos) {
      try {
        const alquileres = await giama_renting.query(
          `
          SELECT * FROM alquileres
          WHERE id_vehiculo = ?
            AND fecha_desde <= ?
            AND fecha_hasta >= ?
          `,
          {
            type: QueryTypes.SELECT,
            replacements: [
              vehiculo.id,
              finMes.toISOString().split("T")[0],
              inicioMes.toISOString().split("T")[0],
            ],
          }
        );
        const validatorResult = validateArray(alquileres, "alquileres");
        if (validatorResult) {
          return res.send(validatorResult);
        }
        const resultados = alquileres.map((alquiler) => {
          const fechaDesde = normalizarFecha(alquiler.fecha_desde);
          const fechaHasta = normalizarFecha(alquiler.fecha_hasta);

          const inicioPeriodo = fechaDesde > inicioMes ? fechaDesde : inicioMes;
          const finPeriodo = fechaHasta < finMes ? fechaHasta : finMes;

          const diasTotales = diferenciaDias(fechaDesde, fechaHasta);
          const diasEnMes = diferenciaDias(inicioPeriodo, finPeriodo);

          const importe_neto =
            (alquiler.importe_neto / diasTotales) * diasEnMes;
          const importe_iva = (alquiler.importe_iva / diasTotales) * diasEnMes;

          return {
            id_vehiculo: vehiculo.id,
            dominio: vehiculo.dominio,
            fecha_desde: alquiler.fecha_desde,
            fecha_hasta: alquiler.fecha_hasta,
            dias_en_mes: diasEnMes,
            importe_neto,
            importe_iva,
          };
        });

        arrayAllAlquileres.push(
          resultados.length > 0
            ? resultados
            : [
                {
                  id_vehiculo: vehiculo.id,
                  dominio: vehiculo.dominio,
                },
              ]
        );
      } catch (error) {
        console.error(error);
        const { body } = handleError(error, "alquileres", acciones.get);
        return res.send(body);
      }
    }
  }

  return res.send(arrayAllAlquileres.flat());
}; */
/* export const getAllAmortizaciones = async (req, res) => {
  let vehiculos = [];
  let arrayAmortizaciones = [];
  try {
    vehiculos = await giama_renting.query("SELECT id, dominio FROM vehiculos", {
      type: QueryTypes.SELECT,
    });
  } catch (error) {
    console.log(error);
    return res.send({ status: false, message: "Error al obtener vehículos" });
  }
  for (const vehiculo of vehiculos) {
    try {
      const amortizacion = await giama_renting.query(
        `SELECT vehiculos.id, conceptos_costos.nombre, 
        SUM(IFNULL(costos_ingresos.importe_neto,0)) AS importe, vehiculos.precio_inicial, vehiculos.meses_amortizacion,
        DATEDIFF(?, vehiculos.fecha_preparacion) AS dias_diferencia, 
        conceptos_costos.activable
        FROM vehiculos
        LEFT JOIN costos_ingresos ON vehiculos.id = costos_ingresos.id_vehiculo
        LEFT JOIN conceptos_costos ON costos_ingresos.id_concepto = conceptos_costos.id
        WHERE vehiculos.id = ?
        GROUP BY costos_ingresos.id_concepto
        ORDER BY conceptos_costos.ingreso_egreso DESC`,
        {
          type: QueryTypes.SELECT,
          replacements: [getTodayDate(), vehiculo.id],
        }
      );
      if (amortizacion.length) {
        const precio_inicial = amortizacion[0]["precio_inicial"];
        const meses_amortizacion = amortizacion[0]["meses_amortizacion"];
        const sum_gastos_activables = amortizacion.reduce((total, item) => {
          return item.activable === 1 ? total + Math.abs(item.importe) : total;
        }, 0);
        const precio_inicial_total =
          parseFloat(precio_inicial) + sum_gastos_activables;
        const meses_amortizacion_anual = 30 * meses_amortizacion;
        const dias_diferencia = amortizacion[0]["dias_diferencia"];

        arrayAmortizaciones.push({
          id: vehiculo.id,
          amortizacion: precio_inicial_total / meses_amortizacion,
          amortizacion_todos_movimientos:
            (precio_inicial_total / meses_amortizacion_anual) * dias_diferencia,
        });
      } else {
        arrayAmortizaciones.push({
          id: vehiculo.id,
          amortizacion: null,
          amortizacion_todos_movimientos: null,
        });
      }
    } catch (error) {
      console.log(error);
      const { body } = handleError(
        error,
        "amortizaciones de los vehículos",
        acciones.get
      );
      return res.send(body);
    }
  }
  return res.send(arrayAmortizaciones);
}; */

/* FUNCION AUXILIAR */
export const getConcesionarios = async (req, res) => {
  try {
    const rows = await giama_renting.query(
      "SELECT id, nombre, activo FROM concesionarios ORDER BY nombre ASC",
      { type: QueryTypes.SELECT }
    );
    return res.send(rows);
  } catch (error) {
    console.error("Error en getConcesionarios:", error);
    const { body } = handleError(error, "concesionarios", acciones.get);
    return res.send(body);
  }
};

export const postConcesionario = async (req, res) => {
  const nombre = String(req.body?.nombre || "").trim();
  if (!nombre) {
    return res.send({
      status: false,
      message: "Debe ingresar el nombre del concesionario",
    });
  }

  try {
    const existente = await giama_renting.query(
      "SELECT id, nombre FROM concesionarios WHERE LOWER(TRIM(nombre)) = LOWER(?)",
      {
        replacements: [nombre],
        type: QueryTypes.SELECT,
      }
    );

    if (existente.length > 0) {
      return res.send({
        status: false,
        message: "Ya existe un concesionario con ese nombre",
      });
    }

    const [insertId] = await giama_renting.query(
      "INSERT INTO concesionarios (nombre, activo) VALUES (?, 1)",
      {
        replacements: [nombre],
        type: QueryTypes.INSERT,
      }
    );

    return res.send({
      status: true,
      data: { id: insertId, nombre, activo: 1 },
      message: "Concesionario agregado con éxito",
    });
  } catch (error) {
    console.error("Error en postConcesionario:", error);
    const { body } = handleError(error, "concesionario", acciones.post);
    return res.send(body);
  }
};

export const toggleBloqueoConcesionario = async (req, res) => {
  const id = Number(req.params?.id || req.body?.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.send({
      status: false,
      message: "ID de concesionario inválido",
    });
  }

  try {
    const rows = await giama_renting.query(
      "SELECT id, nombre, activo FROM concesionarios WHERE id = ?",
      { replacements: [id], type: QueryTypes.SELECT }
    );
    if (!rows.length) {
      return res.send({
        status: false,
        message: "Concesionario no encontrado",
      });
    }

    const nuevoActivo = Number(rows[0].activo) === 1 ? 0 : 1;
    await giama_renting.query(
      "UPDATE concesionarios SET activo = ? WHERE id = ?",
      { replacements: [nuevoActivo, id], type: QueryTypes.UPDATE }
    );

    return res.send({
      status: true,
      data: { id, activo: nuevoActivo },
      message: nuevoActivo === 1
        ? "Concesionario desbloqueado con éxito"
        : "Concesionario bloqueado con éxito",
    });
  } catch (error) {
    console.error("Error en toggleBloqueoConcesionario:", error);
    const { body } = handleError(error, "concesionario", acciones.update);
    return res.send(body);
  }
};

export const deleteConcesionario = async (req, res) => {
  const id = Number(req.params?.id || req.body?.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.send({
      status: false,
      message: "ID de concesionario inválido",
    });
  }

  try {
    const rows = await giama_renting.query(
      "SELECT id FROM concesionarios WHERE id = ?",
      { replacements: [id], type: QueryTypes.SELECT }
    );
    if (!rows.length) {
      return res.send({
        status: false,
        message: "Concesionario no encontrado",
      });
    }

    const [uso] = await giama_renting.query(
      "SELECT COUNT(*) AS total FROM vehiculos WHERE concesionaria_comodato = ?",
      { replacements: [id], type: QueryTypes.SELECT }
    );

    if (Number(uso?.total) > 0) {
      return res.send({
        status: false,
        message:
          "No se puede eliminar porque tiene vehículos en comodato asociados. Puede bloquearlo en su lugar.",
      });
    }

    await giama_renting.query("DELETE FROM concesionarios WHERE id = ?", {
      replacements: [id],
      type: QueryTypes.DELETE,
    });

    return res.send({
      status: true,
      data: { id },
      message: "Concesionario eliminado con éxito",
    });
  } catch (error) {
    console.error("Error en deleteConcesionario:", error);
    const { body } = handleError(error, "concesionario", acciones.delete);
    return res.send(body);
  }
};

export const calcularProximoNroComodato = (contratos = []) => {
  let maxNum = 0;

  for (const raw of contratos) {
    const num = Number(raw);
    if (Number.isInteger(num) && num > maxNum) {
      maxNum = num;
    }
  }

  return maxNum + 1;
};

export const getProximoNroContratoComodato = async (req, res) => {
  try {
    const concesionariaId = Number(req.query?.concesionaria);
    let rows = [];

    if (Number.isInteger(concesionariaId) && concesionariaId > 0) {
      rows = await giama_renting.query(
        `SELECT nro_contrato_comodato
         FROM vehiculos
         WHERE tipo_ingreso = 'COMODATO'
           AND nro_contrato_comodato IS NOT NULL
           AND concesionaria_comodato = ?`,
        {
          replacements: [concesionariaId],
          type: QueryTypes.SELECT,
        }
      );
    } else {
      rows = await giama_renting.query(
        `SELECT nro_contrato_comodato
         FROM vehiculos
         WHERE tipo_ingreso = 'COMODATO'
           AND nro_contrato_comodato IS NOT NULL`,
        {
          type: QueryTypes.SELECT,
        }
      );
    }

    const proximoNro = calcularProximoNroComodato(
      rows.map((r) => r.nro_contrato_comodato)
    );

    return res.send({
      status: true,
      proximo_nro: proximoNro,
    });
  } catch (error) {
    console.error("Error en getProximoNroContratoComodato:", error);
    const { body } = handleError(error, "próximo número de comodato", acciones.get);
    return res.send(body);
  }
};

export const insertVehiculo = async (req) => {
  const {
    modelo,
    tipo_ingreso,
    concesionaria_comodato,
    nro_contrato_comodato,
    dominio,
    estado_actual,
    fecha_factura,
    cuenta_contable,
    cuenta_secundaria,
    fecha_ingreso,
    nro_chasis,
    nro_motor,
    kilometros,
    fecha_medicion_km,
    color,
    sucursal,
    ubicacion,
    numero_comprobante_1,
    numero_comprobante_2,
    usuario,
    proveedor_vehiculo,
    transaction_1,
    transaction_2,
    importacion_masiva,
    meses_amortizacion_masiva,
    observaciones,
    importe_neto,
    importe_iva,
    importe_iva_10_5,
    tasa_IIBB_CABA,
    tasa_IIBB,
    tasa_IVA,
    importe_tasa_IIBB_CABA,
    importe_tasa_IIBB,
    importe_tasa_IVA,
    importe_total,
  } = req.body;

  const tipoIngresoNormalizado = String(tipo_ingreso || "COMPRA")
    .trim()
    .toUpperCase();
  if (
    tipoIngresoNormalizado !== "COMPRA" &&
    tipoIngresoNormalizado !== "COMODATO"
  ) {
    return {
      status: false,
      message: "El tipo de ingreso debe ser COMPRA o COMODATO",
    };
  }
  const esComodato = tipoIngresoNormalizado === "COMODATO";

  if (esComodato) {
    const camposObligatoriosComodato = [
      "modelo",
      "sucursal",
      "concesionaria_comodato",
      "nro_contrato_comodato",
    ];
    const mensajeErrorComodato = validarCamposObligatorios(
      req.body,
      camposObligatoriosComodato,
      "vehículo en comodato"
    );
    if (mensajeErrorComodato) {
      return { status: false, message: mensajeErrorComodato };
    }

    const concesionariaId = Number(concesionaria_comodato);
    const nroContratoNum = Number(nro_contrato_comodato);
    if (
      !Number.isInteger(concesionariaId) ||
      concesionariaId <= 0 ||
      !Number.isInteger(nroContratoNum) ||
      nroContratoNum <= 0
    ) {
      return {
        status: false,
        message:
          "Debe seleccionar un concesionario válido y un número de contrato de comodato válido (entero mayor a 0)",
      };
    }

    const estadoSolicitado =
      estado_actual !== undefined &&
      estado_actual !== null &&
      estado_actual !== ""
        ? Number(estado_actual)
        : 6;
    if (
      Number.isNaN(estadoSolicitado) ||
      [5, 9, 10, 11].includes(estadoSolicitado)
    ) {
      return {
        status: false,
        message:
          "El estado inicial seleccionado no es válido para un vehículo en comodato",
      };
    }

    const dominioLimpio =
      dominio && String(dominio).trim()
        ? String(dominio).trim().toUpperCase()
        : null;

    const esMasiva = Boolean(importacion_masiva);
    const txGiama = transaction_1 || (await giama_renting.transaction());
    let insertedComodatoId;

    try {
      const result = await giama_renting.query(
        `INSERT INTO vehiculos (
          modelo, fecha_ingreso, precio_inicial, dominio, nro_chasis, nro_motor,
          kilometros_iniciales, kilometros_actuales, fecha_medicion_km,
          meses_amortizacion, color, sucursal, ubicacion,
          nro_factura_compra, tipo_ingreso, concesionaria_comodato, nro_contrato_comodato,
          estado_actual, usuario_ultima_modificacion, observaciones
        ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        {
          type: QueryTypes.INSERT,
          replacements: [
            modelo,
            fecha_ingreso ? fecha_ingreso : getTodayDate(),
            0,
            dominioLimpio,
            nro_chasis || null,
            nro_motor || null,
            kilometros || 0,
            kilometros || 0,
            fecha_medicion_km || null,
            0,
            color ? color : null,
            sucursal,
            ubicacion || null,
            null,
            "COMODATO",
            concesionariaId,
            nroContratoNum,
            estadoSolicitado,
            usuario || null,
            observaciones || null,
          ],
          transaction: txGiama,
        }
      );
      insertedComodatoId = result[0];
    } catch (error) {
      console.log(error);
      await txGiama.rollback();
      const { body } = handleError(error, "vehículo", acciones.post);
      return body;
    }

    if (!esMasiva && Array.isArray(req.files) && req.files.length > 0) {
      const folderPath = `giama_renting/vehiculos/${insertedComodatoId}`;
      for (const file of req.files) {
        const key = `${folderPath}/${uuidv4()}_${file.originalname}`;
        const command = new PutObjectCommand({
          Bucket: "giama-bucket",
          Key: key,
          Body: file.buffer,
          ContentType: file.mimetype,
        });
        try {
          await s3.send(command);
        } catch (err) {
          await txGiama.rollback();
          console.error("Error al subir imagen:", err);
          return {
            status: false,
            message: "Error al guardar las imágenes del vehículo",
          };
        }
      }
    }

    if (!esMasiva && !transaction_1) {
      await txGiama.commit();
    }

    return {
      status: true,
      id: insertedComodatoId,
      message: "El vehículo en comodato ha sido cargado con éxito",
    };
  }
  let cuentaRODN;
  let cuentaRDN2;
  let cuentaIC21;
  let cuentaIC22;
  let cuentaIC10;
  let cuentaIS10;
  let NroAsiento;
  let NroAsientoSecundario;
  let transaction_giama_renting;
  let transaction_pa7_giama_renting;
  let es_importacion_masiva;
  let meses_amortizacion_final;
  let cuenta_percepcion_IIBB;
  let cuenta_secundaria_percepcion_IIBB;
  let cuenta_percepcion_IIBB_CABA;
  let cuenta_secundaria_percepcion_IIBB_CABA;
  let cuenta_percepcion_IVA;
  let cuenta_secundaria_percepcion_IVA;
  let nombre_modelo;
  let costo_vehiculo_by_modelo;
  try {
    const result = await giama_renting.query("SELECT nombre FROM modelos WHERE id = ?", {
      replacements: [modelo],
      type: QueryTypes.SELECT
    })
    nombre_modelo = result[0]["nombre"]
  } catch (error) {
    const { body } = handleError(error, "nombre del modelo", acciones.get);
    return body;
  }
  try {
    const result = await giama_renting.query("SELECT precio FROM precios_modelos WHERE modelo = ?", {
      type: QueryTypes.SELECT,
      replacements: [modelo]
    })
    costo_vehiculo_by_modelo = result[0]["precio"]
  } catch (error) {
    const { body } = handleError(error, "costo del vehículo", acciones.get);
    return body;
  }

  if (!importacion_masiva) {
    es_importacion_masiva = false;
  } else {
    es_importacion_masiva = true;
  }

  if (!transaction_1 || !transaction_2) {
    transaction_giama_renting = await giama_renting.transaction();
    transaction_pa7_giama_renting = await pa7_giama_renting.transaction();
  } else {
    transaction_giama_renting = transaction_1;
    transaction_pa7_giama_renting = transaction_2;
  }
  let insertId;
  let meses_amortizacion;
  let numero_comprobante = `${padWithZeros(
    numero_comprobante_1,
    5
  )}${padWithZeros(numero_comprobante_2, 8)}`;
  const camposObligatorios = ["modelo", "sucursal"];
  const mensajeError = validarCamposObligatorios(
    req.body,
    camposObligatorios,
    "vehículo"
  );
  console.log(mensajeError);
  if (mensajeError) {
    return { status: false, message: mensajeError };
  }
  /*   const importe_neto = costo / 1.21;
    const importe_iva = costo - importe_neto; */
  try {
    meses_amortizacion = await getParametro("AMRT");
    cuentaRODN = await getParametro("RODN");
    cuentaIC21 = await getParametro("IC21");
    cuentaIC22 = await getParametro("IC22");
    cuentaRDN2 = await getParametro("RDN2");
    cuentaIC10 = await getParametro("IC10");
    cuentaIS10 = await getParametro("IS10");
  } catch (error) {
    const { body } = handleError(error, "parámetro");
    return body;
  }
  //obtengo cuentas percepcion IIBB, IIBB CABA e IVA si hay importe

  try {
    const result = await giama_renting.query(
      `SELECT valor_str
        FROM parametros
        WHERE codigo IN ('PIBB', 'PIB2', 'PIBC', 'PIC2', 'PIVA', 'PIV2');`,
      {
        type: QueryTypes.SELECT,
      }
    );
    if (!result.length)
      throw new Error(
        "No se encontraron los codigos de parametros de percepcion"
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
      }`
    );
  }
  if (es_importacion_masiva) {
    meses_amortizacion_final = meses_amortizacion_masiva;
  } else {
    meses_amortizacion_final = meses_amortizacion;
  }
  //buscar numeros de asiento y asiento secundario
  try {
    NroAsiento = await getNumeroAsiento();
    NroAsientoSecundario = await getNumeroAsientoSecundario();
  } catch (error) {
    const { body } = handleError(error, "número de asiento");
    return body;
  }



  try {
    const result = await giama_renting.query(
      `INSERT INTO vehiculos (modelo, fecha_ingreso, 
        precio_inicial, nro_chasis, nro_motor,
        kilometros_iniciales, kilometros_actuales, fecha_medicion_km, meses_amortizacion, color, sucursal, ubicacion,
        nro_factura_compra, estado_actual, usuario_ultima_modificacion, observaciones)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      {
        type: QueryTypes.INSERT,
        replacements: [
          modelo,
          fecha_ingreso ? fecha_ingreso : getTodayDate(),
          costo_vehiculo_by_modelo,
          nro_chasis,
          nro_motor,
          kilometros,
          kilometros,
          fecha_medicion_km,
          meses_amortizacion_final,
          color ? color : null,
          sucursal,
          ubicacion,
          numero_comprobante,
          6,
          usuario,
          observaciones
        ],
        transaction: transaction_giama_renting,
      }
    );
    insertId = result[0]; // este es el id insertado
  } catch (error) {
    console.log(error);
    transaction_giama_renting.rollback();
    const { body } = handleError(error, "vehículo", acciones.post);
    return body;
  }
  let concepto = `Ingreso de vehículo. Marca/Modelo: ${nombre_modelo} ID: ${insertId}`;
  if (!es_importacion_masiva) {
    //ingreso imagenes
    const files = req.files;
    if (!Array.isArray(files))
      return {
        status: false,
        message: "Error al cargar archivos de imágenes",
      };
    const folderPath = `giama_renting/vehiculos/${insertId}`;

    for (const file of files) {
      const key = `${folderPath}/${uuidv4()}_${file.originalname}`;
      const command = new PutObjectCommand({
        Bucket: "giama-bucket",
        Key: key,
        Body: file.buffer,
        ContentType: file.mimetype,
      });

      try {
        await s3.send(command);
      } catch (err) {
        transaction_giama_renting.rollback();
        console.error("Error al subir imagen:", err);
        return {
          status: false,
          message: "Error al guardar las imágenes del vehículo",
        };
      }
    }
  }
  //movimiento proveedores
  try {
    await movimientosProveedores({
      fecha_factura: fecha_factura,
      cod_proveedor: proveedor_vehiculo,
      tipo_comprobante: 1,
      numero_comprobante_1,
      numero_comprobante_2,
      importe_neto: importe_neto,
      importe_iva: importe_iva,
      importe_iva_10_5: importe_iva_10_5,
      importe_total: importe_total,
      cuenta_concepto: cuentaRODN,
      NroAsiento,
      NroAsientoSecundario,
      usuario: usuario,
      transaction_asientos: transaction_pa7_giama_renting,
      importe_tasa_IIBB: importe_tasa_IIBB,
      importe_tasa_IVA: importe_tasa_IVA,
      importe_tasa_IIBB_CABA: importe_tasa_IIBB_CABA,
      tasa_IIBB: tasa_IIBB,
      tasa_IIBB_CABA: tasa_IIBB_CABA,
      tasa_IVA: tasa_IVA
    });
  } catch (error) {
    transaction_giama_renting.rollback();
    const { body } = handleError(
      error,
      "Movimientos proveedores",
      acciones.post
    );
    return body;
  }
  //asientos
  try {
    //asientos
    await asientoContable(
      "c_movimientos",
      NroAsiento,
      cuentaRODN,
      "D",
      importe_neto,
      concepto,
      transaction_pa7_giama_renting,
      numero_comprobante,
      fecha_factura,
      NroAsientoSecundario,
      "FA"
    );
    if (importe_iva > 0) {
      await asientoContable(
        "c_movimientos",
        NroAsiento,
        cuentaIC21,
        "D",
        importe_iva,
        concepto,
        transaction_pa7_giama_renting,
        numero_comprobante,
        fecha_factura,
        NroAsientoSecundario,
        "FA"
      );
    }
    if (importe_iva_10_5 > 0) {
      await asientoContable(
        "c_movimientos",
        NroAsiento,
        cuentaIC10,
        "D",
        importe_iva_10_5,
        concepto,
        transaction_pa7_giama_renting,
        numero_comprobante,
        fecha_factura,
        NroAsientoSecundario,
        "FA"
      );
    }
    if (importe_tasa_IVA > 0) {
      await asientoContable(
        "c_movimientos",
        NroAsiento,
        cuenta_percepcion_IVA,
        "D",
        importe_tasa_IVA,
        concepto,
        transaction_pa7_giama_renting,
        numero_comprobante,
        fecha_factura,
        NroAsientoSecundario,
        "FA"
      );
    }
    if (importe_tasa_IIBB > 0) {
      await asientoContable(
        "c_movimientos",
        NroAsiento,
        cuenta_percepcion_IIBB,
        "D",
        importe_tasa_IIBB,
        concepto,
        transaction_pa7_giama_renting,
        numero_comprobante,
        fecha_factura,
        NroAsientoSecundario,
        "FA"
      );
    }
    if (importe_tasa_IIBB_CABA > 0) {
      await asientoContable(
        "c_movimientos",
        NroAsiento,
        cuenta_percepcion_IIBB_CABA,
        "D",
        importe_tasa_IIBB_CABA,
        concepto,
        transaction_pa7_giama_renting,
        numero_comprobante,
        fecha_factura,
        NroAsientoSecundario,
        "FA"
      );
    }
    await asientoContable(
      "c_movimientos",
      NroAsiento,
      cuenta_contable,
      "H",
      importe_total,
      concepto,
      transaction_pa7_giama_renting,
      numero_comprobante,
      fecha_factura,
      NroAsientoSecundario,
      "FA"
    );
    //asientos secundarios
    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario,
      cuentaRDN2,
      "D",
      importe_neto,
      concepto,
      transaction_pa7_giama_renting,
      numero_comprobante,
      fecha_factura,
      null,
      "FA"
    );
    if (importe_iva > 0) {
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario,
        cuentaIC22,
        "D",
        importe_iva,
        concepto,
        transaction_pa7_giama_renting,
        numero_comprobante,
        fecha_factura,
        null,
        "FA"
      );
    }
    if (importe_iva_10_5 > 0) {
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario,
        cuentaIS10,
        "D",
        importe_iva,
        concepto,
        transaction_pa7_giama_renting,
        numero_comprobante,
        fecha_factura,
        null,
        "FA"
      );
    }
    if (importe_tasa_IVA > 0) {
      await asientoContable(
        "c_movimientos",
        NroAsientoSecundario,
        cuenta_secundaria_percepcion_IVA,
        "D",
        importe_tasa_IVA,
        concepto,
        transaction_pa7_giama_renting,
        numero_comprobante,
        fecha_factura,
        null,
        "FA"
      );
    }
    if (importe_tasa_IIBB > 0) {
      await asientoContable(
        "c_movimientos",
        NroAsientoSecundario,
        cuenta_secundaria_percepcion_IIBB,
        "D",
        importe_tasa_IIBB,
        concepto,
        transaction_pa7_giama_renting,
        numero_comprobante,
        fecha_factura,
        null,
        "FA"
      );
    }
    if (importe_tasa_IIBB_CABA > 0) {
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario,
        cuenta_secundaria_percepcion_IIBB_CABA,
        "D",
        importe_tasa_IIBB_CABA,
        concepto,
        transaction_pa7_giama_renting,
        numero_comprobante,
        fecha_factura,
        null,
        "FA"
      );
    }
    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario,
      cuenta_secundaria,
      "H",
      importe_total,
      concepto,
      transaction_pa7_giama_renting,
      numero_comprobante,
      fecha_factura,
      null,
      "FA"
    );
  } catch (error) {
    console.log(error);
    transaction_giama_renting.rollback();
    transaction_pa7_giama_renting.rollback();
    const { body } = handleError(error);
    return body;
  }
  if (!es_importacion_masiva) {
    transaction_giama_renting.commit();
    transaction_pa7_giama_renting.commit();
  }
  return {
    status: true,
    message: "El vehículo ha sido cargado con éxito",
  };
};

export const getVehiculos = async (req, res) => {
  const hoy = getTodayDate();
  try {
    const resultado = await giama_renting.query(
      `SELECT 
  vehiculos.*, 
  conc.nombre AS concesionaria_comodato_nombre,
  (IFNULL(alq.id_vehiculo, 0) <> 0) AS vehiculo_alquilado,
  (IFNULL(con.id_vehiculo, 0) <> 0) AS vehiculo_reservado,
  CONCAT(cli.nombre, ' ', cli.apellido) AS chofer_actual,
  cli.razon_social
FROM vehiculos
LEFT JOIN concesionarios conc ON vehiculos.concesionaria_comodato = conc.id
LEFT JOIN (
  SELECT a.id_vehiculo
  FROM alquileres a
  WHERE ? BETWEEN a.fecha_desde AND a.fecha_hasta
    AND (a.anulado = 0 OR a.anulado IS NULL)
  GROUP BY a.id_vehiculo
) AS alq ON vehiculos.id = alq.id_vehiculo

LEFT JOIN (
  SELECT ca.id_vehiculo, ca.id_cliente
  FROM contratos_alquiler ca
  WHERE ? BETWEEN ca.fecha_desde AND ca.fecha_hasta
  GROUP BY ca.id_vehiculo, ca.id_cliente
) AS con ON vehiculos.id = con.id_vehiculo

LEFT JOIN clientes cli ON con.id_cliente = cli.id;
`,
      {
        type: QueryTypes.SELECT,
        replacements: [hoy, hoy],
      }
    );
    return res.send(resultado);
  } catch (error) {
    const { body } = handleError(error, "vehículos", acciones.get);
    return res.send(body);
  }
};

export const getVehiculosById = async (req, res) => {
  const { id, fecha } = req.body;
  const hoy = getTodayDate();
  if (!fecha) {
    try {
      const resultado = await giama_renting.query(
        `SELECT 
      vehiculos.*, 
      conc.nombre AS concesionaria_comodato_nombre,
      (IFNULL(alq.id_vehiculo, 0) <> 0) AS vehiculo_alquilado,
      (IFNULL(con.id_vehiculo, 0) <> 0) AS vehiculo_reservado
   FROM vehiculos
   LEFT JOIN concesionarios conc ON vehiculos.concesionaria_comodato = conc.id
   LEFT JOIN (
     SELECT id_vehiculo 
     FROM alquileres 
     WHERE ? BETWEEN fecha_desde AND fecha_hasta
   ) AS alq ON vehiculos.id = alq.id_vehiculo
   LEFT JOIN (
     SELECT id_vehiculo 
     FROM contratos_alquiler 
     WHERE ? BETWEEN fecha_desde AND fecha_hasta
   ) AS con ON vehiculos.id = con.id_vehiculo
   WHERE vehiculos.id = ?`,
        {
          type: QueryTypes.SELECT,
          replacements: [hoy, hoy, id],
        }
      );
      return res.send(resultado);
    } catch (error) {
      const { body } = handleError(error, "vehículos", acciones.get);
      return res.send(body);
    }
  }
  if (fecha) {
    try {
      const resultado = await giama_renting.query(
        `SELECT 
      vehiculos.*, 
      (IFNULL(alq.id_vehiculo, 0) <> 0) AS vehiculo_alquilado,
      (IFNULL(con.id_vehiculo, 0) <> 0) AS vehiculo_reservado,
      DATEDIFF(?, fecha_ingreso) AS dias_diferencia,
      DATEDIFF(?, fecha_inicio_amortizacion) AS dias_diferencia_amortizacion
   FROM vehiculos
   LEFT JOIN (
     SELECT id_vehiculo 
     FROM alquileres 
     WHERE ? BETWEEN fecha_desde AND fecha_hasta
   ) AS alq ON vehiculos.id = alq.id_vehiculo
   LEFT JOIN (
     SELECT id_vehiculo 
     FROM contratos_alquiler 
     WHERE ? BETWEEN fecha_desde AND fecha_hasta
   ) AS con ON vehiculos.id = con.id_vehiculo
   WHERE vehiculos.id = ?`,
        {
          type: QueryTypes.SELECT,
          replacements: [fecha, hoy, hoy, hoy, id],
        }
      );
      return res.send(resultado);
    } catch (error) {
      const { body } = handleError(error, "vehículos", acciones.get);
      return res.send(body);
    }
  }
};

export const postVehiculo = async (req, res) => {
  try {
    const validacionArchivos = validarArchivo(req.files, ["png", "jpg", "jpeg", "webp", "pdf"], ["image/png", "image/jpeg", "image/webp", "application/pdf"]);
    if (!validacionArchivos.valido) {
      return res.send({ status: false, message: validacionArchivos.message });
    }
    const result = await insertVehiculo(req);
    return res.send(result);
  } catch (error) {
    console.log(error);
    return res.send(error);
  }
};

export const postImagenesVehiculo = async (req, res) => {
  try {
    const validacionArchivos = validarArchivo(req.files, ["png", "jpg", "jpeg", "webp", "pdf"], ["image/png", "image/jpeg", "image/webp", "application/pdf"]);
    if (!validacionArchivos.valido) {
      return res.send({ status: false, message: validacionArchivos.message });
    }

    const { id } = req.body;
    const files = req.files;

    const uploadResult = await uploadImagesToS3(
      files,
      `giama_renting/vehiculos/${id}`
    );

    return res.send(uploadResult);
  } catch (error) {
    console.error(error);
    return res.send({ status: false, message: "Error al subir imágenes" });
  }
};

export const getImagenesVehiculos = async (req, res) => {
  const { id } = req.body;
  const prefix = `giama_renting/vehiculos/${id}/`;
  const s3 = new S3Client({
    region: "us-west-2",
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID,
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    },
  });
  try {
    const command = new ListObjectsV2Command({
      Bucket: "giama-bucket",
      Prefix: prefix,
    });

    const data = await s3.send(command);

    if (!data.Contents) return res.json([]);

    const archivos = await Promise.all(
      data.Contents.map(async (file) => {
        const url = await getSignedUrl(
          s3,
          new GetObjectCommand({
            Bucket: "giama-bucket",
            Key: file.Key,
          }),
          { expiresIn: 3600 }
        ); // 1 hora

        return {
          key: file.Key,
          url,
          lastModified: file.LastModified,
        };
      })
    );

    res.json(archivos);
  } catch (error) {
    console.error("Error al obtener imágenes del vehículo:", error);
    return res.send({
      status: false,
      message: "Error al obtener imágenes del vehículo",
    });
  }
};

export const eliminarImagenes = async (req, res) => {
  console.log("Key recibido:", req.body.key);
  const { key } = req.body;

  const params = {
    Bucket: "giama-bucket",
    Key: key,
  };

  try {
    const command = new DeleteObjectCommand(params);
    await s3.send(command);

    return res.send({ status: true, message: "Imagen eliminada con éxito" });
  } catch (error) {
    console.error("Error al eliminar imagen:", error);
    return res.send({ status: false, message: "Error al eliminar imagen" });
  }
};

export const updateVehiculo = async (req, res) => {
  const {
    id,
    nro_chasis,
    fecha_inicio_amortizacion,
    nro_motor,
    kilometros,
    fecha_medicion_km,
    proveedor_gps,
    nro_serie_gps,
    dispositivo,
    meses_amortizacion,
    color,
    dominio,
    dominio_provisorio,
    calcomania,
    gnc,
    sucursal,
    ubicacion,
    estado,
    polarizado,
    cubre_asiento,
    usuario,
    observaciones,
    facturaVentaData,
    concesionaria_comodato,
    nro_contrato_comodato
  } = req.body;
  let vehiculoAnterior;
  let fechaDePreparacion;
  let fechaDeAmortizacion;
  const userRoles = req.user?.roles.split(",")
  console.log(userRoles.includes("2") || userRoles.includes("1"))
  try {
    vehiculoAnterior = await giama_renting.query(
      "SELECT * FROM vehiculos WHERE id = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id],
      }
    );
  } catch (error) {
    const { body } = handleError(error, "vehículo", acciones.get);
    return res.send(body);
  }
  const validationVehiculoAnterior = validateArray(
    vehiculoAnterior,
    "vehiculos"
  );
  if (validationVehiculoAnterior) {
    return res.send(validationVehiculoAnterior);
  }

  const esComodato =
    String(vehiculoAnterior[0]["tipo_ingreso"] || "COMPRA").toUpperCase() ===
    "COMODATO";

  if (esComodato) {
    if (
      fecha_inicio_amortizacion &&
      String(fecha_inicio_amortizacion).trim() !== ""
    ) {
      return res.send({
        status: false,
        message: "Un vehículo en comodato no se amortiza.",
      });
    }
    if (
      meses_amortizacion !== undefined &&
      meses_amortizacion !== null &&
      meses_amortizacion !== "" &&
      Number(meses_amortizacion) > 0
    ) {
      return res.send({
        status: false,
        message: "Un vehículo en comodato no se amortiza.",
      });
    }
  }

  //PERMISOS ESPECIFICOS

  //FINANZAS


  if (fecha_inicio_amortizacion && vehiculoAnterior[0]["fecha_inicio_amortizacion"] !== fecha_inicio_amortizacion && (!userRoles.includes("2") && !userRoles.includes("1"))) {
    return res.send({ status: false, message: "Se requiere permiso de finanzas para poder realizar cambio de la fecha inicio de amortización" })
  }
  if (meses_amortizacion && vehiculoAnterior[0]["meses_amortizacion"] !== meses_amortizacion && (!userRoles.includes("2") && !userRoles.includes("1"))) {
    return res.send({ status: false, message: "Se requiere permiso de finanzas para poder realizar cambio de los meses amortización" })
  }

  const checkPermisoFinanzas = (campoReq, campoAnt, nombre) => {
    // Si viene en el body y es distinto al que estaba, validamos
    if (campoReq !== undefined && campoReq !== null && String(campoReq) !== String(campoAnt || "")) {
      if (!userRoles.includes("2") && !userRoles.includes("1")) {
        return { status: false, message: `Se requiere permiso de finanzas para poder realizar cambio de ${nombre}` };
      }
    }
    return null;
  }

  let errGen =
    checkPermisoFinanzas(nro_chasis, vehiculoAnterior[0]["nro_chasis"], "número de chasis") ||
    checkPermisoFinanzas(nro_motor, vehiculoAnterior[0]["nro_motor"], "número de motor") ||
    checkPermisoFinanzas(color, vehiculoAnterior[0]["color"], "color") ||
    checkPermisoFinanzas(observaciones, vehiculoAnterior[0]["observaciones"], "observaciones") ||
    checkPermisoFinanzas(dominio, vehiculoAnterior[0]["dominio"], "dominio") ||
    checkPermisoFinanzas(dominio_provisorio, vehiculoAnterior[0]["dominio_provisorio"], "dominio provisorio") ||
    (esComodato
      ? checkPermisoFinanzas(
          concesionaria_comodato,
          vehiculoAnterior[0]["concesionaria_comodato"],
          "concesionaria de comodato"
        ) ||
        checkPermisoFinanzas(
          nro_contrato_comodato,
          vehiculoAnterior[0]["nro_contrato_comodato"],
          "número de contrato de comodato"
        )
      : null);

  if (errGen) return res.send(errGen);

  //ADMINISTRACION

  const checkPermisoAdmin = (campoReq, campoAnt, nombre) => {
    if (campoReq !== undefined && campoReq !== null && String(campoReq) !== String(campoAnt || "")) {
      if (!userRoles.includes("4") && !userRoles.includes("2") && !userRoles.includes("1")) {
        return { status: false, message: `Se requiere permiso de administración/finanzas para poder realizar cambio de ${nombre}` };
      }
    }
    return null;
  }

  let errPrep =
    checkPermisoAdmin(kilometros, vehiculoAnterior[0]["kilometros_actuales"], "kilómetros") ||
    checkPermisoAdmin(fecha_medicion_km, vehiculoAnterior[0]["fecha_medicion_km"], "fecha de medición") ||
    checkPermisoAdmin(ubicacion, vehiculoAnterior[0]["ubicacion"], "ubicación");

  if (errPrep) return res.send(errPrep);

  if (dispositivo && vehiculoAnterior[0]["dispositivo_peaje"] !== dispositivo && (!userRoles.includes("4") && !userRoles.includes("2") && !userRoles.includes("1"))) {
    return res.send({ status: false, message: "Se requiere permiso de administración para poder realizar cambio de dispositivo peaje" })
  }

  const estadoAnterior = Number(vehiculoAnterior[0]["estado_actual"]);
  const estadoNuevo =
    estado !== undefined && estado !== null && estado !== ""
      ? Number(estado)
      : estadoAnterior;
  const esVendidoFacturadoAnterior =
    estadoAnterior === 11 || Boolean(vehiculoAnterior[0]["fecha_venta"]);

  if (esComodato && ([5, 9, 10, 11].includes(estadoNuevo) || Boolean(facturaVentaData))) {
    return res.send({
      status: false,
      message: "No se puede vender ni facturar un vehículo ingresado en comodato."
    });
  }

  if (esVendidoFacturadoAnterior && estadoNuevo !== estadoAnterior) {
    return res.send({
      status: false,
      message: "No se puede modificar manualmente el estado de un vehículo en Vendido Facturado. Debe anular la factura mediante Nota de Crédito."
    });
  }

  if (estadoAnterior !== 11 && estadoNuevo === 11 && !facturaVentaData) {
    return res.send({
      status: false,
      message: "No se puede pasar manualmente un vehículo a Vendido Facturado sin generar la factura de venta."
    });
  }

  if (estado && String(vehiculoAnterior[0]["estado_actual"]) !== String(estado) &&
    String(estado) !== "10" && String(estado) !== "11" &&
    (!userRoles.includes("4") && !userRoles.includes("2") && !userRoles.includes("1"))) {
    return res.send({ status: false, message: "Se requiere permiso de administración para poder realizar cambio de estado del vehículo" })
  }

  if (sucursal && String(vehiculoAnterior[0]["sucursal"]) !== String(sucursal) && (!userRoles.includes("4") && !userRoles.includes("2") && !userRoles.includes("1"))) {
    return res.send({ status: false, message: "Se requiere permiso de administración para poder realizar cambio de sucursal" })
  }

  if (proveedor_gps && String(vehiculoAnterior[0]["proveedor_gps"]) !== String(proveedor_gps) && (!userRoles.includes("4") && !userRoles.includes("2") && !userRoles.includes("1"))) {
    return res.send({ status: false, message: "Se requiere permiso de administración para poder realizar cambio del proveedor GPS" })
  }

  if (nro_serie_gps && String(vehiculoAnterior[0]["nro_serie_gps"]) !== String(nro_serie_gps) && (!userRoles.includes("4") && !userRoles.includes("2") && !userRoles.includes("1"))) {
    return res.send({ status: false, message: "Se requiere permiso de administración para poder realizar cambio del número serie GPS" })
  }

  if (calcomania !== undefined && String(vehiculoAnterior[0]["calcomania"]) !== String(calcomania) && (!userRoles.includes("4") && !userRoles.includes("2") && !userRoles.includes("1"))) {
    return res.send({ status: false, message: "Se requiere permiso de administración para poder realizar cambio de calcomania" })
  }

  if (gnc !== undefined && String(vehiculoAnterior[0]["gnc"]) !== String(gnc) && (!userRoles.includes("4") && !userRoles.includes("2") && !userRoles.includes("1"))) {
    return res.send({ status: false, message: "Se requiere permiso de administración para poder realizar cambio de GNC" })
  }

  if (polarizado !== undefined && String(vehiculoAnterior[0]["polarizado"]) !== String(polarizado) && (!userRoles.includes("4") && !userRoles.includes("2") && !userRoles.includes("1"))) {
    return res.send({ status: false, message: "Se requiere permiso de administración para poder realizar cambio de polarizado" })
  }

  if (cubre_asiento !== undefined && String(vehiculoAnterior[0]["cubre_asiento"]) !== String(cubre_asiento) && (!userRoles.includes("4") && !userRoles.includes("2") && !userRoles.includes("1"))) {
    return res.send({ status: false, message: "Se requiere permiso de administración para poder realizar cambio de cubre asiento" })
  }



  let preparadoAhora =
    estado == 2 && vehiculoAnterior[0]["estado_actual"] == 1 ? true : false;

  if (!vehiculoAnterior[0]["fecha_preparacion"] && preparadoAhora) {
    fechaDePreparacion = getTodayDate();
  } else {
    fechaDePreparacion = vehiculoAnterior[0]["fecha_preparacion"];
  }

  if (esComodato) {
    fechaDeAmortizacion = null;
  } else if (
    !vehiculoAnterior[0]["fecha_inicio_amortizacion"] &&
    fecha_inicio_amortizacion
  ) {
    fechaDeAmortizacion = fecha_inicio_amortizacion;
  } else if (vehiculoAnterior[0]["fecha_inicio_amortizacion"]) {
    fechaDeAmortizacion = vehiculoAnterior[0]["fecha_inicio_amortizacion"];
  } else {
    fechaDeAmortizacion = null;
  }

  const mesesAmortizacionFinal = esComodato ? 0 : meses_amortizacion;

  let fechaVenta = vehiculoAnterior[0]["fecha_venta"] || null;
  let precioVenta = vehiculoAnterior[0]["precio_venta"] || null;

  if (String(estado) === "11") {
    if (!fechaVenta) {
      fechaVenta = getTodayDate();
    }
    if (facturaVentaData && facturaVentaData.importe_neto) {
      precioVenta = facturaVentaData.importe_neto;
    }
  }

  let activo = 1;
  if (fechaVenta) {
    activo = 0;
  }
  if (estado) {
    const [estadoNuevoInfo] = await giama_renting.query("SELECT nombre FROM estados_vehiculos WHERE id = ?", { replacements: [estado], type: QueryTypes.SELECT });
    if (
      estadoNuevoInfo &&
      (estadoNuevoInfo.nombre === 'Cobrado DT' ||
        estadoNuevoInfo.nombre === 'Reservado venta' ||
        estadoNuevoInfo.nombre === 'Devuelto comodato')
    ) {
      activo = 0;
    } else if (Number(estado) === 12) {
      activo = 0;
    }
  }

  try {
    let transaction_giama_renting = await giama_renting.transaction();
    let transaction_pa7_giama_renting = await pa7_giama_renting.transaction();
    let nro_factura = null;

    if (estado && String(estado) === "11" && facturaVentaData) {
      try {
        nro_factura = await facturaVentaVehiculo(
          facturaVentaData,
          usuario,
          dominio,
          dominio_provisorio,
          vehiculoAnterior,
          transaction_giama_renting,
          transaction_pa7_giama_renting
        );
      } catch (error) {
        await transaction_giama_renting.rollback();
        await transaction_pa7_giama_renting.rollback();
        const { body } = handleError(error, "Factura de venta", acciones.post);
        return res.send(body);
      }
    }

    const comodatoUpdateClause = esComodato
      ? `, concesionaria_comodato = :concesionaria_comodato, nro_contrato_comodato = :nro_contrato_comodato`
      : "";

    await giama_renting.query(
      `UPDATE vehiculos SET  dominio = :dominio, dominio_provisorio = :dominio_provisorio, nro_chasis = :nro_chasis, nro_motor = :nro_motor,
        kilometros_actuales = :kilometros, fecha_medicion_km = :fecha_medicion_km, proveedor_gps = :proveedor_gps, nro_serie_gps = :nro_serie_gps,
        dispositivo_peaje = :dispositivo, meses_amortizacion = :meses_amortizacion, color = :color,
        calcomania = :calcomania, gnc = :gnc, fecha_preparacion = :fechaDePreparacion, 
        fecha_inicio_amortizacion = :fechaDeAmortizacion, sucursal = :sucursal, ubicacion = :ubicacion, estado_actual = :estado,
        polarizado = :polarizado, cubre_asiento = :cubre_asiento, activo = :activo, fecha_venta = :fechaVenta, precio_venta = :precioVenta,
        usuario_ultima_modificacion = :usuario, observaciones = :observaciones${comodatoUpdateClause}
        WHERE id = :id`,
      {
        type: QueryTypes.UPDATE,
        replacements: {
          dominio: dominio ? dominio : null,
          dominio_provisorio: dominio_provisorio ? dominio_provisorio : null,
          nro_chasis,
          nro_motor,
          kilometros,
          fecha_medicion_km: fecha_medicion_km ? fecha_medicion_km : null,
          proveedor_gps: proveedor_gps ? proveedor_gps : null,
          nro_serie_gps: nro_serie_gps ? nro_serie_gps : null,
          dispositivo: dispositivo ? dispositivo : null,
          meses_amortizacion: mesesAmortizacionFinal,
          color,
          calcomania,
          gnc,
          fechaDePreparacion,
          fechaDeAmortizacion,
          sucursal,
          ubicacion: ubicacion ? ubicacion : null,
          estado,
          polarizado,
          cubre_asiento,
          activo,
          fechaVenta: fechaVenta ? fechaVenta : null,
          precioVenta: precioVenta ? precioVenta : null,
          usuario,
          observaciones: observaciones ? observaciones : null,
          ...(esComodato
            ? {
                concesionaria_comodato:
                  concesionaria_comodato !== undefined && concesionaria_comodato !== ""
                    ? Number(concesionaria_comodato)
                    : vehiculoAnterior[0]["concesionaria_comodato"],
                nro_contrato_comodato:
                  nro_contrato_comodato !== undefined && nro_contrato_comodato !== ""
                    ? Number(nro_contrato_comodato)
                    : vehiculoAnterior[0]["nro_contrato_comodato"],
              }
            : {}),
          id,
        },
        transaction: transaction_giama_renting
      }
    );

    await transaction_giama_renting.commit();
    await transaction_pa7_giama_renting.commit();

  } catch (error) {
    const { body } = handleError(error, "vehículo", acciones.update);
    return res.send(body);
  }
  return res.send({
    status: true,
    message: "El vehículo ha sido actualizado con éxito",
  });
};

export const getCostosPeriodo = async (req, res) => {
  const { mes, anio, id_vehiculo } = req.body;
  if (!id_vehiculo) {
    return res.send({ status: false, message: "No hay vehículo especificado" });
  }

  if (!mes && !anio) {
    try {
      const result = await giama_renting.query(
        `SELECT costos_ingresos.id_vehiculo, conceptos_costos.nombre, conceptos_costos.id AS id_costo, conceptos_costos.activable,
        costos_ingresos.comprobante, costos_ingresos.fecha,
        costos_ingresos.importe_neto
        FROM costos_ingresos
        LEFT JOIN conceptos_costos ON costos_ingresos.id_concepto = conceptos_costos.id
        WHERE costos_ingresos.id_vehiculo = ?
        AND conceptos_costos.activable = 0
        AND costos_ingresos.anulado = 0
        ORDER BY 
	      (costos_ingresos.importe_neto < 0),
	      costos_ingresos.importe_neto DESC`,
        {
          type: QueryTypes.SELECT,
          replacements: [id_vehiculo],
        }
      );
      const agrupado = {};
      const validatorResult = validateArray(result, "costos");
      if (validatorResult) {
        return res.send(validatorResult);
      }
      result?.forEach((costo) => {
        const nombre = costo.nombre;
        if (!agrupado[nombre]) agrupado[nombre] = [];
        agrupado[nombre].push(costo);
      });
      return res.send(agrupado);
    } catch (error) {
      console.log(error);
      const { body } = handleError(error, "ficha del vehículo", acciones.get);
      return res.send(body);
    }
  } else if (mes && anio) {
    try {
      const result = await giama_renting.query(
        `
        SELECT costos_ingresos.id_vehiculo, conceptos_costos.nombre, conceptos_costos.id AS id_costo, conceptos_costos.activable,
        costos_ingresos.comprobante, costos_ingresos.fecha,
        costos_ingresos.importe_neto
        FROM costos_ingresos
        LEFT JOIN conceptos_costos ON costos_ingresos.id_concepto = conceptos_costos.id
        WHERE costos_ingresos.id_vehiculo = ?
        AND YEAR(costos_ingresos.fecha) = ? AND MONTH(costos_ingresos.fecha) = ?
        AND conceptos_costos.activable = 0
        AND costos_ingresos.anulado = 0
        ORDER BY 
	      (costos_ingresos.importe_neto < 0),
	      costos_ingresos.importe_neto DESC`,
        {
          type: QueryTypes.SELECT,
          replacements: [id_vehiculo, anio, mes],
        }
      );
      const agrupado = {};
      if (!result.length) {
        return res.send({});
      }
      result?.forEach((costo) => {
        const nombre = costo.nombre;
        if (!agrupado[nombre]) agrupado[nombre] = [];
        agrupado[nombre].push(costo);
      });

      return res.send(agrupado);
    } catch (error) {
      console.log(error);
      const { body } = handleError(error, "ficha del vehículo", acciones.get);
      return res.send(body);
    }
  }
};

export const getCostoNetoVehiculo = async (req, res) => {
  const { id_vehiculo, mes, anio } = req.body;

  if (!id_vehiculo) {
    return res.send({ status: false, message: "Falta id del vehículo" });
  }
  let precio_inicial;
  let sum_gastos_activables;
  let precio_inicial_total;
  let fechaLimite = null;
  if (mes && anio) {
    // Construir último día del mes
    const ultimoDia = new Date(anio, mes, 0); // mes ya es 1-based
    fechaLimite = ultimoDia.toISOString().slice(0, 10); // 'YYYY-MM-DD'
  } else {
    // Si no se especifica periodo, usar hoy
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    fechaLimite = hoy.toISOString().slice(0, 10);
  }

  const query = `
    SELECT
      v.id AS id_vehiculo,
      v.precio_inicial,
      v.tipo_ingreso,
      COALESCE(SUM(ci.importe_neto), 0) AS importe_neto
    FROM vehiculos v
    LEFT JOIN costos_ingresos ci 
      ON ci.id_vehiculo = v.id
      AND ci.id_concepto IN (SELECT id FROM conceptos_costos WHERE activable)
      and ci.fecha <= ?
    WHERE v.id = ?
    GROUP BY v.id;
  `;

  try {
    const result = await giama_renting.query(query, {
      type: QueryTypes.SELECT,
      replacements: [fechaLimite, id_vehiculo],
    });
    if (!result.length) {
      return res.send({ costo_neto_total: 0 });
    }
    if (String(result[0]["tipo_ingreso"] || "COMPRA").toUpperCase() === "COMODATO") {
      return res.send({ costo_neto_total: 0 });
    }
    precio_inicial = result[0]["precio_inicial"];
    sum_gastos_activables = result[0]["importe_neto"];
    console.log(precio_inicial, sum_gastos_activables)
    precio_inicial_total = (parseFloat(precio_inicial) || 0) + ((parseFloat(sum_gastos_activables) || 0) * -1);
    console.log("precio total: ", precio_inicial_total)
    return res.send({
      costo_neto_total: precio_inicial_total,
    });
  } catch (error) {
    console.error(error);
    const { body } = handleError(
      error,
      "costo neto del vehículo",
      acciones.get
    );
    return res.send(body);
  }
};

export const getAlquileresPeriodo = async (req, res) => {
  const { id_vehiculo, mes, anio } = req.body;
  console.log(req.body);
  const inicioMes = new Date(anio, mes - 1, 1);
  const finMes = new Date(anio, mes, 0);

  try {
    const alquileres = await giama_renting.query(
      `
      SELECT a.*, c.nombre, c.apellido
      FROM alquileres a
      JOIN clientes c ON a.id_cliente = c.id
      WHERE a.id_vehiculo = ?
        ${mes && anio ? `AND a.fecha_desde <= ? AND a.fecha_hasta >= ?` : ""}
      `,
      {
        type: QueryTypes.SELECT,
        replacements:
          mes && anio
            ? [
              id_vehiculo,
              finMes.toISOString().split("T")[0],
              inicioMes.toISOString().split("T")[0],
            ]
            : [id_vehiculo],
      }
    );
    const validatorResult = validateArray(alquileres, "alquileres");
    if (validatorResult) {
      return res.send([]);
    }
    if (!mes || !anio) {
      const resultados = alquileres?.map((e) => {
        const fechaDesde = normalizarFecha(e.fecha_desde);
        const fechaHasta = normalizarFecha(e.fecha_hasta);
        const diasEnMes = diferenciaDias(fechaDesde, fechaHasta);

        return {
          nombre: e.nombre,
          apellido: e.apellido,
          fecha_desde: e.fecha_desde,
          fecha_hasta: e.fecha_hasta,
          importe_neto: e.importe_neto,
          importe_iva: e.importe_iva,
          dias_en_mes: diasEnMes,
        };
      });

      return res.send(resultados);
    } else {
      const resultados = alquileres.map((alquiler) => {
        const fechaDesde = normalizarFecha(alquiler.fecha_desde);
        const fechaHasta = normalizarFecha(alquiler.fecha_hasta);

        const inicioPeriodo = fechaDesde > inicioMes ? fechaDesde : inicioMes;
        const finPeriodo = fechaHasta < finMes ? fechaHasta : finMes;

        const diasTotales = diferenciaDias(fechaDesde, fechaHasta);
        const diasEnMes = diferenciaDias(inicioPeriodo, finPeriodo);

        const importe_neto = (alquiler.importe_neto / diasTotales) * diasEnMes;
        const importe_iva = (alquiler.importe_iva / diasTotales) * diasEnMes;

        return {
          id_alquiler: alquiler.id_alquiler,
          nombre: alquiler.nombre,
          apellido: alquiler.apellido,
          fecha_desde: alquiler.fecha_desde,
          fecha_hasta: alquiler.fecha_hasta,
          dias_en_mes: diasEnMes,
          importe_neto: importe_neto,
          importe_iva: importe_iva,
        };
      });

      const total = resultados?.reduce(
        (acc, curr) => {
          acc.importe_neto_total += curr.importe_neto;
          acc.importe_iva_total += curr.importe_iva;
          return acc;
        },
        { importe_neto_total: 0, importe_iva_total: 0 }
      );
      console.log(resultados);
      return res.send(resultados);
    }
  } catch (error) {
    console.error(error);
    const { body } = handleError(error, "alquileres", acciones.get);
    return res.send(body);
  }
};

export const getSituacionFlota = async (req, res) => {
  const hoy = getTodayDate();

  try {
    // Traer todos los estados definidos en la tabla
    const estadosDB = await giama_renting.query(
      "SELECT nombre FROM estados_vehiculos",
      { type: QueryTypes.SELECT }
    );

    const ESTADOS_ESTATICOS = estadosDB.map((e) => e.nombre);

    const resultado = await giama_renting.query(
      `SELECT 
  COALESCE(
    CASE 
      WHEN est.nombre = 'Cobrado DT' THEN est.nombre
      WHEN est.nombre = 'Devuelto comodato' THEN est.nombre
      WHEN est.nombre = 'Vendido Facturado' OR v.fecha_venta IS NOT NULL THEN 'Vendido Facturado'
      WHEN est.nombre IN ('Reservado venta', 'Vendido sin facturar') THEN est.nombre
      WHEN alq.id_vehiculo IS NOT NULL THEN 'alquilados'
      WHEN con.id_vehiculo IS NOT NULL THEN 'reservados'
      ELSE est.nombre
    END,
    'Sin estado'
  ) AS estado,
  COUNT(*) AS cantidad
FROM vehiculos v
LEFT JOIN estados_vehiculos est 
  ON est.id = v.estado_actual
LEFT JOIN (
  SELECT a.id_vehiculo
  FROM alquileres a
  LEFT JOIN recibos r ON a.nro_recibo = r.id
  WHERE :hoy BETWEEN a.fecha_desde AND a.fecha_hasta
   AND (a.anulado = 0 OR a.anulado IS NULL)
    AND (r.anulado = 0 OR r.anulado IS NULL)
  GROUP BY a.id_vehiculo
) alq ON alq.id_vehiculo = v.id
LEFT JOIN (
  SELECT id_vehiculo 
  FROM contratos_alquiler 
  WHERE :hoy BETWEEN fecha_desde AND fecha_hasta
  GROUP BY id_vehiculo
) con ON con.id_vehiculo = v.id
GROUP BY estado;
`,
      {
        replacements: { hoy },
        type: QueryTypes.SELECT,
      }
    );
    const validatorResult = validateArray(
      resultado,
      "estados de los vehículos"
    );
    if (validatorResult) {
      return res.send(validatorResult);
    }

    const resumen = {
      alquilados: 0,
      reservados: 0,
    };

    // Agregar estados desde tabla (estáticos)
    for (const nombre of ESTADOS_ESTATICOS) {
      resumen[nombre] = 0;
    }

    // Completar con datos reales
    resultado?.forEach((row) => {
      resumen[row.estado] = row.cantidad;
    });

    // Calcular total
    resumen.total = Object.entries(resumen)
      .filter(([estado]) => estado !== "total")
      .reduce((acum, [, cantidad]) => acum + cantidad, 0);

    return res.send(resumen);
  } catch (error) {
    console.log(error);
    const { body } = handleError(
      error,
      "estados de los vehículos",
      acciones.get
    );
    return res.send(body);
  }
};

export const getAmortizacion = async (req, res) => {
  const { id_vehiculo, mes, anio } = req.body;
  let precio_inicial;
  let meses_amortizacion;
  let sum_gastos_activables;
  let precio_inicial_total;
  let result;
  let dias_totales_amortizacion;
  let dias_transcurridos_amortizacion;
  let amortizacion;
  try {
    result = await giama_renting.query(
      `SELECT 
  vehiculos.id, 
  vehiculos.tipo_ingreso,
  conceptos_costos.nombre, 
  vehiculos.fecha_inicio_amortizacion,
  SUM(IFNULL(costos_ingresos.importe_neto, 0)) AS importe, 
  vehiculos.precio_inicial, 
  vehiculos.meses_amortizacion,
  DATEDIFF(?, vehiculos.fecha_inicio_amortizacion) AS dias_diferencia, 
  DATEDIFF(
    LAST_DAY(vehiculos.fecha_inicio_amortizacion), 
    vehiculos.fecha_inicio_amortizacion
  ) + 1 AS dias_diferencia_mes_amortizacion,
  DATEDIFF(
    LAST_DAY(vehiculos.fecha_inicio_amortizacion), 
    DATE_FORMAT(vehiculos.fecha_inicio_amortizacion, '%Y-%m-01')
  ) + 1 AS dias_totales_mes_amortizacion,
  DATE_ADD(
    vehiculos.fecha_inicio_amortizacion, 
    INTERVAL vehiculos.meses_amortizacion MONTH
  ) AS fecha_final_amortizacion,
  DATEDIFF(
    DATE_ADD(vehiculos.fecha_inicio_amortizacion, INTERVAL vehiculos.meses_amortizacion MONTH), 
    vehiculos.fecha_inicio_amortizacion
  ) AS dias_totales_amortizacion,
  DATEDIFF(?, vehiculos.fecha_inicio_amortizacion) AS dias_transcurridos_amortizacion,
  conceptos_costos.activable
  FROM vehiculos
  LEFT JOIN costos_ingresos ON vehiculos.id = costos_ingresos.id_vehiculo
  LEFT JOIN conceptos_costos ON costos_ingresos.id_concepto = conceptos_costos.id
  WHERE vehiculos.id = ?
GROUP BY costos_ingresos.id_concepto
ORDER BY conceptos_costos.ingreso_egreso DESC;`,
      {
        type: QueryTypes.SELECT,
        replacements: [getTodayDate(), getTodayDate(), id_vehiculo],
      }
    );
    const validatorResult = validateArray(result, "amortización");
    if (validatorResult) {
      return res.send(validatorResult);
    }
    if (
      String(result[0]["tipo_ingreso"] || "COMPRA").toUpperCase() === "COMODATO" ||
      !result[0]["dias_diferencia"] ||
      !Number(result[0]["meses_amortizacion"]) ||
      !Number(result[0]["dias_totales_amortizacion"])
    ) {
      return res.send({
        amortizacion: 0,
        amortizacion_todos_movimientos: 0,
      });
    }

    precio_inicial = parseFloat(result[0]["precio_inicial"]) || 0;
    meses_amortizacion = Number(result[0]["meses_amortizacion"]);
    sum_gastos_activables = result.reduce((total, item) => {
      return item.activable === 1 ? total + Math.abs(parseFloat(item.importe) || 0) : total;
    }, 0);
    precio_inicial_total = precio_inicial + sum_gastos_activables;
    dias_totales_amortizacion = result[0]["dias_totales_amortizacion"];
    dias_transcurridos_amortizacion =
      result[0]["dias_transcurridos_amortizacion"];

    let mesAmortizacion = result[0]["fecha_inicio_amortizacion"]
      ? parseInt(result[0]["fecha_inicio_amortizacion"].split("-")[1])
      : null;
    let anioAmortizacion = result[0]["fecha_inicio_amortizacion"]
      ? parseInt(result[0]["fecha_inicio_amortizacion"].split("-")[0])
      : null;

    if (mes < mesAmortizacion && anio <= anioAmortizacion) {
      //si el mes/anio que se busca es menor al mes/anio amrt, amrt es 0
      amortizacion = 0;
    } else if (mes == mesAmortizacion && anio == anioAmortizacion) {
      amortizacion =
        (precio_inicial_total / result[0]["dias_totales_amortizacion"]) *
        result[0]["dias_diferencia_mes_amortizacion"];
    } else if (
      (mes >= mesAmortizacion && anio >= anioAmortizacion) ||
      (!mes && !anio)
    ) {
      amortizacion = precio_inicial_total / meses_amortizacion;
    }
  } catch (error) {
    console.log(error);
    const { body } = handleError(
      error,
      "amortización del vehículo",
      acciones.get
    );
    return res.send(body);
  }

  console.log(
    precio_inicial_total,
    dias_totales_amortizacion,
    dias_transcurridos_amortizacion
  );

  return res.send({
    amortizacion: amortizacion,
    amortizacion_todos_movimientos:
      (precio_inicial_total / dias_totales_amortizacion) *
      dias_transcurridos_amortizacion,
  });
};

export const getFichas = async (req, res) => {
  try {
    const { mes, anio } = req.body;
    const filtroPorPeriodo = mes && anio;

    const fechaInicio = filtroPorPeriodo
      ? moment(`${anio}-${mes.toString().padStart(2, "0")}-01`)
        .startOf("month")
        .format("YYYY-MM-DD")
      : "1900-01-01";

    const fechaFin = filtroPorPeriodo
      ? moment(fechaInicio).endOf("month").format("YYYY-MM-DD")
      : moment().format("YYYY-MM-DD");
    console.log(fechaInicio, fechaFin);
    const conceptos = await giama_renting.query(
      `SELECT nombre FROM conceptos_costos`,
      { type: QueryTypes.SELECT }
    );
    const nombresConceptos = conceptos.map((c) => c.nombre);

    const queryConPeriodo = `
     
  SELECT
  v.id AS vehiculo,
  v.dominio,
  v.fecha_ingreso,
  v.fecha_inicio_amortizacion,
  v.fecha_preparacion,
  v.dominio_provisorio,

  -- Alquiler y días prorrateados desde subconsulta
  COALESCE(a.alquiler, 0) AS alquiler,
  COALESCE(a.dias_en_mes, 0) AS dias_en_mes,

  -- Costos activables para amortización
  COALESCE(activos.total_activables, 0) AS total_activables,

 -- Amortización mensual
CASE
  -- CASO 1: comodato o periodo anterior al inicio de amortización → 0
  WHEN v.tipo_ingreso = 'COMODATO' OR :fechaFin < v.fecha_inicio_amortizacion OR v.fecha_inicio_amortizacion IS NULL OR COALESCE(v.meses_amortizacion, 0) <= 0 THEN 0

  -- CASO 2: periodo incluye el mes de inicio de amortización → cálculo proporcional
  WHEN :fechaInicio <= v.fecha_inicio_amortizacion AND :fechaFin >= v.fecha_inicio_amortizacion THEN
    ROUND(
      (
        (v.precio_inicial + ROUND(ABS(COALESCE(activos.total_activables, 0)), 2)) /
        DATEDIFF(
        DATE_ADD(v.fecha_inicio_amortizacion, INTERVAL v.meses_amortizacion MONTH), 
        v.fecha_inicio_amortizacion
        )
      )
      * (DATEDIFF(:fechaFin, v.fecha_inicio_amortizacion) + 1),
      2
    )

  -- CASO 3: periodo posterior al inicio de amortización → amortización completa
  ELSE
    ROUND(
      (v.precio_inicial + ROUND(ABS(COALESCE(activos.total_activables, 0)), 2)) / v.meses_amortizacion,
      2
    )
END AS amortizacion,

  -- Costos detallados 
  JSON_ARRAYAGG(JSON_OBJECT('nombre', cc.nombre, 'importe', ci.importe_neto)) AS costos_detallados

FROM vehiculos v
LEFT JOIN (
  SELECT
    id_vehiculo,
    ROUND(SUM(
      CASE
        WHEN fecha_desde <= :fechaFin AND fecha_hasta >= :fechaInicio THEN
          (importe_neto / (DATEDIFF(fecha_hasta, fecha_desde) + 1)) *
          (DATEDIFF(LEAST(fecha_hasta, :fechaFin), GREATEST(fecha_desde, :fechaInicio)) + 1)
        ELSE 0
      END
    ), 2) AS alquiler,

    SUM(
      CASE
        WHEN fecha_desde <= :fechaFin AND fecha_hasta >= :fechaInicio THEN
          DATEDIFF(LEAST(fecha_hasta, :fechaFin), GREATEST(fecha_desde, :fechaInicio)) + 1
        ELSE 0
      END
    ) AS dias_en_mes

  FROM alquileres
  GROUP BY id_vehiculo
) a ON a.id_vehiculo = v.id

-- Costos e ingresos
LEFT JOIN costos_ingresos ci
  ON ci.id_vehiculo = v.id
  AND ci.fecha BETWEEN :fechaInicio AND :fechaFin

LEFT JOIN conceptos_costos cc ON cc.id = ci.id_concepto AND (cc.activable = 0 OR cc.activable IS NULL)

-- Subconsulta de costos activables
LEFT JOIN (
  SELECT ci2.id_vehiculo, SUM(ci2.importe_neto) AS total_activables
  FROM costos_ingresos ci2
  JOIN conceptos_costos cc2 ON cc2.id = ci2.id_concepto AND cc2.activable = 1
  GROUP BY ci2.id_vehiculo
) activos ON activos.id_vehiculo = v.id

GROUP BY v.id, v.dominio, v.dominio_provisorio,
         v.precio_inicial, v.meses_amortizacion, v.tipo_ingreso,
         a.alquiler, a.dias_en_mes, activos.total_activables;
`;

    const querySinPeriodo = `
     SELECT
        v.id AS vehiculo,
        v.dominio,
        v.fecha_ingreso,
        v.fecha_preparacion,
        v.fecha_inicio_amortizacion,
        v.dominio_provisorio,
        COALESCE(a.alquiler, 0) AS alquiler,
        COALESCE(a.dias_en_mes, 0) AS dias_en_mes,
CASE
  WHEN v.tipo_ingreso = 'COMODATO' OR v.fecha_inicio_amortizacion IS NULL OR COALESCE(v.meses_amortizacion, 0) <= 0 THEN 0
  ELSE ROUND(
    (
      (v.precio_inicial + ROUND(ABS(COALESCE(activos.total_activables, 0)), 2)) /
      DATEDIFF(DATE_ADD(v.fecha_inicio_amortizacion, INTERVAL v.meses_amortizacion MONTH), v.fecha_inicio_amortizacion)
    ) * DATEDIFF(CURDATE(), v.fecha_inicio_amortizacion),
    2
  )
END AS amortizacion,
        JSON_ARRAYAGG(JSON_OBJECT('nombre', cc.nombre, 'importe', ci.importe_neto)) AS costos_detallados
      FROM vehiculos v
      LEFT JOIN (
        SELECT
          id_vehiculo,
          ROUND(SUM(importe_neto), 2) AS alquiler,
          SUM(DATEDIFF(fecha_hasta, fecha_desde) + 1) AS dias_en_mes
        FROM alquileres
        GROUP BY id_vehiculo
      ) a ON a.id_vehiculo = v.id
      LEFT JOIN costos_ingresos ci ON ci.id_vehiculo = v.id
LEFT JOIN conceptos_costos cc ON cc.id = ci.id_concepto AND (cc.activable = 0 OR cc.activable IS NULL)
      LEFT JOIN (
        SELECT ci2.id_vehiculo, SUM(ci2.importe_neto) AS total_activables
        FROM costos_ingresos ci2
        JOIN conceptos_costos cc2 ON cc2.id = ci2.id_concepto AND cc2.activable = 1
        GROUP BY ci2.id_vehiculo
      ) activos ON activos.id_vehiculo = v.id
      GROUP BY v.id, v.dominio, v.dominio_provisorio, v.precio_inicial, v.meses_amortizacion, v.tipo_ingreso, a.alquiler, a.dias_en_mes, activos.total_activables
    `;

    const selectedQuery = filtroPorPeriodo ? queryConPeriodo : querySinPeriodo;
    const replacements = filtroPorPeriodo ? { fechaInicio, fechaFin } : {};

    const result = await giama_renting.query(selectedQuery, {
      type: QueryTypes.SELECT,
      replacements,
    });
    const validatorResult = validateArray(result, "fichas");
    if (validatorResult) {
      return res.send(validatorResult);
    }
    const fichas = result?.map((row) => {
      const costosRaw = Array.isArray(row.costos_detallados)
        ? row.costos_detallados
        : JSON.parse(row.costos_detallados || "[]");

      const costosObj = {};
      for (const nombre of nombresConceptos) {
        costosObj[nombre] = 0;
      }

      for (const item of costosRaw) {
        const nombre = item?.nombre;
        const importe = parseFloat(item?.importe);
        if (nombre && !isNaN(importe)) {
          costosObj[nombre] += importe;
        }
      }

      const alquiler = parseFloat(row.alquiler) || 0;
      const amortizacion = parseFloat(row.amortizacion) || 0;

      const totalCostos = Object.values(costosObj)
        .map((v) => parseFloat(v) || 0)
        .reduce((a, b) => a + b, 0);

      const total = alquiler + totalCostos - amortizacion;

      return {
        vehiculo: row.vehiculo,
        fecha_preparacion: row.fecha_preparacion,
        fecha_ingreso: row.fecha_ingreso,
        fecha_inicio_amortizacion: row.fecha_inicio_amortizacion,
        dominio: row.dominio,
        dominio_provisorio: row.dominio_provisorio,
        alquiler,
        dias_en_mes: parseInt(row.dias_en_mes) || 0,
        ...costosObj,
        amortizacion,
        total: +total.toFixed(2),
      };
    });

    return res.send(fichas);
  } catch (error) {
    console.error("Error en getFichas:", error);
    const { body } = handleError(
      error,
      "fichas de los vehículos",
      acciones.get
    );
    return res.send(body);
  }
};

export const postVehiculosMasivos = async (req, res) => {
  try {
    if (req.file) {
      const validacionArchivos = validarArchivo(req.file, ["xls", "xlsx"], ["application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]);
      if (!validacionArchivos.valido) {
        return res.send({ status: false, message: validacionArchivos.message });
      }
    }
    if (!req.file) {
      return res.send({
        status: false,
        message: "Debe subir un archivo Excel",
      });
    }
    const usuario = req.body.usuario; // viene del formData del front
    console.log(usuario);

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
export const postActualizarKilometraje = async (req, res) => {
  const COLUMNAS_REQUERIDAS = ["Dominio", "Kilometraje_Actual"];

  if (!req.file) {
    return res.send({ status: false, message: "Debe subir un archivo Excel" });
  }

  const validacion = validarArchivo(req.file, ["xls", "xlsx"], [
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ]);

  if (!validacion.valido) {
    return res.send({ status: false, message: validacion.message });
  }


  const workbook = xlsx.read(req.file.buffer, { type: "buffer" });
  const sheetName = workbook.SheetNames[0];
  const data = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName]);

  if (!data.length) {
    return res.send({ status: false, message: "El archivo está vacío" });
  }


  const columnasArchivo = Object.keys(data[0]);
  const columnasFaltantes = COLUMNAS_REQUERIDAS.filter(
    (c) => !columnasArchivo.includes(c)
  );

  if (columnasFaltantes.length) {
    return res.send({
      status: false,
      message: `El archivo no tiene el formato correcto. Faltan las columnas: ${columnasFaltantes.join(", ")}`,
    });
  }

  const transaction = await giama_renting.transaction();
  try {
    for (const row of data) {
      const dominio = row["Dominio"]?.toString().trim().toUpperCase();
      const kmNuevo = parseFloat(row["Kilometraje_Actual"]);

      if (!dominio || isNaN(kmNuevo)) {
        await transaction.rollback();
        return res.send({
          status: false,
          message: `Fila con datos inválidos: Dominio="${row["Dominio"]}", Kilometraje="${row["Kilometraje_Actual"]}"`,
        });
      }


      const [vehiculo] = await giama_renting.query(
        `SELECT id, kilometros_actuales FROM vehiculos WHERE dominio = :dominio LIMIT 1`,
        { type: QueryTypes.SELECT, replacements: { dominio } }
      );

      if (!vehiculo) {
        await transaction.rollback();
        return res.send({
          status: false,
          message: `El dominio "${dominio}" no existe en el sistema`,
        });
      }

      const kmActual = parseFloat(vehiculo.kilometros_actuales) || 0;

      if (kmNuevo <= kmActual) {
        await transaction.rollback();
        return res.send({
          status: false,
          message: `El kilometraje nuevo (${kmNuevo}) debe ser mayor al actual (${kmActual}) para el dominio "${dominio}"`,
        });
      }


      await giama_renting.query(
        `UPDATE vehiculos SET kilometros_actuales = :kmNuevo WHERE id = :id`,
        {
          type: QueryTypes.UPDATE,
          replacements: { kmNuevo, id: vehiculo.id },
          transaction,
        }
      );
    }

    await transaction.commit();
    return res.send({
      status: true,
      message: `${data.length} vehículo(s) actualizados correctamente`,
    });
  } catch (error) {
    await transaction.rollback();
    console.error(error);
    return res.status(500).send({
      status: false,
      message: "Error al procesar el archivo",
    });
  }
};

const ensureObservacionesTableExists = async () => {
  await giama_renting.query(`
    CREATE TABLE IF NOT EXISTS vehiculos_observaciones (
      id INT AUTO_INCREMENT PRIMARY KEY,
      vehiculo_id INT NOT NULL,
      observacion TEXT NOT NULL,
      usuario VARCHAR(100) NULL,
      fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_vehiculo_id (vehiculo_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
};

export const getObservacionesVehiculo = async (req, res) => {
  const { vehiculo_id } = req.body;
  if (!vehiculo_id) {
    return res.send({ status: false, message: "El ID del vehículo es obligatorio" });
  }
  try {
    await ensureObservacionesTableExists();
    let observaciones = await giama_renting.query(
      `SELECT id, vehiculo_id, observacion, usuario, fecha 
       FROM vehiculos_observaciones 
       WHERE vehiculo_id = :vehiculo_id 
       ORDER BY fecha DESC, id DESC`,
      {
        replacements: { vehiculo_id },
        type: QueryTypes.SELECT,
      }
    );

    const vehiculo = await giama_renting.query(
      `SELECT id, observaciones, usuario_ultima_modificacion FROM vehiculos WHERE id = :vehiculo_id`,
      { replacements: { vehiculo_id }, type: QueryTypes.SELECT }
    );

    if (vehiculo && vehiculo[0] && vehiculo[0].observaciones && vehiculo[0].observaciones.trim()) {
      const obsTexto = vehiculo[0].observaciones.trim();
      const yaExiste = observaciones.some(o => o.observacion.trim() === obsTexto);

      if (!yaExiste) {
        const usuarioObs = vehiculo[0].usuario_ultima_modificacion || "Sistema";
        const fechaObs = null; // Queda vacía (NULL) como pidieron
        await giama_renting.query(
          `INSERT INTO vehiculos_observaciones (vehiculo_id, observacion, usuario, fecha)
           VALUES (:vehiculo_id, :observacion, :usuario, :fecha)`,
          {
            replacements: { vehiculo_id, observacion: obsTexto, usuario: usuarioObs, fecha: fechaObs },
            type: QueryTypes.INSERT,
          }
        );
        // Volver a consultar para devolver la lista completa y ordenada por fecha
        observaciones = await giama_renting.query(
          `SELECT id, vehiculo_id, observacion, usuario, fecha 
           FROM vehiculos_observaciones 
           WHERE vehiculo_id = :vehiculo_id 
           ORDER BY fecha DESC, id DESC`,
          { replacements: { vehiculo_id }, type: QueryTypes.SELECT }
        );
      }
    }

    return res.send({ status: true, data: observaciones });
  } catch (error) {
    const { body } = handleError(error, "observaciones de vehículo", acciones.get);
    return res.send(body);
  }
};

export const postObservacionVehiculo = async (req, res) => {
  const { vehiculo_id, observacion, usuario } = req.body;
  if (!vehiculo_id || !observacion || !observacion.trim()) {
    return res.send({ status: false, message: "Campos requeridos incompletos" });
  }
  try {
    await ensureObservacionesTableExists();
    await giama_renting.query(
      `INSERT INTO vehiculos_observaciones (vehiculo_id, observacion, usuario, fecha)
       VALUES (:vehiculo_id, :observacion, :usuario, NOW())`,
      {
        replacements: {
          vehiculo_id,
          observacion: observacion.trim(),
          usuario: usuario || "Sistema",
        },
        type: QueryTypes.INSERT,
      }
    );

    await giama_renting.query(
      `UPDATE vehiculos SET observaciones = :observacion WHERE id = :vehiculo_id`,
      {
        replacements: {
          observacion: observacion.trim(),
          vehiculo_id,
        },
        type: QueryTypes.UPDATE,
      }
    );

    return res.send({ status: true, message: "Observación agregada correctamente" });
  } catch (error) {
    const { body } = handleError(error, "observación de vehículo", acciones.create);
    return res.send(body);
  }
};

const facturaVentaVehiculo = async (
  facturaVentaData,
  usuario,
  dominio,
  dominio_provisorio,
  vehiculoAnterior,
  transaction_giama_renting,
  transaction_pa7_giama_renting
) => {
  let finalClientId = facturaVentaData.id_cliente;

  if (facturaVentaData.nuevoCliente) {
    const [clienteExistente] = await giama_renting.query(
      `SELECT id FROM clientes WHERE nro_documento = :nro_documento LIMIT 1`,
      {
        type: QueryTypes.SELECT,
        replacements: {
          nro_documento: facturaVentaData.nro_documento,
        },
        transaction: transaction_giama_renting,
      }
    );

    if (clienteExistente) {
      finalClientId = clienteExistente.id;
      if (facturaVentaData.estado_cobro === 'a_cobrar' && facturaVentaData.diasctacte) {
        await giama_renting.query(
          `UPDATE clientes SET diasctacte = :diasctacte WHERE id = :id`,
          {
            type: QueryTypes.UPDATE,
            replacements: {
              diasctacte: facturaVentaData.diasctacte,
              id: finalClientId,
            },
            transaction: transaction_giama_renting,
          }
        );
      }
    } else {
      const resultCliente = await giama_renting.query(
        `INSERT INTO clientes (nombre, apellido, razon_social, tipo_documento, nro_documento, tipo_contribuyente, direccion, nro_direccion, ciudad, provincia, mail, usuario_alta, diasctacte)
                  VALUES (:nombre, :apellido, :razon_social, :tipo_documento, :nro_documento, :tipo_contribuyente, :direccion, :nro_direccion, :ciudad, :provincia, :mail, :usuario_alta, :diasctacte)`,
        {
          type: QueryTypes.INSERT,
          replacements: {
            nombre: facturaVentaData.nombre || null,
            apellido: facturaVentaData.apellido || null,
            razon_social: facturaVentaData.razon_social || null,
            tipo_documento: 6, // 6 = CUIT
            nro_documento: facturaVentaData.nro_documento,
            tipo_contribuyente: facturaVentaData.tipo_contribuyente,
            direccion: facturaVentaData.direccion || null,
            nro_direccion: facturaVentaData.nro_direccion || null,
            ciudad: facturaVentaData.ciudad || null,
            provincia: facturaVentaData.provincia || null,
            mail: facturaVentaData.mail || "",
            usuario_alta: usuario,
            diasctacte: facturaVentaData.estado_cobro === 'a_cobrar' ? facturaVentaData.diasctacte || null : null,
          },
          transaction: transaction_giama_renting,
        }
      );
      finalClientId = resultCliente[0];
    }
  } else if (finalClientId && facturaVentaData.estado_cobro === 'a_cobrar' && facturaVentaData.diasctacte) {
    await giama_renting.query(
      `UPDATE clientes SET diasctacte = :diasctacte WHERE id = :id`,
      {
        type: QueryTypes.UPDATE,
        replacements: {
          diasctacte: facturaVentaData.diasctacte,
          id: finalClientId,
        },
        transaction: transaction_giama_renting,
      }
    );
  }

  const dominioVehiculo =
    dominio ||
    dominio_provisorio ||
    vehiculoAnterior[0].dominio ||
    vehiculoAnterior[0].dominio_provisorio ||
    "Sin Dominio";
  const concepto_factura = `Venta de Vehículo Bien de Uso - Dominio: ${dominioVehiculo}`;

  // Control estricto de cuadre AFIP (ImpTotal == ImpNeto + ImpIVA + ImpPerc):
  // Si existe una discrepancia de centavos por redondeos independientes, se absorbe en el IVA.
  const totParsed = parseFloat(facturaVentaData.importe_total || 0);
  const netParsed = parseFloat(facturaVentaData.importe_neto || 0);
  const ivaParsed = parseFloat(facturaVentaData.importe_iva || 0);
  const percParsed = parseFloat(facturaVentaData.importe_percepcion || 0);
  const diffCentavos = parseFloat((totParsed - (netParsed + ivaParsed + percParsed)).toFixed(2));

  if (Math.abs(diffCentavos) === 0.01 && ivaParsed > 0) {
    facturaVentaData.importe_iva = (ivaParsed + diffCentavos).toFixed(2);
  }

  const itemsArray = [
    {
      descripcion: concepto_factura,
      cantidad: 1,
      precioUnitario: facturaVentaData.importe_neto,
      porcentaje: facturaVentaData.porcentaje_iva || 21,
      subtotal: facturaVentaData.importe_total,
    },
  ];

  let NroAsiento = await getNumeroAsiento();
  let NroAsientoSecundario = await getNumeroAsientoSecundario();

  const nro_factura = await insertFactura(
    finalClientId,
    facturaVentaData.importe_neto,
    facturaVentaData.importe_iva,
    facturaVentaData.importe_total,
    usuario,
    NroAsiento,
    NroAsientoSecundario,
    concepto_factura,
    transaction_giama_renting,
    transaction_pa7_giama_renting,
    getTodayDate(),
    itemsArray
  );

  // Actualizar la cabecera de la factura en PA7 ya que insertFactura hardcodea el IVA en 21 y omite percepciones
  // Nota: Dado que PA7 facturas solo tiene la columna PercepcionIIBB, guardamos allí cualquier importe de percepción ingresado
  await pa7_giama_renting.query(
    `UPDATE facturas SET PorcentajeIva = ?, PercepcionIIBB = ?, PuntoVenta = 3 WHERE Id = ?`,
    {
      replacements: [
        facturaVentaData.porcentaje_iva || 21,
        facturaVentaData.importe_percepcion || 0,
        nro_factura,
      ],
      type: QueryTypes.UPDATE,
      transaction: transaction_pa7_giama_renting,
    }
  );

  // Generar Asientos Contables
  const tipo_factura = (facturaVentaData.tipo_contribuyente == 1 || facturaVentaData.tipo_contribuyente == 4) ? "FA" : "FB";

  let cuentaDebe = facturaVentaData.estado_cobro === 'a_cobrar' ? "110308" : "210105";
  let cuentaHaberVenta = "410201";
  let cuentaIva = facturaVentaData.porcentaje_iva == 10.5 ? "210202" : "210201";

  // Obtenemos la cuenta para la Percepción dinámica
  let cuenta_percepcion = null;
  if (facturaVentaData.tipo_percepcion && facturaVentaData.tipo_percepcion !== 'ninguna' && parseFloat(facturaVentaData.importe_percepcion) > 0) {
    let codigoParam = 'PIBB'; // default
    if (facturaVentaData.tipo_percepcion === 'iibb_caba') codigoParam = 'PIBC';
    if (facturaVentaData.tipo_percepcion === 'iva') codigoParam = 'PIVA';

    const resultParams = await giama_renting.query(
      `SELECT valor_str FROM parametros WHERE codigo = ?`,
      { replacements: [codigoParam], type: QueryTypes.SELECT, transaction: transaction_giama_renting }
    );
    cuenta_percepcion = resultParams.length ? resultParams[0].valor_str : null;
  }

  // 1. DEBE (Neto + IVA + Percepción)
  let importeDebe = parseFloat(facturaVentaData.importe_neto) + parseFloat(facturaVentaData.importe_iva) + parseFloat(facturaVentaData.importe_percepcion || 0);

  await asientoContable(
    "c_movimientos",
    NroAsiento,
    cuentaDebe,
    "D",
    importeDebe.toFixed(2),
    concepto_factura,
    transaction_pa7_giama_renting,
    nro_factura.toString(),
    getTodayDate(),
    NroAsientoSecundario,
    tipo_factura,
    usuario
  );

  await asientoContable(
    "c2_movimientos",
    NroAsientoSecundario,
    cuentaDebe,
    "D",
    importeDebe.toFixed(2),
    concepto_factura,
    transaction_pa7_giama_renting,
    nro_factura.toString(),
    getTodayDate(),
    null,
    tipo_factura,
    usuario
  );

  // 2. HABER Venta (Neto)
  await asientoContable(
    "c_movimientos",
    NroAsiento,
    cuentaHaberVenta,
    "H",
    facturaVentaData.importe_neto,
    concepto_factura,
    transaction_pa7_giama_renting,
    nro_factura.toString(),
    getTodayDate(),
    NroAsientoSecundario,
    tipo_factura,
    usuario
  );

  await asientoContable(
    "c2_movimientos",
    NroAsientoSecundario,
    cuentaHaberVenta,
    "H",
    facturaVentaData.importe_neto,
    concepto_factura,
    transaction_pa7_giama_renting,
    nro_factura.toString(),
    getTodayDate(),
    null,
    tipo_factura,
    usuario
  );

  // 3. HABER IVA
  if (parseFloat(facturaVentaData.importe_iva) > 0) {
    await asientoContable(
      "c_movimientos",
      NroAsiento,
      cuentaIva,
      "H",
      facturaVentaData.importe_iva,
      concepto_factura,
      transaction_pa7_giama_renting,
      nro_factura.toString(),
      getTodayDate(),
      NroAsientoSecundario,
      tipo_factura,
      usuario
    );

    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario,
      cuentaIva,
      "H",
      facturaVentaData.importe_iva,
      concepto_factura,
      transaction_pa7_giama_renting,
      nro_factura.toString(),
      getTodayDate(),
      null,
      tipo_factura,
      usuario
    );
  }

  // 4. HABER Percepción
  if (parseFloat(facturaVentaData.importe_percepcion) > 0 && cuenta_percepcion) {
    await asientoContable(
      "c_movimientos",
      NroAsiento,
      cuenta_percepcion,
      "H",
      facturaVentaData.importe_percepcion,
      concepto_factura,
      transaction_pa7_giama_renting,
      nro_factura.toString(),
      getTodayDate(),
      NroAsientoSecundario,
      tipo_factura,
      usuario
    );

    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario,
      cuenta_percepcion,
      "H",
      facturaVentaData.importe_percepcion,
      concepto_factura,
      transaction_pa7_giama_renting,
      nro_factura.toString(),
      getTodayDate(),
      null,
      tipo_factura,
      usuario
    );
  }

  return nro_factura;
};

export const getRemitos = async (req, res) => {
  try {
    const remitos = await giama_renting.query(
      `SELECT 
         r.id,
         r.numero,
         r.punto_venta,
         r.fecha_emision,
         r.estado,
         r.id_contrato,
         r.fecha_anulacion,
         r.usuario_anulacion,
         r.motivo_anulacion,
         r.observaciones,
         r.usuario_alta,
         r.created_at,
         COUNT(rd.id) AS cantidad_unidades,
         COALESCE(MAX(um.tipo), 'egreso') AS tipo_movimiento,
         COALESCE(MAX(um.motivo), MAX(um.destino), '-') AS motivo,
         MAX(um.destino) AS destino,
         MAX(um.retira) AS retira,
         MAX(um.autorizo) AS autorizo,
         GROUP_CONCAT(DISTINCT v.dominio SEPARATOR ', ') AS patentes
       FROM remitos r
       LEFT JOIN remito_detalles rd ON r.id = rd.id_remito
       LEFT JOIN unidad_movimientos um ON rd.id_movimiento = um.id
       LEFT JOIN vehiculos v ON rd.id_unidad = v.id
       GROUP BY r.id
       ORDER BY r.fecha_emision DESC, r.id DESC`,
      {
        type: QueryTypes.SELECT,
      }
    );
    return res.send(remitos);
  } catch (error) {
    const { body } = handleError(error, "Remitos", acciones.get);
    return res.send(body);
  }
};

export const getRemitoById = async (req, res) => {
  const { id } = req.body;
  if (!id) {
    return res.send({
      status: false,
      message: "Se requiere el ID del remito",
    });
  }
  try {
    const [remito] = await giama_renting.query(
      `SELECT r.*,
              c.id AS contrato_id,
              c.id_cliente,
              c.fecha_desde AS contrato_fecha_desde,
              c.fecha_hasta AS contrato_fecha_hasta,
              cli.nombre AS cliente_nombre,
              cli.apellido AS cliente_apellido,
              cli.razon_social AS cliente_razon_social,
              cli.nro_documento AS cliente_documento
       FROM remitos r
       LEFT JOIN contratos_alquiler c ON r.id_contrato = c.id
       LEFT JOIN clientes cli ON c.id_cliente = cli.id
       WHERE r.id = ?`,
      {
        replacements: [id],
        type: QueryTypes.SELECT,
      }
    );

    if (!remito) {
      return res.send({
        status: false,
        message: "Remito no encontrado",
      });
    }

    const detalles = await giama_renting.query(
      `SELECT 
         rd.id AS id_detalle,
         rd.id_unidad,
         rd.id_movimiento,
         v.dominio,
         v.dominio_provisorio,
         v.estado_actual,
         v.modelo,
         m.nombre AS modelo_nombre,
         um.fecha_movimiento,
         um.tipo,
         um.motivo,
         um.destino,
         um.retira,
         um.autorizo,
         um.observaciones
       FROM remito_detalles rd
       JOIN vehiculos v ON rd.id_unidad = v.id
       LEFT JOIN modelos m ON v.modelo = m.id
       LEFT JOIN unidad_movimientos um ON rd.id_movimiento = um.id
       WHERE rd.id_remito = ?`,
      {
        replacements: [id],
        type: QueryTypes.SELECT,
      }
    );

    return res.send({
      status: true,
      remito,
      detalles,
    });
  } catch (error) {
    const { body } = handleError(error, "Remito", acciones.get);
    return res.send(body);
  }
};

export const postRemito = async (req, res) => {
  const {
    punto_venta = 1,
    fecha_movimiento,
    tipo,
    motivo: motivoReq,
    destino,
    retira,
    autorizo,
    observaciones,
    usuario_alta,
    unidades,
    estado_vehiculos,
    id_contrato,
  } = req.body;

  if (!tipo || !fecha_movimiento) {
    return res.send({
      status: false,
      message: "El tipo de movimiento y la fecha/hora son obligatorios",
    });
  }

  if (!unidades || !Array.isArray(unidades) || unidades.length === 0) {
    return res.send({
      status: false,
      message: "Debe seleccionar al menos una unidad para incluir en el remito",
    });
  }

  const unidadesUnicas = [...new Set(unidades)];
  if (unidadesUnicas.length !== unidades.length) {
    return res.send({
      status: false,
      message: "No se puede incluir dos veces la misma unidad dentro del mismo remito",
    });
  }

  if (estado_vehiculos && Number(estado_vehiculos) === 11) {
    return res.send({
      status: false,
      message: "No se puede asignar manualmente el estado Vendido Facturado desde un remito",
    });
  }

  const transaction = await giama_renting.transaction();
  try {
    if (estado_vehiculos) {
      const unidadesFacturadas = await giama_renting.query(
        `SELECT id, dominio, dominio_provisorio FROM vehiculos WHERE id IN (?) AND (estado_actual = 11 OR fecha_venta IS NOT NULL)`,
        {
          replacements: [unidadesUnicas],
          type: QueryTypes.SELECT,
          transaction,
        }
      );

      if (unidadesFacturadas.length > 0) {
        await transaction.rollback();
        const dominios = unidadesFacturadas
          .map((u) => u.dominio || u.dominio_provisorio || `ID ${u.id}`)
          .join(", ");
        return res.send({
          status: false,
          message: `No se puede modificar manualmente el estado de unidades en Vendido Facturado (${dominios}). Deje "No cambiar estado" para emitir el remito.`,
        });
      }
    }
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
    const tipoNormalizado = tipo.toLowerCase();
    const motivo = motivoReq || destino || (tipoNormalizado === "egreso" ? "egreso_remito" : "ingreso_remito");

    const [id_remito] = await giama_renting.query(
      `INSERT INTO remitos 
       (numero, punto_venta, fecha_emision, estado, id_contrato, observaciones, usuario_alta, created_at)
       VALUES (?, ?, ?, 'EMITIDO', ?, ?, ?, NOW())`,
      {
        replacements: [
          numero,
          punto_venta,
          fecha_movimiento,
          id_contrato || null,
          observaciones || null,
          usuario_alta || null,
        ],
        type: QueryTypes.INSERT,
        transaction,
      }
    );

    for (const id_unidad of unidadesUnicas) {
      const [id_movimiento] = await giama_renting.query(
        `INSERT INTO unidad_movimientos
         (id_unidad, fecha_movimiento, tipo, motivo, destino, id_contrato, retira, autorizo, observaciones, usuario_alta, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
        {
          replacements: [
            id_unidad,
            fecha_movimiento,
            tipoNormalizado,
            motivo,
            destino || null,
            id_contrato || null,
            retira || null,
            autorizo || null,
            observaciones || null,
            usuario_alta || null,
          ],
          type: QueryTypes.INSERT,
          transaction,
        }
      );

      await giama_renting.query(
        `INSERT INTO remito_detalles (id_remito, id_unidad, id_movimiento, created_at)
         VALUES (?, ?, ?, NOW())`,
        {
          replacements: [id_remito, id_unidad, id_movimiento],
          type: QueryTypes.INSERT,
          transaction,
        }
      );

      if (estado_vehiculos) {
        await giama_renting.query(
          `UPDATE vehiculos SET estado_actual = ? WHERE id = ?`,
          {
            replacements: [estado_vehiculos, id_unidad],
            type: QueryTypes.UPDATE,
            transaction,
          }
        );

        const obsText = `Cambio de estado automático generado por Remito N° ${nroFormatted}`;
        await giama_renting.query(
          `INSERT INTO vehiculos_observaciones (vehiculo_id, observacion, usuario, fecha)
           VALUES (?, ?, ?, NOW())`,
          {
            replacements: [id_unidad, obsText, usuario_alta || "Sistema"],
            type: QueryTypes.INSERT,
            transaction,
          }
        );
      }
    }

    await transaction.commit();
    return res.send({
      status: true,
      message: `Remito N° ${nroFormatted} generado correctamente.`,
      id_remito,
      numero_remito: nroFormatted,
    });
  } catch (error) {
    if (transaction && !transaction.finished) {
      await transaction.rollback();
    }
    console.error("Error al generar remito:", error);
    return res.send({
      status: false,
      message: error.message || "Error al generar el remito",
    });
  }
};

export const anularRemito = async (req, res) => {
  const { id_remito, usuario_anulacion, motivo_anulacion } = req.body;
  if (!id_remito) {
    return res.send({
      status: false,
      message: "Se requiere el ID del remito a anular",
    });
  }

  const transaction = await giama_renting.transaction();
  try {
    const [remito] = await giama_renting.query(
      `SELECT * FROM remitos WHERE id = ?`,
      {
        replacements: [id_remito],
        type: QueryTypes.SELECT,
        transaction,
      }
    );

    if (!remito) {
      await transaction.rollback();
      return res.send({
        status: false,
        message: "No se encontró el remito especificado",
      });
    }

    if (remito.estado === "ANULADO") {
      await transaction.rollback();
      return res.send({
        status: false,
        message: "El remito ya se encuentra anulado",
      });
    }

    const detalles = await giama_renting.query(
      `SELECT id_movimiento FROM remito_detalles WHERE id_remito = ? AND id_movimiento IS NOT NULL`,
      {
        replacements: [id_remito],
        type: QueryTypes.SELECT,
        transaction,
      }
    );

    const idsMovimientos = detalles.map((d) => d.id_movimiento).filter(Boolean);

    if (idsMovimientos.length > 0) {
      await giama_renting.query(
        `DELETE FROM unidad_movimientos WHERE id IN (?)`,
        {
          replacements: [idsMovimientos],
          type: QueryTypes.DELETE,
          transaction,
        }
      );
    }

    await giama_renting.query(
      `UPDATE remito_detalles SET id_movimiento = NULL WHERE id_remito = ?`,
      {
        replacements: [id_remito],
        type: QueryTypes.UPDATE,
        transaction,
      }
    );

    await giama_renting.query(
      `UPDATE remitos 
       SET estado = 'ANULADO', fecha_anulacion = NOW(), usuario_anulacion = ?, motivo_anulacion = ?
       WHERE id = ?`,
      {
        replacements: [
          usuario_anulacion || null,
          motivo_anulacion || "Anulación manual por usuario",
          id_remito,
        ],
        type: QueryTypes.UPDATE,
        transaction,
      }
    );

    await transaction.commit();
    return res.send({
      status: true,
      message: `Remito N° ${String(remito.punto_venta).padStart(4, "0")}-${String(remito.numero).padStart(8, "0")} anulado correctamente.`,
    });
  } catch (error) {
    if (transaction && !transaction.finished) {
      await transaction.rollback();
    }
    console.error("Error al anular remito:", error);
    return res.send({
      status: false,
      message: error.message || "Error al anular el remito",
    });
  }
};

export const getFacturaVentaVehiculo = async (req, res) => {
  const { id } = req.params;
  try {
    const vehiculo = await giama_renting.query(
      `SELECT id, dominio, dominio_provisorio, estado_actual, precio_venta, fecha_venta 
       FROM vehiculos WHERE id = :id LIMIT 1`,
      {
        replacements: { id },
        type: QueryTypes.SELECT,
      }
    );

    if (!vehiculo.length) {
      return res.send({ status: false, message: "No se encontró el vehículo" });
    }

    const dom = vehiculo[0].dominio ? vehiculo[0].dominio.trim() : null;
    const domProv = vehiculo[0].dominio_provisorio ? vehiculo[0].dominio_provisorio.trim() : null;

    if (!dom && !domProv) {
      return res.send({
        status: false,
        message: "El vehículo no posee dominio para localizar su factura de venta",
      });
    }

    const whereConds = [
      "f.PuntoVenta = 3",
      "f.Tipo IN ('FA', 'FB')"
    ];
    const replacements = {};

    if (dom && domProv) {
      whereConds.push("(fi.Descripcion LIKE :patronDom OR fi.Descripcion LIKE :patronDomProv)");
      replacements.patronDom = `%${dom}%`;
      replacements.patronDomProv = `%${domProv}%`;
    } else if (dom) {
      whereConds.push("fi.Descripcion LIKE :patronDom");
      replacements.patronDom = `%${dom}%`;
    } else if (domProv) {
      whereConds.push("fi.Descripcion LIKE :patronDomProv");
      replacements.patronDomProv = `%${domProv}%`;
    }

    const queryFactura = `
      SELECT f.*, fi.Descripcion AS item_descripcion
      FROM facturas f
      INNER JOIN facturasitems fi ON fi.IdFactura = f.Id
      WHERE ${whereConds.join(" AND ")}
      ORDER BY f.Id DESC
      LIMIT 1
    `;

    const facturas = await pa7_giama_renting.query(queryFactura, {
      replacements,
      type: QueryTypes.SELECT,
    });

    if (!facturas.length) {
      return res.send({
        status: false,
        message: "No se encontró ninguna factura de venta (Punto de Venta 3) asociada a este vehículo",
      });
    }

    const factura = facturas[0];
    const nroComp = factura.NumeroFacturaEmitida || factura.Id;
    const facAsoc1 = `${padWithZeros(factura.PuntoVenta, 5)}${padWithZeros(nroComp, 8)}`;
    const facAsoc2 = `${padWithZeros(factura.PuntoVenta, 5)}${padWithZeros(factura.Id, 8)}`;

    const ncExistente = await pa7_giama_renting.query(
      `SELECT Id, Tipo, PuntoVenta, NumeroFacturaEmitida, FechaComprobante, Total 
       FROM facturas 
       WHERE PuntoVenta = 3 
         AND Tipo IN ('CA', 'CB') 
         AND (FacAsoc = :facAsoc1 OR FacAsoc = :facAsoc2)
       LIMIT 1`,
      {
        replacements: { facAsoc1, facAsoc2 },
        type: QueryTypes.SELECT,
      }
    );

    return res.send({
      status: true,
      data: {
        ...factura,
        yaAnulada: ncExistente.length > 0,
        notaCredito: ncExistente.length > 0 ? ncExistente[0] : null,
      },
    });
  } catch (error) {
    console.error("Error al obtener factura de venta del vehículo:", error);
    const { body } = handleError(error, "factura de venta", acciones.get);
    return res.send(body);
  }
};

export const anularFacturaVentaVehiculo = async (req, res) => {
  const { id } = req.params;
  const { motivo } = req.body;

  if (!motivo || !motivo.trim()) {
    return res.send({
      status: false,
      message: "Debe ingresar un motivo para la anulación",
    });
  }

  try {
    const vehiculo = await giama_renting.query(
      `SELECT id, dominio, dominio_provisorio, estado_actual, fecha_venta 
       FROM vehiculos WHERE id = :id LIMIT 1`,
      {
        replacements: { id },
        type: QueryTypes.SELECT,
      }
    );

    if (!vehiculo.length) {
      return res.send({ status: false, message: "No se encontró el vehículo" });
    }

    if (Number(vehiculo[0].estado_actual) !== 11 && !vehiculo[0].fecha_venta) {
      return res.send({
        status: false,
        message: "El vehículo no se encuentra en estado 'Vendido Facturado'",
      });
    }

    const dom = vehiculo[0].dominio ? vehiculo[0].dominio.trim() : null;
    const domProv = vehiculo[0].dominio_provisorio ? vehiculo[0].dominio_provisorio.trim() : null;

    if (!dom && !domProv) {
      return res.send({
        status: false,
        message: "El vehículo no posee dominio para localizar su factura de venta",
      });
    }

    const whereConds = [
      "f.PuntoVenta = 3",
      "f.Tipo IN ('FA', 'FB')"
    ];
    const replacements = {};

    if (dom && domProv) {
      whereConds.push("(fi.Descripcion LIKE :patronDom OR fi.Descripcion LIKE :patronDomProv)");
      replacements.patronDom = `%${dom}%`;
      replacements.patronDomProv = `%${domProv}%`;
    } else if (dom) {
      whereConds.push("fi.Descripcion LIKE :patronDom");
      replacements.patronDom = `%${dom}%`;
    } else if (domProv) {
      whereConds.push("fi.Descripcion LIKE :patronDomProv");
      replacements.patronDomProv = `%${domProv}%`;
    }

    const facturas = await pa7_giama_renting.query(
      `SELECT f.*, fi.Descripcion AS item_descripcion
       FROM facturas f
       INNER JOIN facturasitems fi ON fi.IdFactura = f.Id
       WHERE ${whereConds.join(" AND ")}
       ORDER BY f.Id DESC
       LIMIT 1`,
      {
        replacements,
        type: QueryTypes.SELECT,
      }
    );

    if (!facturas.length) {
      return res.send({
        status: false,
        message: "No se encontró la factura de venta (Punto de Venta 3) asociada al vehículo",
      });
    }

    const factura = facturas[0];
    const nroComp = factura.NumeroFacturaEmitida || factura.Id;
    const facAsoc1 = `${padWithZeros(factura.PuntoVenta, 5)}${padWithZeros(nroComp, 8)}`;
    const facAsoc2 = `${padWithZeros(factura.PuntoVenta, 5)}${padWithZeros(factura.Id, 8)}`;

    const ncExistente = await pa7_giama_renting.query(
      `SELECT Id FROM facturas 
       WHERE PuntoVenta = 3 
         AND Tipo IN ('CA', 'CB') 
         AND (FacAsoc = :facAsoc1 OR FacAsoc = :facAsoc2)
       LIMIT 1`,
      {
        replacements: { facAsoc1, facAsoc2 },
        type: QueryTypes.SELECT,
      }
    );

    if (ncExistente.length > 0) {
      return res.send({
        status: false,
        message: "La factura de venta ya fue anulada previamente con una Nota de Crédito",
      });
    }

    let transaction_giama_renting = await giama_renting.transaction();
    let transaction_pa7_giama_renting = await pa7_giama_renting.transaction();

    try {
      const NroAsiento_nuevo = await getNumeroAsiento();
      const NroAsientoSecundario_nuevo = await getNumeroAsientoSecundario();

      const tipo_NC = factura.Tipo === "FA" ? "CA" : "CB";
      const FacAsoc_insertada = `${padWithZeros(factura.PuntoVenta, 5)}${padWithZeros(nroComp, 8)}`;
      const numCompStr = `${padWithZeros(factura.PuntoVenta, 5)}-${padWithZeros(nroComp, 8)}`;
      const leyendaNC = `Anulación factura ${factura.Tipo} ${numCompStr}`;

      const {
        Id,
        Tipo,
        PuntoVenta,
        FacAsoc,
        NumeroFacturaEmitida,
        VtoCAE,
        CAE,
        NroAsiento,
        NroAsiento2,
        item_descripcion,
        observacion_Afip,
        Resultado_Afip,
        ...otrosCampos
      } = factura;

      otrosCampos.UsuarioAltaRegistro = req.user?.user || factura.UsuarioAltaRegistro;
      otrosCampos.FechaAltaRegistro = new Date();
      otrosCampos.FechaComprobante = getTodayDate();

      const keys = Object.keys(otrosCampos);
      const resultNC = await pa7_giama_renting.query(
        `INSERT INTO facturas 
           (Tipo, FacAsoc, PuntoVenta, NumeroFacturaEmitida, VtoCAE, CAE, NroAsiento, NroAsiento2, ${keys.join(", ")})
         VALUES (?,?,?,?,?,?,?,?, ${keys.map(() => "?").join(", ")})`,
        {
          type: QueryTypes.INSERT,
          replacements: [
            tipo_NC,
            FacAsoc_insertada,
            3,
            null,
            null,
            null,
            NroAsiento_nuevo,
            NroAsientoSecundario_nuevo,
            ...Object.values(otrosCampos),
          ],
          transaction: transaction_pa7_giama_renting,
        }
      );

      const id_ndc = resultNC[0];

      await pa7_giama_renting.query(
        `INSERT INTO facturasitems (
           IdFactura,
           TipoAlicuota,
           Descripcion,
           Cantidad,
           PrecioUnitario,
           Porcentaje,
           Subtotal,
           usd_precio_unitario,
           usd_subtotal
         )
         SELECT
           :id_ndc AS IdFactura,
           TipoAlicuota,
           :leyendaNC AS Descripcion,
           Cantidad,
           PrecioUnitario,
           Porcentaje,
           Subtotal,
           usd_precio_unitario,
           usd_subtotal
         FROM facturasitems
         WHERE IdFactura = :id_factura_original`,
        {
          type: QueryTypes.INSERT,
          replacements: {
            id_ndc,
            leyendaNC,
            id_factura_original: factura.Id,
          },
          transaction: transaction_pa7_giama_renting,
        }
      );

      const fechaHoy = getTodayDate();
      const nro_comprobante = padWithZeros(`${NroAsiento_nuevo}`, 13);

      if (factura.NroAsiento) {
        await pa7_giama_renting.query(
          `INSERT INTO c_movimientos (
             Fecha,
             NroAsiento,
             Cuenta,
             DH,
             Importe,
             Concepto,
             TipoComprobante,
             NroComprobante,
             AsientoSecundario,
             UsuarioAltaRegistro
           )
           SELECT
             :fechaHoy AS Fecha,
             :NroAsiento_nuevo AS NroAsiento,
             Cuenta,
             CASE WHEN DH = 'D' THEN 'H' ELSE 'D' END AS DH,
             Importe,
             :leyendaNC AS Concepto,
             'ASD' AS TipoComprobante,
             :nro_comprobante AS NroComprobante,
             :NroAsientoSecundario_nuevo AS AsientoSecundario,
             :usuarioAlta AS UsuarioAltaRegistro
           FROM c_movimientos
           WHERE NroAsiento = :nro_asiento_original
             AND DATE(Fecha) = :fecha_asiento_original`,
          {
            type: QueryTypes.INSERT,
            replacements: {
              fechaHoy,
              NroAsiento_nuevo,
              leyendaNC,
              nro_comprobante,
              NroAsientoSecundario_nuevo,
              nro_asiento_original: factura.NroAsiento,
              fecha_asiento_original: factura.FechaComprobante ? factura.FechaComprobante.toISOString().split('T')[0] : fechaHoy,
              usuarioAlta: req.user?.user || factura.UsuarioAltaRegistro || null,
            },
            transaction: transaction_pa7_giama_renting,
          }
        );

        await pa7_giama_renting.query(
          `INSERT INTO c2_movimientos (
             Fecha,
             NroAsiento,
             Cuenta,
             DH,
             Importe,
             Concepto,
             TipoComprobante,
             NroComprobante,
             UsuarioAltaRegistro
           )
           SELECT
             :fechaHoy AS Fecha,
             :NroAsientoSecundario_nuevo AS NroAsiento,
             Cuenta,
             CASE WHEN DH = 'D' THEN 'H' ELSE 'D' END AS DH,
             Importe,
             :leyendaNC AS Concepto,
             'ASD' AS TipoComprobante,
             :nro_comprobante AS NroComprobante,
             :usuarioAlta AS UsuarioAltaRegistro
           FROM c_movimientos
           WHERE NroAsiento = :nro_asiento_original
             AND DATE(Fecha) = :fecha_asiento_original`,
          {
            type: QueryTypes.INSERT,
            replacements: {
              fechaHoy,
              NroAsientoSecundario_nuevo,
              leyendaNC,
              nro_comprobante,
              nro_asiento_original: factura.NroAsiento,
              fecha_asiento_original: factura.FechaComprobante ? factura.FechaComprobante.toISOString().split('T')[0] : fechaHoy,
              usuarioAlta: req.user?.user || factura.UsuarioAltaRegistro || null,
            },
            transaction: transaction_pa7_giama_renting,
          }
        );
      }

      await giama_renting.query(
        `UPDATE vehiculos 
         SET estado_actual = 10,
             fecha_venta = NULL,
             precio_venta = NULL,
             activo = 1,
             usuario_ultima_modificacion = :usuario
         WHERE id = :id`,
        {
          replacements: {
            id,
            usuario: req.user?.user || "Sistema",
          },
          type: QueryTypes.UPDATE,
          transaction: transaction_giama_renting,
        }
      );

      const obsTexto = `Anulación de factura de venta ${factura.Tipo} ${numCompStr} (NC Id: ${id_ndc}). Motivo: ${motivo.trim()}`;
      await giama_renting.query(
        `INSERT INTO vehiculos_observaciones (vehiculo_id, observacion, usuario, fecha)
         VALUES (?, ?, ?, NOW())`,
        {
          replacements: [id, obsTexto, req.user?.user || "Sistema"],
          type: QueryTypes.INSERT,
          transaction: transaction_giama_renting,
        }
      );

      await registrarAnulacion({
        tipo: "factura",
        id_registro: id,
        id_movimiento: factura.Id,
        nro_asiento_anulacion: NroAsiento_nuevo,
        concepto: leyendaNC,
        motivo: motivo.trim(),
        req,
        transaction: transaction_giama_renting,
      });

      await transaction_giama_renting.commit();
      await transaction_pa7_giama_renting.commit();

      return res.send({
        status: true,
        message: `Factura ${factura.Tipo} ${numCompStr} anulada con éxito. Se generó la Nota de Crédito ${tipo_NC} (Id: ${id_ndc}) y el vehículo retornó al estado 'Vendido sin facturar'.`,
        id_ndc,
      });
    } catch (innerError) {
      await transaction_giama_renting.rollback();
      await transaction_pa7_giama_renting.rollback();
      throw innerError;
    }
  } catch (error) {
    console.error("Error al anular factura de venta:", error);
    const { body } = handleError(error, "factura de venta", acciones.delete);
    return res.send(body);
  }
};

