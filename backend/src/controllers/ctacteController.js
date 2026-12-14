//insertar pago, obtener cta cte cliente en particular, obtener todos los saldos de clientes
import { QueryError, QueryTypes } from "sequelize";
import xlsx from "xlsx";
import { giama_renting, pa7_giama_renting } from "../../helpers/connection.js";
import { insertRecibo } from "../../helpers/insertRecibo.js";
import { insertPago } from "../../helpers/insertPago.js";
import { asientoContable } from "../../helpers/asientoContable.js";
import {
  getNumeroAsiento,
  getNumeroAsientoSecundario,
} from "../../helpers/getNumeroAsiento.js";
import {
  getCuentaContableFormaCobro,
  getCuentaSecundariaFormaCobro,
} from "../../helpers/getCuentaContableFormaCobro.js";
import { handleError, acciones } from "../../helpers/handleError.js";
import { getTodayDate } from "../../helpers/getTodayDate.js";
import { padWithZeros } from "../../helpers/padWithZeros.js";
import { getProveedorPA6 } from "../../helpers/getProveedorPA6.js";
import { insertOdp } from "../../helpers/insertOdp.js";
import { registrarAnulacion } from "../../helpers/registrarAnulacion.js";
import {
  asegurarEstructuraMultas,
  liberarMultaDeCostoIngreso,
} from "../../helpers/multasVinculo.js";
import {
  obtenerNumerosContraAsiento,
  verificarAsientoNoCompartido,
} from "../../helpers/asientosAnulacion.js";

const contra_asiento_factura = async (
  id_factura,
  nro_asiento_original,
  transaction_pa7_giama_renting,
  NroAsiento,
  NroAsientoSecundario,
) => {
  const fecha = getTodayDate();

  //realizo los asientos
  try {
    const nro_comprobante = padWithZeros(`${NroAsiento}`, 13);
    await giama_renting.query(
      `INSERT INTO c_movimientos (
    Fecha,
    NroAsiento,
    Cuenta,
    DH,
    Importe,
    Concepto,
    TipoComprobante,
    NroComprobante,
    AsientoSecundario
  )
  SELECT
    :fecha AS Fecha,
    :NroAsiento AS NroAsiento,
    Cuenta,
    CASE WHEN DH = 'D' THEN 'H' ELSE 'D' END AS DH,
    Importe,
    CONCAT('Anulación de factura ${id_factura}') AS Concepto,
    'ASD' AS TipoComprobante,
    :nro_comprobante AS NroComprobante,
    :NroAsientoSecundario AS AsientoSecundario
  FROM c_movimientos
  WHERE NroAsiento = :nro_asiento_original
  `,
      {
        type: QueryTypes.INSERT,
        replacements: {
          fecha,
          NroAsiento,
          nro_comprobante,
          NroAsientoSecundario,
          nro_asiento_original,
        },
        transaction: transaction_pa7_giama_renting,
      },
    );

    await giama_renting.query(
      `INSERT INTO c2_movimientos (
    Fecha,
    NroAsiento,
    Cuenta,
    DH,
    Importe,
    Concepto,
    TipoComprobante,
    NroComprobante
  )
  SELECT
    :fecha AS Fecha,
    :NroAsientoSecundario AS NroAsiento,
    Cuenta,
    CASE WHEN DH = 'D' THEN 'H' ELSE 'D' END AS DH,
    Importe,
    CONCAT('Anulación de recibo ${id_factura}') AS Concepto,
    'ASD' AS TipoComprobante,
    :nro_comprobante AS NroComprobante
  FROM c_movimientos
  WHERE NroAsiento = :nro_asiento_original
  `,
      {
        type: QueryTypes.INSERT,
        replacements: {
          fecha,
          NroAsientoSecundario,
          nro_comprobante,
          nro_asiento_original,
        },
        transaction: transaction_pa7_giama_renting,
      },
    );
  } catch (error) {
    console.log(error);
    throw new Error(error);
  }
};
const contra_asiento_recibo = async (
  nro_recibo,
  transaction_pa7_giama_renting,
  NroAsiento,
  NroAsientoSecundario,
) => {
  let nro_asiento_original;
  let fecha;
  try {
    const result_pago = await giama_renting.query(
      "SELECT * FROM pagos_clientes WHERE nro_recibo = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [nro_recibo],
      },
    );
    if (result_pago.length) {
      nro_asiento_original = result_pago[0]["nro_asiento"];
    } else {
      throw new Error("No se encontró el numero de asiento del cobro original");
    }
  } catch (error) {
    console.log(error);
    throw new Error("Error al buscar el numero de asiento del cobro original");
  }
  //busco la fecha del recibo
  try {
    let result = await giama_renting.query(
      "SELECT Fecha FROM recibos WHERE id = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [nro_recibo],
      },
    );
    console.log(result);
    fecha = result[0]["Fecha"];
  } catch (error) {
    console.log(error);
    throw new Error("Error al buscar fecha del recibo");
  }

  //realizo los asientos
  try {
    const nro_comprobante = padWithZeros(`${NroAsiento}`, 13);
    await giama_renting.query(
      `INSERT INTO c_movimientos (
    Fecha,
    NroAsiento,
    Cuenta,
    DH,
    Importe,
    Concepto,
    TipoComprobante,
    NroComprobante,
    AsientoSecundario
  )
  SELECT
    :fecha AS Fecha,
    :NroAsiento AS NroAsiento,
    Cuenta,
    CASE WHEN DH = 'D' THEN 'H' ELSE 'D' END AS DH,
    Importe,
    CONCAT('Anulación de recibo ${nro_recibo}') AS Concepto,
    'ASD' AS TipoComprobante,
    :nro_comprobante AS NroComprobante,
    :NroAsientoSecundario AS AsientoSecundario
  FROM c_movimientos
  WHERE NroAsiento = :nro_asiento_original
  `,
      {
        type: QueryTypes.INSERT,
        replacements: {
          fecha,
          NroAsiento,
          nro_comprobante,
          NroAsientoSecundario,
          nro_asiento_original,
        },
        transaction: transaction_pa7_giama_renting,
      },
    );

    await giama_renting.query(
      `INSERT INTO c2_movimientos (
    Fecha,
    NroAsiento,
    Cuenta,
    DH,
    Importe,
    Concepto,
    TipoComprobante,
    NroComprobante
  )
  SELECT
    :fecha AS Fecha,
    :NroAsientoSecundario AS NroAsiento,
    Cuenta,
    CASE WHEN DH = 'D' THEN 'H' ELSE 'D' END AS DH,
    Importe,
    CONCAT('Anulación de recibo ${nro_recibo}') AS Concepto,
    'ASD' AS TipoComprobante,
    :nro_comprobante AS NroComprobante
  FROM c_movimientos
  WHERE NroAsiento = :nro_asiento_original
  `,
      {
        type: QueryTypes.INSERT,
        replacements: {
          fecha,
          NroAsientoSecundario,
          nro_comprobante,
          nro_asiento_original,
        },
        transaction: transaction_pa7_giama_renting,
      },
    );
  } catch (error) {
    console.log(error);
    throw new Error(error);
  }
};
const eliminarPago = async (nro_recibo) => {
  try {
    await giama_renting.query(
      "DELETE FROM pagos_clientes WHERE nro_recibo = ?",
      {
        type: QueryTypes.DELETE,
        replacements: [nro_recibo],
      },
    );
  } catch (error) {
    console.log(error);
    throw new Error("Hubo un error al eliminar el pago");
  }
};

export const postPago = async (req, res) => {
  const {
    id_cliente,
    fecha,
    id_forma_cobro,
    id_forma_cobro_2,
    id_forma_cobro_3,
    importe_cobro,
    importe_cobro_2,
    importe_cobro_3,
    observacion,
    //faltan
    usuario,
  } = req.body;
  let nro_recibo;
  let NroAsiento;
  let NroAsientoSecundario;
  let transaction_giama_renting = await giama_renting.transaction();
  let transaction_pa7_giama_renting = await pa7_giama_renting.transaction();
  let cuenta_contable_forma_cobro;
  let cuenta_secundaria_forma_cobro;
  let cuenta_contable_forma_cobro_2;
  let cuenta_secundaria_forma_cobro_2;
  let cuenta_contable_forma_cobro_3;
  let cuenta_secundaria_forma_cobro_3;
  let importe_total_1_formateado = importe_cobro
    ? parseFloat(importe_cobro)
    : 0;
  let importe_total_2_formateado = importe_cobro_2
    ? parseFloat(importe_cobro_2)
    : 0;
  let importe_total_3_formateado = importe_cobro_3
    ? parseFloat(importe_cobro_3)
    : 0;
  let CUIT;
  let nombre_completo_cliente;
  console.log(usuario);
  const importe_total_cobro = (
    importe_total_1_formateado +
    importe_total_2_formateado +
    importe_total_3_formateado
  ).toFixed(2);

  //buscar CUIT del cliente
  try {
    const result = await giama_renting.query(
      "SELECT nro_documento, nombre, apellido, razon_social FROM clientes WHERE id = ?",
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
    const { body } = handleError(error, "documento del cliente", acciones.get);
    return res.send(body);
  }

  try {
    NroAsiento = await getNumeroAsiento();
    NroAsientoSecundario = await getNumeroAsientoSecundario();
  } catch (error) {
    console.log(error);
    const { body } = handleError(error, "número de asiento");
    return res.send(body);
  }

  //cuenta contable de la forma de cobro
  try {
    cuenta_contable_forma_cobro =
      await getCuentaContableFormaCobro(id_forma_cobro);
    cuenta_secundaria_forma_cobro =
      await getCuentaSecundariaFormaCobro(id_forma_cobro);
    if (id_forma_cobro_2) {
      cuenta_contable_forma_cobro_2 =
        await getCuentaContableFormaCobro(id_forma_cobro_2);
      cuenta_secundaria_forma_cobro_2 =
        await getCuentaSecundariaFormaCobro(id_forma_cobro_2);
    }
    if (id_forma_cobro_3) {
      cuenta_contable_forma_cobro_3 =
        await getCuentaContableFormaCobro(id_forma_cobro_3);
      cuenta_secundaria_forma_cobro_3 =
        await getCuentaSecundariaFormaCobro(id_forma_cobro_3);
    }
  } catch (error) {
    console.log(error);
    const { body } = handleError(error, "parámetro");
    return res.send(body);
  }
  //inserto el recibo
  try {
    nro_recibo = await insertRecibo(
      fecha,
      observacion,
      importe_total_cobro,
      usuario,
      id_cliente,
      null,
      null,
      null,
      id_forma_cobro,
      id_forma_cobro_2,
      id_forma_cobro_3,
      transaction_giama_renting,
      importe_cobro_2,
      importe_cobro_3,
      importe_cobro,
    );
  } catch (error) {
    console.log(error);
    transaction_giama_renting.rollback();
    const { body } = handleError(error, "Recibo de alquiler", acciones.post);
    return res.send(body);
  }
  //inserto el pago
  try {
    await insertPago(
      id_cliente,
      fecha,
      usuario,
      id_forma_cobro,
      importe_cobro,
      nro_recibo,
      observacion,
      NroAsiento,
      transaction_giama_renting,
    );
    if (id_forma_cobro_2) {
      await insertPago(
        id_cliente,
        fecha,
        usuario,
        id_forma_cobro_2,
        importe_cobro_2,
        nro_recibo,
        observacion,
        NroAsiento,
        transaction_giama_renting,
      );
    }
    if (id_forma_cobro_3) {
      await insertPago(
        id_cliente,
        fecha,
        usuario,
        id_forma_cobro_3,
        importe_cobro_3,
        nro_recibo,
        observacion,
        NroAsiento,
        transaction_giama_renting,
      );
    }
  } catch (error) {
    console.log(error);
    transaction_giama_renting.rollback();
    const { body } = handleError(error, "pago", acciones.post);
    return res.send(body);
  }
  let observacion_asientos = `RECIBO: ${nro_recibo} Nombre: ${nombre_completo_cliente} CUIT/CUIL: ${CUIT} Observación: ${observacion}`;
  //asientos
  try {
    await asientoContable(
      "c_movimientos",
      NroAsiento,
      cuenta_contable_forma_cobro,
      "D",
      importe_cobro,
      observacion_asientos,
      transaction_pa7_giama_renting,
      nro_recibo,
      fecha,
      NroAsientoSecundario,
      null,
    );
    if (importe_cobro_2) {
      await asientoContable(
        "c_movimientos",
        NroAsiento,
        cuenta_contable_forma_cobro_2,
        "D",
        importe_cobro_2,
        observacion_asientos,
        transaction_pa7_giama_renting,
        nro_recibo,
        fecha,
        NroAsientoSecundario,
        null,
      );
    }
    if (importe_cobro_3) {
      await asientoContable(
        "c_movimientos",
        NroAsiento,
        cuenta_contable_forma_cobro_3,
        "D",
        importe_cobro_3,
        observacion_asientos,
        transaction_pa7_giama_renting,
        nro_recibo,
        fecha,
        NroAsientoSecundario,
        null,
      );
    }
    await asientoContable(
      "c_movimientos",
      NroAsiento,
      110310, //"cuenta_nueva",
      "H",
      importe_total_cobro,
      observacion_asientos,
      transaction_pa7_giama_renting,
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
      importe_cobro,
      observacion_asientos,
      transaction_pa7_giama_renting,
      nro_recibo,
      fecha,
    );
    if (importe_cobro_2) {
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario,
        cuenta_secundaria_forma_cobro_2,
        "D",
        importe_cobro_2,
        observacion_asientos,
        transaction_pa7_giama_renting,
        nro_recibo,
        fecha,
      );
    }
    if (importe_cobro_3) {
      await asientoContable(
        "c2_movimientos",
        NroAsientoSecundario,
        cuenta_secundaria_forma_cobro_3,
        "D",
        importe_cobro_3,
        observacion_asientos,
        transaction_pa7_giama_renting,
        nro_recibo,
        fecha,
      );
    }

    await asientoContable(
      "c2_movimientos",
      NroAsientoSecundario,
      110310, //cuenta_nueva_secundaria
      "H",
      importe_total_cobro,
      observacion_asientos,
      transaction_pa7_giama_renting,
      nro_recibo,
      fecha,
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

  await transaction_giama_renting.commit();
  await transaction_pa7_giama_renting.commit();
  return res.send({
    status: true,
    message: "Cobro ingresado correctamente",
    data: nro_recibo,
  });
};

export const ctaCteCliente = async (req, res) => {
  const { id_cliente, ver_anulados } = req.body;
  try {
    let resultado = await giama_renting.query(
      `SELECT
    m.fecha,
    m.concepto,
    m.nro_comprobante,
    m.debe,
    m.haber,
    @saldo := @saldo + CASE WHEN m.anulado = 1 OR m.tipo = 5 THEN 0 ELSE IFNULL(m.debe, 0) - IFNULL(m.haber, 0) END AS saldo,
    m.tipo,
    m.id_registro,
    m.garantia_devuelta,
    m.anulado
FROM (

    /* PAGOS */
    SELECT
        pc.fecha AS fecha,
        CONCAT(
            IF(IFNULL(recibos.anulado, 0) = 1, _utf8mb4'Anulación - ', _utf8mb4''),
            CONVERT(IFNULL(pc.observacion, '') USING utf8mb4)
        ) AS concepto,
        pc.nro_recibo AS nro_comprobante,
        NULL AS debe,
        pc.importe_cobro AS haber,
        4 AS tipo,
        pc.id AS id_registro,
        NULL AS garantia_devuelta,
        IFNULL(recibos.anulado, 0) AS anulado
    FROM pagos_clientes pc
    INNER JOIN formas_cobro fc 
        ON fc.id = pc.id_forma_cobro
    LEFT JOIN recibos ON pc.nro_recibo = recibos.id
    WHERE pc.id_cliente = ?


    UNION ALL


    /* ALQUILERES */
    SELECT
        a.fecha_alquiler AS fecha,
        CONCAT(
            IF(a.anulado = 1 OR IFNULL(recibos.anulado, 0) = 1, _utf8mb4'Anulación - Alquiler - ', _utf8mb4'Alquiler - '),
            CONVERT(v.dominio USING utf8mb4),
            _utf8mb4' - ',
            DATE_FORMAT(a.fecha_desde, '%d/%m/%Y'),
            _utf8mb4' al ',
            DATE_FORMAT(a.fecha_hasta, '%d/%m/%Y')
        ) AS concepto,
        f.numerofacturaemitida AS nro_comprobante,
        a.importe_total AS debe,
        NULL AS haber,
        1 AS tipo,
        a.id AS id_registro,
        NULL AS garantia_devuelta,
        IF(a.anulado = 1 OR IFNULL(recibos.anulado, 0) = 1, 1, 0) AS anulado
    FROM alquileres a
    INNER JOIN vehiculos v 
        ON v.id = a.id_vehiculo
    LEFT JOIN pa7_giama_renting.facturas f 
        ON f.id = a.id_factura_pa6
    LEFT JOIN recibos ON a.nro_recibo = recibos.id
    WHERE a.id_cliente = ?

    UNION ALL


    /* DEPOSITO */
    SELECT
        ca.fecha_contrato AS fecha,
        CONCAT(
            IF(ca.anulado_deposito = 1 OR IFNULL(recibos.anulado, 0) = 1, _utf8mb4'Anulación - Deposito gtia - ', _utf8mb4'Deposito gtia - '),
            CONVERT(v.dominio USING utf8mb4)
        ) AS concepto,
        NULL AS nro_comprobante,
        ca.deposito_garantia AS debe,
        NULL AS haber,
        2 AS tipo,
        ca.id AS id_registro,
        ca.garantia_devuelta AS garantia_devuelta,
        IF(ca.anulado_deposito = 1 OR IFNULL(recibos.anulado, 0) = 1, 1, 0) AS anulado
    FROM contratos_alquiler ca
    INNER JOIN vehiculos v 
        ON v.id = ca.id_vehiculo
    LEFT JOIN recibos ON ca.nro_recibo = recibos.id
    WHERE ca.id_cliente = ?
      AND ca.deposito_garantia > 0


    UNION ALL


    /* COSTOS / INGRESOS */
    SELECT
        ci.fecha AS fecha,
        CONCAT(
            IF(ci.anulado = 1 OR IFNULL(recibos.anulado, 0) = 1, _utf8mb4'Anulación - ', _utf8mb4''),
            CONVERT(cc.nombre USING utf8mb4),
            CASE 
                WHEN ci.observacion IS NOT NULL AND ci.observacion <> ''
                THEN CONCAT(_utf8mb4' ', CONVERT(ci.observacion USING utf8mb4))
                ELSE _utf8mb4''
            END
        ) AS concepto,
        f.numerofacturaemitida AS nro_comprobante,
        ci.importe_total AS debe,
        NULL AS haber,
        3 AS tipo,
        ci.id AS id_registro,
        NULL AS garantia_devuelta,
        IF(ci.anulado = 1 OR IFNULL(recibos.anulado, 0) = 1, 1, 0) AS anulado
    FROM costos_ingresos ci
    INNER JOIN conceptos_costos cc 
        ON cc.id = ci.id_concepto
    LEFT JOIN pa7_giama_renting.facturas f 
        ON f.id = ci.id_factura_pa6
    LEFT JOIN recibos ON ci.nro_recibo = recibos.id
    WHERE ci.id_cliente = ?

    UNION ALL

    /* RECIBOS ANULADOS (desde historial_anulaciones) */
    SELECT
        r.fecha AS fecha,
        CONCAT(_utf8mb4'Anulación - ', IF(ha.concepto IS NOT NULL AND ha.concepto <> '', CONVERT(ha.concepto USING utf8mb4), CONCAT(_utf8mb4'Recibo #', ha.id_movimiento))) AS concepto,
        ha.id_movimiento AS nro_comprobante,
        NULL AS debe,
        NULL AS haber,
        4 AS tipo,
        ha.id_registro AS id_registro,
        NULL AS garantia_devuelta,
        1 AS anulado
    FROM historial_anulaciones ha
    INNER JOIN recibos r ON r.id = ha.id_movimiento
    WHERE ha.tipo = 'recibo'
      AND r.id_cliente = ?

    UNION ALL

    /* DEVOLUCIONES DE GARANTÍA (SOLO VISUALIZACIÓN - NO AFECTA SALDO) */
    SELECT
        dg.fecha AS fecha,
        CONCAT(
            IF(dg.anulado = 1, _utf8mb4'Anulación - ', _utf8mb4''),
            _utf8mb4'Devolución de Garantía (Informativo)',
            IF(v.dominio IS NOT NULL AND v.dominio <> '', CONCAT(_utf8mb4' - Dominio: ', CONVERT(v.dominio USING utf8mb4)), _utf8mb4''),
            IF(dg.observacion IS NOT NULL AND dg.observacion <> '', CONCAT(_utf8mb4' - ', CONVERT(dg.observacion USING utf8mb4)), _utf8mb4'')
        ) AS concepto,
        NULL AS nro_comprobante,
        NULL AS debe,
        NULL AS haber,
        5 AS tipo,
        dg.id AS id_registro,
        dg.importe AS garantia_devuelta,
        dg.anulado AS anulado
    FROM devoluciones_garantia dg
    LEFT JOIN vehiculos v ON v.id = dg.id_vehiculo
    WHERE dg.id_cliente = ?

    UNION ALL

    /* DEVOLUCIONES DE SALDO A FAVOR / EXCEDENTE (SIN IMPACTO EN PA6 - ENTRA AL DEBE) */
    SELECT
        ds.fecha AS fecha,
        CONCAT(
            IF(ds.anulado = 1, _utf8mb4'Anulación - ', _utf8mb4''),
            _utf8mb4'Devolución excedente'
        ) AS concepto,
        IF(ds.nro_op_pa6 IS NOT NULL AND ds.nro_op_pa6 <> '', CONCAT(_utf8mb4'Orden de Pago ', CONVERT(ds.nro_op_pa6 USING utf8mb4)), NULL) AS nro_comprobante,
        ds.importe AS debe,
        NULL AS haber,
        6 AS tipo,
        ds.id AS id_registro,
        NULL AS garantia_devuelta,
        ds.anulado AS anulado
    FROM devoluciones_saldo ds
    WHERE ds.id_cliente = ?

) m
CROSS JOIN (SELECT @saldo := 0) vars
ORDER BY m.fecha, m.tipo;`,
      {
        type: QueryTypes.SELECT,
        replacements: [id_cliente, id_cliente, id_cliente, id_cliente, id_cliente, id_cliente, id_cliente],
      },
    );

    if (!ver_anulados) {
      resultado = resultado.filter((row) => Number(row.anulado) === 0);
    }

    return res.send(resultado);
  } catch (error) {
    const { body } = handleError(
      error,
      "cuenta corriente del cliente",
      acciones.get,
    );
    return res.send(body);
  }
};

export const getMotivoAnulacion = async (req, res) => {
  const { tipo, id_registro } = req.body;
  if (!tipo || !id_registro) {
    return res.send({ status: false, message: "Faltan datos" });
  }
  try {
    const result = await giama_renting.query(
      `SELECT ha.motivo, ha.usuario_email, ha.fecha, COALESCE(NULLIF(TRIM(u.nombre), ''), ha.usuario_email) AS usuario_nombre
       FROM historial_anulaciones ha
       LEFT JOIN usuarios u ON u.id = ha.id_usuario OR u.email = ha.usuario_email
       WHERE ha.tipo = ? AND ha.id_registro = ?
       ORDER BY ha.fecha DESC
       LIMIT 1`,
      {
        type: QueryTypes.SELECT,
        replacements: [tipo, id_registro],
      }
    );
    if (!result.length) {
      return res.send({ status: false, message: "No se encontró el motivo de anulación" });
    }
    return res.send({ status: true, data: result[0] });
  } catch (error) {
    const { body } = handleError(error, "historial de anulaciones", acciones.get);
    return res.send(body);
  }
};

export const fichaCtaCte = async (req, res) => {
  const { fecha } = req.body;
  const query = `SELECT
    m.id_cliente,
    COALESCE(
        NULLIF(CONCAT(c.nombre, ' ', c.apellido), ' '),
        c.razon_social
    ) AS nombre_cliente,
    c.razon_social,
    c.nombre,
    c.apellido,
    (
        SELECT COUNT(*) 
        FROM contratos_alquiler ca 
        WHERE ca.id_cliente = c.id 
          AND (ca.fecha_hasta IS NULL OR ca.fecha_hasta >= CURDATE())
    ) AS contratos_vigentes,
    m.fecha,
    m.concepto,
    m.nro_comprobante,
    m.debe,
    m.haber,
    m.tipo
FROM (

    /* PAGOS */
    SELECT
        pc.id_cliente,
        pc.fecha,
        CONCAT(
            CASE 
                WHEN pc.observacion IS NOT NULL AND pc.observacion <> ''
                THEN CONCAT(' ', pc.observacion)
                ELSE ''
            END
        ) AS concepto,
        pc.nro_recibo AS nro_comprobante,
        NULL AS debe,
        pc.importe_cobro AS haber,
        4 AS tipo
    FROM pagos_clientes pc
    LEFT JOIN recibos ON pc.nro_recibo = recibos.id
    WHERE IFNULL(recibos.anulado,0) = 0 and pc.anulado = 0

    UNION ALL


    /* ALQUILERES */
    SELECT
        a.id_cliente,
        a.fecha_alquiler,
        CONCAT(
            'Alquiler - ',
            v.dominio,
            ' - ',
            DATE_FORMAT(a.fecha_desde, '%d/%m/%Y'),
            ' al ',
            DATE_FORMAT(a.fecha_hasta, '%d/%m/%Y')
        ),
        f.numerofacturaemitida,
        a.importe_total,
        NULL,
        1 AS tipo
    FROM alquileres a
    INNER JOIN vehiculos v ON v.id = a.id_vehiculo
    LEFT JOIN pa7_giama_renting.facturas f 
        ON f.id = a.id_factura_pa6
    LEFT JOIN recibos ON a.nro_recibo = recibos.id
    WHERE IFNULL(recibos.anulado,0) = 0 and a.anulado = 0

    UNION ALL


    /* DEPOSITO */
    SELECT
        ca.id_cliente,
        ca.fecha_contrato,
        CONCAT('Deposito gtia - ', v.dominio),
        NULL,
        ca.deposito_garantia,
        NULL,
        2 AS tipo
    FROM contratos_alquiler ca
    INNER JOIN vehiculos v ON v.id = ca.id_vehiculo
    LEFT JOIN recibos ON ca.nro_recibo = recibos.id
    WHERE ca.deposito_garantia > 0
    AND IFNULL(recibos.anulado,0) = 0 and ca.anulado_deposito = 0


    UNION ALL


    /* COSTOS / INGRESOS */
    SELECT
        ci.id_cliente,
        ci.fecha,
        CONCAT(
            cc.nombre,
            CASE 
                WHEN ci.observacion IS NOT NULL AND ci.observacion <> ''
                THEN CONCAT(' ', ci.observacion)
                ELSE ''
            END
        ),
        f.numerofacturaemitida,
        ci.importe_total,
        NULL,
        3 AS tipo
    FROM costos_ingresos ci
    INNER JOIN conceptos_costos cc ON cc.id = ci.id_concepto
    LEFT JOIN pa7_giama_renting.facturas f 
        ON f.id = ci.id_factura_pa6
    LEFT JOIN recibos ON ci.nro_recibo = recibos.id
    WHERE IFNULL(recibos.anulado,0) = 0 and ci.anulado = 0

    UNION ALL

    /* DEVOLUCIONES DE SALDO A FAVOR / EXCEDENTE */
    SELECT
        ds.id_cliente,
        ds.fecha,
        _utf8mb4'Devolución excedente' AS concepto,
        IF(ds.nro_op_pa6 IS NOT NULL AND ds.nro_op_pa6 <> '', CONCAT(_utf8mb4'Orden de Pago ', CONVERT(ds.nro_op_pa6 USING utf8mb4)), NULL) AS nro_comprobante,
        ds.importe AS debe,
        NULL AS haber,
        6 AS tipo
    FROM devoluciones_saldo ds
    WHERE ds.anulado = 0

) m
INNER JOIN clientes c ON c.id = m.id_cliente
WHERE c.es_cia_seguros = 0
ORDER BY m.id_cliente, m.fecha, m.tipo;
`;
  const query_fecha = `SELECT
    m.id_cliente,
    COALESCE(
        NULLIF(CONCAT(c.nombre, ' ', c.apellido), ' '),
        c.razon_social
    ) AS nombre_cliente,
    c.razon_social,
    c.nombre,
    c.apellido,
    (
        SELECT COUNT(*) 
        FROM contratos_alquiler ca 
        WHERE ca.id_cliente = c.id 
          AND (ca.fecha_hasta IS NULL OR ca.fecha_hasta >= CURDATE())
    ) AS contratos_vigentes,
    m.fecha,
    m.concepto,
    m.nro_comprobante,
    m.debe,
    m.haber,
    m.tipo
FROM (

    /* PAGOS */
    SELECT
        pc.id_cliente,
        pc.fecha,
        CONCAT(
            CASE 
                WHEN pc.observacion IS NOT NULL AND pc.observacion <> ''
                THEN CONCAT(' ', pc.observacion)
                ELSE ''
            END
        ) AS concepto,
        pc.nro_recibo AS nro_comprobante,
        NULL AS debe,
        pc.importe_cobro AS haber,
        4 AS tipo
    FROM pagos_clientes pc
    LEFT JOIN recibos ON pc.nro_recibo = recibos.id
    WHERE IFNULL(recibos.anulado,0) = 0
      AND pc.fecha <= :fecha and pc.anulado = 0

    UNION ALL

    /* ALQUILERES */
    SELECT
        a.id_cliente,
        a.fecha_alquiler,
        CONCAT(
            'Alquiler - ',
            v.dominio,
            ' - ',
            DATE_FORMAT(a.fecha_desde, '%d/%m/%Y'),
            ' al ',
            DATE_FORMAT(a.fecha_hasta, '%d/%m/%Y')
        ),
        f.numerofacturaemitida,
        a.importe_total,
        NULL,
        1 AS tipo
    FROM alquileres a
    INNER JOIN vehiculos v ON v.id = a.id_vehiculo
    LEFT JOIN pa7_giama_renting.facturas f 
        ON f.id = a.id_factura_pa6
    LEFT JOIN recibos ON a.nro_recibo = recibos.id
    WHERE IFNULL(recibos.anulado,0) = 0
      AND a.fecha_desde <= :fecha and a.anulado = 0

    UNION ALL

    /* DEPOSITO */
    SELECT
        ca.id_cliente,
        ca.fecha_contrato,
        CONCAT('Deposito gtia - ', v.dominio),
        NULL,
        ca.deposito_garantia,
        NULL,
        2 AS tipo
    FROM contratos_alquiler ca
    INNER JOIN vehiculos v ON v.id = ca.id_vehiculo
    LEFT JOIN recibos ON ca.nro_recibo = recibos.id
    WHERE ca.deposito_garantia > 0
      AND IFNULL(recibos.anulado,0) = 0
      AND ca.fecha_desde <= :fecha and ca.anulado_deposito = 0

    UNION ALL

    /* COSTOS / INGRESOS */
    SELECT
        ci.id_cliente,
        ci.fecha,
        CONCAT(
            cc.nombre,
            CASE 
                WHEN ci.observacion IS NOT NULL AND ci.observacion <> ''
                THEN CONCAT(' ', ci.observacion)
                ELSE ''
            END
        ),
        f.numerofacturaemitida,
        ci.importe_total,
        NULL,
        3 AS tipo
    FROM costos_ingresos ci
    INNER JOIN conceptos_costos cc ON cc.id = ci.id_concepto
    LEFT JOIN pa7_giama_renting.facturas f 
        ON f.id = ci.id_factura_pa6
    LEFT JOIN recibos ON ci.nro_recibo = recibos.id
    WHERE IFNULL(recibos.anulado,0) = 0
      AND ci.fecha <= :fecha and ci.anulado = 0

    UNION ALL

    /* DEVOLUCIONES DE SALDO A FAVOR / EXCEDENTE */
    SELECT
        ds.id_cliente,
        ds.fecha,
        _utf8mb4'Devolución excedente' AS concepto,
        IF(ds.nro_op_pa6 IS NOT NULL AND ds.nro_op_pa6 <> '', CONCAT(_utf8mb4'Orden de Pago ', CONVERT(ds.nro_op_pa6 USING utf8mb4)), NULL) AS nro_comprobante,
        ds.importe AS debe,
        NULL AS haber,
        6 AS tipo
    FROM devoluciones_saldo ds
    WHERE ds.anulado = 0
      AND ds.fecha <= :fecha
) m
INNER JOIN clientes c ON c.id = m.id_cliente
WHERE c.es_cia_seguros = 0
ORDER BY m.id_cliente, m.fecha, m.tipo;
`;
  if (fecha) {
    try {
      const rows = await giama_renting.query(query_fecha, {
        type: QueryTypes.SELECT,
        replacements: { fecha: fecha },
      });

      const cuentas = {};

      rows.forEach((r) => {
        const nombre = r.nombre_cliente?.trim() || `Cliente ${r.id_cliente}`;

        if (!cuentas[nombre]) {
          cuentas[nombre] = {
            id_cliente: r.id_cliente,
            nombre_cliente: nombre,
            es_empresa: Boolean(r.razon_social && r.razon_social.trim() !== ''),
            tiene_contrato_vigente: (Number(r.contratos_vigentes) > 0),
            saldo: 0,
            detalle: [],
          };
        }

        cuentas[nombre].detalle.push(r);
        cuentas[nombre].saldo += (Number(r.debe) || 0) - (Number(r.haber) || 0);
      });
      return res.send(cuentas);
    } catch (error) {
      const { body } = handleError(error, "ficha", acciones.get);
      return res.send(body);
    }
  } else {
    try {
      const rows = await giama_renting.query(query, {
        type: QueryTypes.SELECT,
      });

      const cuentas = {};

      rows.forEach((r) => {
        const nombre = r.nombre_cliente?.trim() || `Cliente ${r.id_cliente}`;

        if (!cuentas[nombre]) {
          cuentas[nombre] = {
            id_cliente: r.id_cliente,
            nombre_cliente: nombre,
            es_empresa: Boolean(r.razon_social && r.razon_social.trim() !== ''),
            tiene_contrato_vigente: (Number(r.contratos_vigentes) > 0),
            saldo: 0,
            detalle: [],
          };
        }

        cuentas[nombre].detalle.push(r);
        cuentas[nombre].saldo += (Number(r.debe) || 0) - (Number(r.haber) || 0);
      });
      return res.send(cuentas);
    } catch (error) {
      const { body } = handleError(error, "ficha", acciones.get);
      return res.send(body);
    }
  }
};

export const getEstadoDeuda = async (req, res) => {
  const { id, tipo } = req.body;
  let id_factura;
  let NumeroFacturaEmitida;
  let tabla;
  let tipo_factura;
  let CodigoCliente;
  let id_concepto;
  let genera_factura;
  //tipo 1: alquiler; tipo 3: ingreso; tipo 2: depósito
  //codigo 1: no hay factura; codigo 2: hay factura no emitida; codigo 3: hay factura emitida
  if (tipo == 1) {
    tabla = "alquileres";
  } else if (tipo == 3) {
    tabla = "costos_ingresos";
  } else if (tipo == 2) {
    return res.send({
      status: true,
      codigo: 4,
      message:
        "El registro no generó factura. Se realizará una reversión del asiento. ¿Desea continuar?",
      id_registro: id,
      tipo_deuda: tipo,
    });
  } else {
    return res.send({
      status: false,
      message: "Error al determinar el tipo de deuda.",
    });
  }
  if (tipo == 3) {
    try {
      const result_concepto = await giama_renting.query(
        "SELECT id_concepto FROM costos_ingresos WHERE id = ?",
        {
          type: QueryTypes.SELECT,
          replacements: [id],
        },
      );
      id_concepto = result_concepto[0]["id_concepto"];
      const result_genera_factura = await giama_renting.query(
        "SELECT genera_factura FROM conceptos_costos WHERE id = ?",
        {
          type: QueryTypes.SELECT,
          replacements: [id_concepto],
        },
      );
      genera_factura = result_genera_factura[0]["genera_factura"];

      if (genera_factura == 0) {
        return res.send({
          status: true,
          codigo: 4,
          message:
            "El registro no generó factura. Se realizará una reversión del asiento. ¿Desea continuar?",
          id_registro: id,
          tipo_deuda: tipo,
        });
      }
    } catch (error) {
      console.log(error);
      return res.send({
        status: false,
        message: "Error al reconocer el concepto del ingreso",
      });
    }
  }
  try {
    const result = await giama_renting.query(
      `SELECT id_factura_pa6 FROM ${tabla} WHERE id = ?`,
      {
        type: QueryTypes.SELECT,
        replacements: [id],
      },
    );
    id_factura = result[0]?.id_factura_pa6;
  } catch (error) {
    const { body } = handleError(error, tabla, acciones.get);
    return res.send(body);
  }

  if (!id_factura) {
    return res.send({
      status: true,
      codigo: 1,
      message:
        "El registro de alquiler no tiene factura asociada. Consultar con sistemas.",
    });
  } else {
    try {
      const result = await pa7_giama_renting.query(
        "SELECT * FROM facturas WHERE Id = ?",
        {
          type: QueryTypes.SELECT,
          replacements: [id_factura],
        },
      );
      if (!result || result.length === 0) {
        return res.send({ status: false, message: "Factura no encontrada" });
      }
      const factura = result[0];
      NumeroFacturaEmitida = factura.NumeroFacturaEmitida;
      tipo_factura = factura.Tipo;
      CodigoCliente = factura.CodigoCliente;
      if (NumeroFacturaEmitida) {
        return res.send({
          status: true,
          codigo: 2,
          message:
            "Si se anula esta factura se deberá generar una nota de crédito. ¿Desea continuar?",
          tipo: tipo_factura,
          cliente: CodigoCliente,
          id_registro: id,
          id_factura: id_factura,
          tipo_deuda: tipo,
        });
      } else {
        return res.send({
          status: true,
          codigo: 3,
          message:
            "Si se anula esta factura se eliminará su registro. ¿Desea continuar?",
          tipo: tipo_factura,
          cliente: CodigoCliente,
          id_registro: id,
          id_factura: id_factura,
          tipo_deuda: tipo,
        });
      }
    } catch (error) {
      console.log(error);
      const { body } = handleError(error, "Factura", acciones.get);
      return res.send(body);
    }
  }
};

export const anulacionFactura = async (req, res) => {
  const { id_registro, id_factura, tipo_factura, cliente, tipo, motivo } = req.body;
  if (!id_factura || !id_registro || !tipo_factura || !cliente || !tipo) {
    return res.send({
      status: false,
      message: "Faltan datos para completar la operación",
    });
  }
  if (!motivo || !motivo.trim()) {
    return res.send({
      status: false,
      message: "Debe ingresar un motivo para la anulación",
    });
  }
  let tipo_NC;
  let NumeroFacturaEmitida;
  let CAE;
  let VtoCAE;
  let tabla;
  let campo;
  let fecha_anulacion_campo;
  let NroAsientoFactura;
  let NroAsiento_nuevo;
  let NroAsientoSecundario_nuevo;
  if (tipo == 1) {
    tabla = "alquileres";
    campo = "anulado";
    fecha_anulacion_campo = "fecha_anulacion";
  } else if (tipo == 3) {
    tabla = "costos_ingresos";
    campo = "anulado";
    fecha_anulacion_campo = "fecha_anulacion";
  } else if (tipo == 2) {
    tabla = "contratos_alquiler";
    campo = "anulado_deposito";
    fecha_anulacion_campo = "fecha_anulacion_deposito";
  } else {
    return res.send({
      status: false,
      message: "Error al determinar el tipo de deuda.",
    });
  }
  if (tabla === "costos_ingresos") {
    try {
      await asegurarEstructuraMultas();
    } catch (error) {
      const { body } = handleError(error, "multas", acciones.get);
      return res.send(body);
    }
  }
  let transaction_giama_renting = await giama_renting.transaction();
  let transaction_pa7_giama_renting = await pa7_giama_renting.transaction();
  try {
    NroAsiento_nuevo = await getNumeroAsiento();
    NroAsientoSecundario_nuevo = await getNumeroAsientoSecundario();
    const registro_original = await giama_renting.query(
      `SELECT * FROM ${tabla} WHERE id = ${id_registro}`,
    );
    if (!registro_original[0].length) {
      return res.send({
        status: false,
        message: "Error al encontrar el registro original",
      });
    } else {
      console.log(registro_original[0]);
    }
    const result = await pa7_giama_renting.query(
      "SELECT * FROM facturas WHERE Id = ? AND tipo = ? AND CodigoCliente =  ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id_factura, tipo_factura, cliente],
      },
    );
    if (!result.length) {
      return res.send({ status: false, message: "No se encontró la factura" });
    }
    const factura = result[0];
    NumeroFacturaEmitida = factura.NumeroFacturaEmitida;
    CAE = factura.CAE;
    VtoCAE = factura.VtoCAE;
    NroAsientoFactura = factura.NroAsiento;
    if (factura.Tipo === "FA") {
      tipo_NC = "CA";
    } else if (factura.Tipo === "FB") {
      tipo_NC = "CB";
    }

    if (!NumeroFacturaEmitida && !CAE && !VtoCAE) {
      await pa7_giama_renting.query(
        "DELETE FROM facturasitems WHERE IdFactura = ?",
        {
          type: QueryTypes.DELETE,
          replacements: [id_factura],
          transaction: transaction_pa7_giama_renting,
        },
      );
      await pa7_giama_renting.query("DELETE FROM facturas WHERE Id = ?", {
        type: QueryTypes.DELETE,
        replacements: [id_factura],
        transaction: transaction_pa7_giama_renting,
      });

      await contra_asiento_factura(
        id_factura,
        NroAsientoFactura,
        transaction_pa7_giama_renting,
        NroAsiento_nuevo,
        NroAsientoSecundario_nuevo,
      );
      await giama_renting.query(
        `UPDATE ${tabla} SET ${campo} = 1, ${fecha_anulacion_campo} = ? WHERE id = ?`,
        {
          type: QueryTypes.UPDATE,
          replacements: [getTodayDate(), id_registro],
          transaction: transaction_giama_renting,
        },
      );
      if (tabla === "costos_ingresos") {
        await liberarMultaDeCostoIngreso(id_registro, transaction_giama_renting);
      }
      await registrarAnulacion({
        tipo: "factura",
        id_registro,
        id_movimiento: id_factura,
        nro_asiento_anulacion: NroAsiento_nuevo,
        motivo,
        req,
        transaction: transaction_giama_renting,
      });
      await transaction_giama_renting.commit();
      await transaction_pa7_giama_renting.commit();

      return res.send({
        status: true,
        message: "Factura anulada correctamente",
      });
    } else if (!NumeroFacturaEmitida || !CAE || !VtoCAE) {
      return res.send({
        status: false,
        message: "La factura aún no puede ser eliminada",
      });
    } else {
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
        ...otrosCampos
      } = factura;
      if (!tipo_NC) {
        return res.send({
          status: false,
          message: "No está aclarado el tipo de nota de crédito",
        });
      }
      let id_ndc;
      let FacAsoc_insertada = `${padWithZeros(PuntoVenta, 5)}${padWithZeros(NumeroFacturaEmitida, 8)}`;
      const result = await pa7_giama_renting.query(
        `INSERT INTO facturas 
             (Tipo, FacAsoc, PuntoVenta, NumeroFacturaEmitida, VtoCAE, CAE, NroAsiento, NroAsiento2, ${Object.keys(otrosCampos).join(", ")})
             VALUES (?,?,?,?,?,?,?,?, ${Object.keys(otrosCampos)
          .map(() => "?")
          .join(", ")})`,
        {
          type: QueryTypes.INSERT,
          replacements: [
            tipo_NC,
            FacAsoc_insertada,
            PuntoVenta,
            null,
            null,
            null,
            NroAsiento_nuevo,
            NroAsientoSecundario_nuevo,
            ...Object.values(otrosCampos),
          ],
          transaction: transaction_pa7_giama_renting,
        },
      );
      id_ndc = result[0];

      const descripcion_facturas_items = `Anulación factura ${Tipo} ${padWithZeros(PuntoVenta, 5)}-${padWithZeros(NumeroFacturaEmitida, 8)}`;
      await giama_renting.query(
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
              :descripcion_facturas_items AS Descripcion,
              Cantidad,
              PrecioUnitario,
              Porcentaje,
              Subtotal,
              usd_precio_unitario,
              usd_subtotal
            FROM facturasitems
            WHERE IdFactura = :id_factura
            `,
        {
          type: QueryTypes.INSERT,
          replacements: { id_ndc, descripcion_facturas_items, id_factura },
          transaction: transaction_pa7_giama_renting,
        },
      );
      await contra_asiento_factura(
        id_factura,
        NroAsientoFactura,
        transaction_pa7_giama_renting,
        NroAsiento_nuevo,
        NroAsientoSecundario_nuevo,
      );
      await giama_renting.query(
        `UPDATE ${tabla} SET ${campo} = 1, ${fecha_anulacion_campo} = ? WHERE id = ?`,
        {
          type: QueryTypes.UPDATE,
          replacements: [getTodayDate(), id_registro],
          transaction: transaction_giama_renting,
        },
      );
      if (tabla === "costos_ingresos") {
        await liberarMultaDeCostoIngreso(id_registro, transaction_giama_renting);
      }
      await registrarAnulacion({
        tipo: "factura",
        id_registro,
        id_movimiento: id_factura,
        nro_asiento_anulacion: NroAsiento_nuevo,
        motivo,
        req,
        transaction: transaction_giama_renting,
      });
      await transaction_giama_renting.commit();
      await transaction_pa7_giama_renting.commit();
      return res.send({
        status: true,
        message: `Factura anulada correctamente. Nota de crédito generada (id comprobante: ${id_ndc})`,
      });
    }
  } catch (error) {
    console.log(error);
    await transaction_giama_renting.rollback();
    await transaction_pa7_giama_renting.rollback();
    const { body } = handleError(error, "factura", acciones.delete);
    return res.send(body);
  }
};

export const anulacionRecibo = async (req, res) => {
  const { nro_recibo, motivo } = req.body;
  if (!motivo || !motivo.trim()) {
    return res.send({
      status: false,
      message: "Debe ingresar un motivo para la anulación",
    });
  }
  let NroAsiento_nuevo;
  let NroAsientoSecundario_nuevo;
  let transaction_giama_renting = await giama_renting.transaction();
  let transaction_pa7_giama_renting = await pa7_giama_renting.transaction();
  //busco numeros de asiento
  try {
    NroAsiento_nuevo = await getNumeroAsiento();
    NroAsientoSecundario_nuevo = await getNumeroAsientoSecundario();
  } catch (error) {
    console.log(error);
    return res.send({
      status: false,
      message: "Error al obtener número de asiento",
    });
  }
  try {
    // Obtenemos los datos del pago antes de eliminarlo para registrar el concepto original
    const pagosOrigen = await giama_renting.query(
      `SELECT pc.observacion, fc.nombre AS forma_cobro 
       FROM pagos_clientes pc
       LEFT JOIN formas_cobro fc ON fc.id = pc.id_forma_cobro
       WHERE pc.nro_recibo = ?`,
      {
        type: QueryTypes.SELECT,
        replacements: [nro_recibo],
        transaction: transaction_giama_renting,
      }
    );

    let conceptoOriginal = null;
    if (pagosOrigen && pagosOrigen.length > 0) {
      conceptoOriginal = pagosOrigen
        .map((p) => {
          let txt = `Forma de cobro: ${p.forma_cobro || ""}`;
          if (p.observacion && p.observacion.trim()) {
            txt += ` - Observación: ${p.observacion.trim()}`;
          }
          return txt;
        })
        .join(" | ");
    }

    await contra_asiento_recibo(
      nro_recibo,
      transaction_pa7_giama_renting,
      NroAsiento_nuevo,
      NroAsientoSecundario_nuevo,
    );
    await eliminarPago(nro_recibo);
    await giama_renting.query(
      "UPDATE recibos SET anulado = ?, fecha_anulacion = ? WHERE id = ?",
      {
        type: QueryTypes.UPDATE,
        replacements: [1, getTodayDate(), nro_recibo],
        transaction: transaction_giama_renting,
      },
    );
    await registrarAnulacion({
      tipo: "recibo",
      id_registro: nro_recibo,
      id_movimiento: nro_recibo,
      nro_asiento_anulacion: NroAsiento_nuevo,
      concepto: conceptoOriginal,
      motivo,
      req,
      transaction: transaction_giama_renting,
    });
    await transaction_giama_renting.commit();
    await transaction_pa7_giama_renting.commit();

    return res.send({ status: true, message: "Recibo anulado correctamente" });
  } catch (error) {
    console.log(error);
    await transaction_giama_renting.rollback();
    await transaction_pa7_giama_renting.rollback();
    const { body } = handleError(error, "Recibo", acciones.delete);
    return res.send(body);
  }
};

export const anulacionDeuda = async (req, res) => {
  const { tipo, id_registro, motivo } = req.body;
  if (!motivo || !motivo.trim()) {
    return res.send({
      status: false,
      message: "Debe ingresar un motivo para la anulación",
    });
  }
  let tabla;
  let campo;
  let campo_fecha_anulacion;
  let nro_asiento_original;
  let NroAsiento_nuevo;
  let NroAsientoSecundario_nuevo;
  if (tipo == 1) {
    tabla = "alquileres";
    campo = "anulado";
    campo_fecha_anulacion = "fecha_anulacion";
  } else if (tipo == 2) {
    tabla = "contratos_alquiler";
    campo = "anulado_deposito";
    campo_fecha_anulacion = "fecha_anulacion_deposito";
  } else if (tipo == 3) {
    tabla = "costos_ingresos";
    campo = "anulado";
    campo_fecha_anulacion = "fecha_anulacion";
  } else {
    return res.send({ status: false, message: "Error al determinar registro" });
  }

  try {
    const result = await giama_renting.query(
      `SELECT nro_asiento FROM ${tabla} WHERE id = ?`,
      {
        type: QueryTypes.SELECT,
        replacements: [id_registro],
      },
    );
    console.log(result);
    if (!result.length) {
      return res.send({
        status: false,
        message: "Error al obtener numero de asiento original",
      });
    }
    nro_asiento_original = result[0]["nro_asiento"];
  } catch (error) {
    const { body } = handleError(error, tabla, acciones.get);
    return res.send(body);
  }
  try {
    // Frena antes de invertir un asiento compartido o de usar un número ya existente
    if (nro_asiento_original) await verificarAsientoNoCompartido(nro_asiento_original);
    ({ NroAsiento_nuevo, NroAsientoSecundario_nuevo } = await obtenerNumerosContraAsiento());
  } catch (error) {
    console.log(error);
    return res.send({
      status: false,
      message: error.message || "Error al obtener número de asiento",
    });
  }
  if (tabla === "costos_ingresos") {
    try {
      await asegurarEstructuraMultas();
    } catch (error) {
      const { body } = handleError(error, "multas", acciones.get);
      return res.send(body);
    }
  }
  const fecha = getTodayDate();

  let transaction_pa7_giama_renting = await pa7_giama_renting.transaction();
  try {
    const nro_comprobante = padWithZeros(`${NroAsiento_nuevo}`, 13);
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
    AsientoSecundario
  )
  SELECT
    :fecha AS Fecha,
    :NroAsiento_nuevo AS NroAsiento,
    Cuenta,
    CASE WHEN DH = 'D' THEN 'H' ELSE 'D' END AS DH,
    Importe,
    CONCAT('Anulación de asiento ${nro_asiento_original}') AS Concepto,
    'ASD' AS TipoComprobante,
    :nro_comprobante AS NroComprobante,
    :NroAsientoSecundario_nuevo AS AsientoSecundario
  FROM c_movimientos
  WHERE NroAsiento = :nro_asiento_original
  `,
      {
        type: QueryTypes.INSERT,
        replacements: {
          fecha,
          NroAsiento_nuevo,
          nro_comprobante,
          NroAsientoSecundario_nuevo,
          nro_asiento_original,
        },
        transaction: transaction_pa7_giama_renting,
      },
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
    NroComprobante
  )
  SELECT
    :fecha AS Fecha,
    :NroAsientoSecundario_nuevo AS NroAsiento,
    Cuenta,
    CASE WHEN DH = 'D' THEN 'H' ELSE 'D' END AS DH,
    Importe,
    CONCAT('Anulación de asiento original ${nro_asiento_original}') AS Concepto,
    'ASD' AS TipoComprobante,
    :nro_comprobante AS NroComprobante
  FROM c_movimientos
  WHERE NroAsiento = :nro_asiento_original
  `,
      {
        type: QueryTypes.INSERT,
        replacements: {
          fecha,
          NroAsientoSecundario_nuevo,
          nro_comprobante,
          nro_asiento_original,
        },
        transaction: transaction_pa7_giama_renting,
      },
    );
    if (tabla === "alquileres" && nro_asiento_original) {
      await giama_renting.query(
        `UPDATE alquileres SET anulado = 1, fecha_anulacion = ? WHERE nro_asiento = ?`,
        {
          type: QueryTypes.UPDATE,
          replacements: [fecha, nro_asiento_original],
        },
      );
    } else {
      await giama_renting.query(
        `UPDATE ${tabla} SET ${campo} = 1, ${campo_fecha_anulacion} = ? WHERE id = ?`,
        {
          type: QueryTypes.UPDATE,
          replacements: [fecha, id_registro],
        },
      );
    }
    // Si la deuda era una multa importada, se habilita su reprocesamiento
    if (tabla === "costos_ingresos") {
      await liberarMultaDeCostoIngreso(id_registro);
    }
    await registrarAnulacion({
      tipo: "deuda",
      id_registro,
      nro_asiento_anulacion: NroAsiento_nuevo,
      motivo,
      req,
    });
    await transaction_pa7_giama_renting.commit();
    return res.send({
      status: true,
      message: "Comprobante anulado correctamente",
    });
  } catch (error) {
    console.log(error);
    await transaction_pa7_giama_renting.rollback();
    return res.send({
      status: false,
      message: "Error al anular el comprobante",
    });
  }
};

export const postDevolucionGarantia = async (req, res) => {
  const {
    id_cliente,
    fecha,
    importe,
    observacion,
    usuario_alta_registro,
    id_contrato,
  } = req.body;

  let transaction_giama_renting;

  try {
    const clienteResult = await giama_renting.query(
      `SELECT id FROM clientes WHERE id = ?`,
      { replacements: [id_cliente], type: QueryTypes.SELECT }
    );

    if (!clienteResult || !clienteResult.length) {
      return res.send({
        status: false,
        message: `No se encontró el cliente en Renting. ID recibido: ${id_cliente}`,
      });
    }

    const [contrato] = await giama_renting.query(
      "SELECT id, deposito_garantia, garantia_devuelta, id_vehiculo FROM contratos_alquiler WHERE id = ? AND id_cliente = ?",
      { replacements: [id_contrato, id_cliente], type: QueryTypes.SELECT }
    );

    if (!contrato) {
      return res.send({
        status: false,
        message: "No se encontró el contrato de la garantía original.",
      });
    }

    const depositoTotal = Number(contrato.deposito_garantia) || 0;
    const devueltoHastaAhora = Number(contrato.garantia_devuelta) || 0;
    const montoADevolver = Number(importe) || 0;

    if (montoADevolver <= 0) {
      return res.send({
        status: false,
        message: "El importe a devolver debe ser mayor a 0.",
      });
    }

    if (devueltoHastaAhora + montoADevolver > depositoTotal + 0.001) {
      return res.send({
        status: false,
        message: `No puede devolver más del total de la garantía. Saldo restante: $${(depositoTotal - devueltoHastaAhora).toFixed(2)}`,
      });
    }

    const fechaRegistro = fecha || getTodayDate();
    transaction_giama_renting = await giama_renting.transaction();

    // Registro visual en devoluciones_garantia (sin OP, sin asiento en PA6 y sin impacto en saldo)
    await giama_renting.query(
      `INSERT INTO devoluciones_garantia (id_contrato, id_cliente, id_vehiculo, fecha, importe, observacion, usuario_alta)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      {
        replacements: [
          id_contrato,
          id_cliente,
          contrato.id_vehiculo || null,
          fechaRegistro,
          montoADevolver,
          observacion ? observacion.trim() : "",
          usuario_alta_registro || "Sistema",
        ],
        type: QueryTypes.INSERT,
        transaction: transaction_giama_renting,
      }
    );

    await giama_renting.query(
      "UPDATE contratos_alquiler SET garantia_devuelta = IFNULL(garantia_devuelta, 0) + ? WHERE id = ?",
      {
        replacements: [montoADevolver, id_contrato],
        type: QueryTypes.UPDATE,
        transaction: transaction_giama_renting,
      }
    );

    await transaction_giama_renting.commit();

    return res.send({
      status: true,
      message: "Devolución de garantía registrada correctamente (solo informativo, sin impacto en saldo ni PA6).",
    });
  } catch (error) {
    console.log(error);
    if (transaction_giama_renting) await transaction_giama_renting.rollback();
    return res.send({
      status: false,
      message: `Error al registrar la devolución de garantía: ${error.message}`,
    });
  }
};

export const anulacionDevolucionGarantia = async (req, res) => {
  const { id_registro, motivo } = req.body;
  if (!id_registro) {
    return res.send({
      status: false,
      message: "Falta el identificador de la devolución",
    });
  }
  if (!motivo || !motivo.trim()) {
    return res.send({
      status: false,
      message: "Debe ingresar un motivo para la anulación",
    });
  }

  let transaction_giama_renting;
  try {
    transaction_giama_renting = await giama_renting.transaction();

    const [devolucion] = await giama_renting.query(
      "SELECT id, id_contrato, importe, anulado, observacion FROM devoluciones_garantia WHERE id = ?",
      {
        replacements: [id_registro],
        type: QueryTypes.SELECT,
        transaction: transaction_giama_renting,
      }
    );

    if (!devolucion) {
      await transaction_giama_renting.rollback();
      return res.send({
        status: false,
        message: "No se encontró el registro de devolución de garantía",
      });
    }

    if (Number(devolucion.anulado) === 1) {
      await transaction_giama_renting.rollback();
      return res.send({
        status: false,
        message: "Esta devolución de garantía ya fue anulada",
      });
    }

    const fechaHoy = getTodayDate();
    const monto = Number(devolucion.importe) || 0;

    await giama_renting.query(
      "UPDATE devoluciones_garantia SET anulado = 1, fecha_anulacion = ?, motivo_anulacion = ? WHERE id = ?",
      {
        replacements: [fechaHoy, motivo.trim(), id_registro],
        type: QueryTypes.UPDATE,
        transaction: transaction_giama_renting,
      }
    );

    await giama_renting.query(
      "UPDATE contratos_alquiler SET garantia_devuelta = GREATEST(0, IFNULL(garantia_devuelta, 0) - ?) WHERE id = ?",
      {
        replacements: [monto, devolucion.id_contrato],
        type: QueryTypes.UPDATE,
        transaction: transaction_giama_renting,
      }
    );

    await registrarAnulacion({
      tipo: "devolucion_garantia",
      id_registro,
      nro_asiento_anulacion: null,
      concepto: `Devolución de Garantía (Informativo) - $${monto.toFixed(2)}${devolucion.observacion ? " - " + devolucion.observacion : ""}`,
      motivo: motivo.trim(),
      req,
      transaction: transaction_giama_renting,
    });

    await transaction_giama_renting.commit();

    return res.send({
      status: true,
      message: "Devolución de garantía anulada correctamente",
    });
  } catch (error) {
    console.log(error);
    if (transaction_giama_renting) await transaction_giama_renting.rollback();
    return res.send({
      status: false,
      message: `Error al anular la devolución de garantía: ${error.message}`,
    });
  }
};

export const postDevolucionSaldo = async (req, res) => {
  const {
    id_cliente,
    fecha,
    importe,
    nro_op_pa6,
    observacion,
    usuario_alta_registro,
  } = req.body;

  if (!id_cliente) {
    return res.send({
      status: false,
      message: "Falta el identificador del cliente.",
    });
  }

  const montoADevolver = Number(importe);
  if (!Number.isFinite(montoADevolver) || montoADevolver <= 0) {
    return res.send({
      status: false,
      message: "El importe a devolver debe ser mayor a 0.",
    });
  }

  let transaction_giama_renting;

  try {
    const clienteResult = await giama_renting.query(
      `SELECT id FROM clientes WHERE id = ?`,
      { replacements: [id_cliente], type: QueryTypes.SELECT }
    );

    if (!clienteResult || !clienteResult.length) {
      return res.send({
        status: false,
        message: `No se encontró el cliente en Renting. ID recibido: ${id_cliente}`,
      });
    }

    const fechaRegistro = fecha || getTodayDate();
    const nroOpLimpio =
      nro_op_pa6 && String(nro_op_pa6).trim()
        ? String(nro_op_pa6).trim().slice(0, 50)
        : null;
    const obsLimpia = observacion ? String(observacion).trim() : "";
    const usuarioAlta = req.user?.user || usuario_alta_registro || "Sistema";

    transaction_giama_renting = await giama_renting.transaction();

    // Registro exclusivo en Renting (sin impacto contable ni OP en PA6; entra en el Debe)
    await giama_renting.query(
      `INSERT INTO devoluciones_saldo (id_cliente, fecha, importe, nro_op_pa6, observacion, usuario_alta)
       VALUES (?, ?, ?, ?, ?, ?)`,
      {
        replacements: [
          id_cliente,
          fechaRegistro,
          montoADevolver,
          nroOpLimpio,
          obsLimpia,
          usuarioAlta,
        ],
        type: QueryTypes.INSERT,
        transaction: transaction_giama_renting,
      }
    );

    await transaction_giama_renting.commit();

    return res.send({
      status: true,
      message: "Devolución de excedente registrada correctamente (sin impacto contable en PA6).",
    });
  } catch (error) {
    console.log(error);
    if (transaction_giama_renting) await transaction_giama_renting.rollback();
    return res.send({
      status: false,
      message: `Error al registrar la devolución de excedente: ${error.message}`,
    });
  }
};

export const anulacionDevolucionSaldo = async (req, res) => {
  const { id_registro, motivo } = req.body;
  if (!id_registro) {
    return res.send({
      status: false,
      message: "Falta el identificador de la devolución",
    });
  }
  if (!motivo || !motivo.trim()) {
    return res.send({
      status: false,
      message: "Debe ingresar un motivo para la anulación",
    });
  }

  let transaction_giama_renting;
  try {
    transaction_giama_renting = await giama_renting.transaction();

    const [devolucion] = await giama_renting.query(
      "SELECT id, id_cliente, importe, nro_op_pa6, observacion, anulado FROM devoluciones_saldo WHERE id = ?",
      {
        replacements: [id_registro],
        type: QueryTypes.SELECT,
        transaction: transaction_giama_renting,
      }
    );

    if (!devolucion) {
      await transaction_giama_renting.rollback();
      return res.send({
        status: false,
        message: "No se encontró el registro de devolución de excedente",
      });
    }

    if (Number(devolucion.anulado) === 1) {
      await transaction_giama_renting.rollback();
      return res.send({
        status: false,
        message: "Esta devolución de excedente ya fue anulada",
      });
    }

    const fechaHoy = getTodayDate();
    const monto = Number(devolucion.importe) || 0;

    await giama_renting.query(
      "UPDATE devoluciones_saldo SET anulado = 1, fecha_anulacion = ?, motivo_anulacion = ? WHERE id = ?",
      {
        replacements: [fechaHoy, motivo.trim(), id_registro],
        type: QueryTypes.UPDATE,
        transaction: transaction_giama_renting,
      }
    );

    await registrarAnulacion({
      tipo: "devolucion_saldo",
      id_registro,
      nro_asiento_anulacion: null,
      concepto: `Devolución excedente - $${monto.toFixed(2)}${devolucion.nro_op_pa6 ? " (Orden de Pago " + devolucion.nro_op_pa6 + ")" : ""}${devolucion.observacion ? " - " + devolucion.observacion : ""}`,
      motivo: motivo.trim(),
      req,
      transaction: transaction_giama_renting,
    });

    await transaction_giama_renting.commit();

    return res.send({
      status: true,
      message: "Devolución de excedente anulada correctamente",
    });
  } catch (error) {
    console.log(error);
    if (transaction_giama_renting) await transaction_giama_renting.rollback();
    return res.send({
      status: false,
      message: `Error al anular la devolución de excedente: ${error.message}`,
    });
  }
};

export const getDevolucionesSaldo = async (req, res) => {
  try {
    const resultado = await giama_renting.query(
      `SELECT
         ds.id,
         ds.id_cliente,
         c.nro_documento AS cuit_cliente,
         COALESCE(
           NULLIF(TRIM(CONCAT(IFNULL(c.nombre, ''), ' ', IFNULL(c.apellido, ''))), ''),
           c.razon_social,
           CONCAT('Cliente #', ds.id_cliente)
         ) AS nombre_cliente,
         ds.fecha,
         ds.importe,
         ds.nro_op_pa6,
         ds.observacion,
         ds.usuario_alta,
         ds.anulado,
         ds.fecha_anulacion,
         ds.motivo_anulacion,
         ds.created_at
       FROM devoluciones_saldo ds
       LEFT JOIN clientes c ON c.id = ds.id_cliente
       ORDER BY ds.fecha DESC, ds.id DESC`,
      { type: QueryTypes.SELECT }
    );
    return res.send(resultado);
  } catch (error) {
    const { body } = handleError(error, "devoluciones de excedente", acciones.get);
    return res.send(body);
  }
};

export const exportarCtacteCliente = async (req, res) => {
  const { id_cliente } = req.body;
  try {
    const clienteResult = await giama_renting.query(
      `SELECT nombre, apellido, razon_social FROM clientes WHERE id = ?`,
      { replacements: [id_cliente], type: QueryTypes.SELECT }
    );
    let nombreCliente = "Cliente Desconocido";
    if (clienteResult.length > 0) {
      const c = clienteResult[0];
      nombreCliente = c.nombre ? `${c.nombre} ${c.apellido}` : c.razon_social;
    }

    const resultado = await giama_renting.query(
      `SELECT
    m.fecha,
    m.concepto,
    m.nro_comprobante,
    m.debe,
    m.haber,
    @saldo := @saldo + CASE WHEN m.tipo = 5 THEN 0 ELSE IFNULL(m.debe, 0) - IFNULL(m.haber, 0) END AS saldo,
    m.tipo,
    m.id_registro,
    m.garantia_devuelta
FROM (
    /* PAGOS */
    SELECT
        pc.fecha AS fecha,
        CONCAT(
            CASE 
                WHEN pc.observacion IS NOT NULL AND pc.observacion <> ''
                THEN CONCAT(' ', pc.observacion)
                ELSE ''
            END
        ) AS concepto,
        pc.nro_recibo AS nro_comprobante,
        NULL AS debe,
        pc.importe_cobro AS haber,
        4 AS tipo,
        pc.id AS id_registro,
        NULL AS garantia_devuelta
    FROM pagos_clientes pc
    INNER JOIN formas_cobro fc 
        ON fc.id = pc.id_forma_cobro
    LEFT JOIN recibos ON pc.nro_recibo = recibos.id
    WHERE pc.id_cliente = ? AND IFNULL(recibos.anulado, 0) = 0

    UNION ALL

    /* ALQUILERES */
    SELECT
        a.fecha_alquiler AS fecha,
        CONCAT(
            'Alquiler - ',
            v.dominio,
            ' - ',
            DATE_FORMAT(a.fecha_desde, '%d/%m/%Y'),
            ' al ',
            DATE_FORMAT(a.fecha_hasta, '%d/%m/%Y')
        ) AS concepto,
        f.numerofacturaemitida AS nro_comprobante,
        a.importe_total AS debe,
        NULL AS haber,
        1 AS tipo,
        a.id AS id_registro,
        NULL AS garantia_devuelta
    FROM alquileres a
    INNER JOIN vehiculos v 
        ON v.id = a.id_vehiculo
    LEFT JOIN pa7_giama_renting.facturas f 
        ON f.id = a.id_factura_pa6
    LEFT JOIN recibos ON a.nro_recibo = recibos.id
    WHERE a.id_cliente = ? AND IFNULL(recibos.anulado, 0) = 0 AND a.anulado = 0

    UNION ALL

    /* DEPOSITO */
    SELECT
        ca.fecha_contrato AS fecha,
        CONCAT(
            'Deposito gtia - ',
            v.dominio
        ) AS concepto,
        NULL AS nro_comprobante,
        ca.deposito_garantia AS debe,
        NULL AS haber,
        2 AS tipo,
        ca.id AS id_registro,
        ca.garantia_devuelta AS garantia_devuelta
    FROM contratos_alquiler ca
    INNER JOIN vehiculos v 
        ON v.id = ca.id_vehiculo
    LEFT JOIN recibos ON ca.nro_recibo = recibos.id
    WHERE ca.id_cliente = ?
      AND ca.deposito_garantia > 0
      AND IFNULL(recibos.anulado, 0) = 0
      AND ca.anulado_deposito = 0

    UNION ALL

    /* COSTOS / INGRESOS */
    SELECT
        ci.fecha AS fecha,
        CONCAT(
            cc.nombre,
            CASE 
                WHEN ci.observacion IS NOT NULL AND ci.observacion <> ''
                THEN CONCAT(' ', ci.observacion)
                ELSE ''
            END
        ) AS concepto,
        f.numerofacturaemitida AS nro_comprobante,
        ci.importe_total AS debe,
        NULL AS haber,
        3 AS tipo,
        ci.id AS id_registro,
        NULL AS garantia_devuelta
    FROM costos_ingresos ci
    INNER JOIN conceptos_costos cc 
        ON cc.id = ci.id_concepto
    LEFT JOIN pa7_giama_renting.facturas f 
        ON f.id = ci.id_factura_pa6
    LEFT JOIN recibos ON ci.nro_recibo = recibos.id
    WHERE ci.id_cliente = ? AND IFNULL(recibos.anulado, 0) = 0 AND ci.anulado = 0

    UNION ALL

    /* DEVOLUCIONES DE GARANTÍA (SOLO VISUALIZACIÓN) */
    SELECT
        dg.fecha AS fecha,
        CONCAT(
            _utf8mb4'Devolución de Garantía (Informativo)',
            IF(v.dominio IS NOT NULL AND v.dominio <> '', CONCAT(_utf8mb4' - Dominio: ', CONVERT(v.dominio USING utf8mb4)), _utf8mb4''),
            IF(dg.observacion IS NOT NULL AND dg.observacion <> '', CONCAT(_utf8mb4' - ', CONVERT(dg.observacion USING utf8mb4)), _utf8mb4'')
        ) AS concepto,
        NULL AS nro_comprobante,
        NULL AS debe,
        NULL AS haber,
        5 AS tipo,
        dg.id AS id_registro,
        dg.importe AS garantia_devuelta
    FROM devoluciones_garantia dg
    LEFT JOIN vehiculos v ON v.id = dg.id_vehiculo
    WHERE dg.id_cliente = ? AND dg.anulado = 0

    UNION ALL

    /* DEVOLUCIONES DE SALDO A FAVOR / EXCEDENTE (SIN IMPACTO EN PA6 - ENTRA AL DEBE) */
    SELECT
        ds.fecha AS fecha,
        _utf8mb4'Devolución excedente' AS concepto,
        IF(ds.nro_op_pa6 IS NOT NULL AND ds.nro_op_pa6 <> '', CONCAT(_utf8mb4'Orden de Pago ', CONVERT(ds.nro_op_pa6 USING utf8mb4)), NULL) AS nro_comprobante,
        ds.importe AS debe,
        NULL AS haber,
        6 AS tipo,
        ds.id AS id_registro,
        NULL AS garantia_devuelta
    FROM devoluciones_saldo ds
    WHERE ds.id_cliente = ? AND ds.anulado = 0

) m
CROSS JOIN (SELECT @saldo := 0) vars
ORDER BY m.fecha, m.tipo;`,
      {
        replacements: [id_cliente, id_cliente, id_cliente, id_cliente, id_cliente, id_cliente],
        type: QueryTypes.SELECT,
      }
    );

    let lastSaldo = 0;
    const formattedData = resultado.map(item => {
      lastSaldo = item.saldo ? Number(item.saldo) : 0;
      return {
        Fecha: item.fecha ? (item.fecha.split('-')[2] + '/' + item.fecha.split('-')[1] + '/' + item.fecha.split('-')[0]) : '',
        Concepto: item.concepto || '',
        'Nro. Comprobante': item.nro_comprobante || '',
        Debe: item.debe ? Number(item.debe) : '',
        Haber: item.haber ? Number(item.haber) : '',
        'Garantía Dev.': item.garantia_devuelta ? Number(item.garantia_devuelta) : '',
        Saldo: lastSaldo
      };
    });

    formattedData.push({
      Fecha: 'Total',
      Concepto: '',
      'Nro. Comprobante': '',
      Debe: '',
      Haber: '',
      'Garantía Dev.': '',
      Saldo: lastSaldo
    });

    const worksheet = xlsx.utils.json_to_sheet(formattedData);

    const objectMaxLength = [];
    formattedData.forEach((row) => {
      Object.entries(row).forEach(([key, value], idx) => {
        let columnValue = value ? value.toString().length : 0;
        let headerValue = key.length;
        let max = Math.max(columnValue, headerValue);
        objectMaxLength[idx] = max > (objectMaxLength[idx] || 0) ? max : objectMaxLength[idx];
      });
    });
    objectMaxLength[0] = Math.max(objectMaxLength[0] || 0, 10); // Minimum width for Fecha
    worksheet['!cols'] = objectMaxLength.map(w => ({ width: w + 2 }));

    const workbook = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(workbook, worksheet, "Cuenta Corriente");

    const buffer = xlsx.write(workbook, { type: "buffer", bookType: "xlsx" });

    const dateStr = new Date().toLocaleDateString('es-AR').replace(/\//g, '-');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
    res.setHeader('Content-Disposition', `attachment; filename="CtaCte_${nombreCliente.replace(/\s+/g, '_')}_${dateStr}.xlsx"`);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buffer);
  } catch (error) {
    console.log(error);
    return res.status(500).send({ status: false, message: 'Ocurrió un error al exportar', error });
  }
};
