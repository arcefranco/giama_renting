import { QueryTypes } from "sequelize";
import { giama_renting, pa7_giama_renting } from "../../helpers/connection.js";
import { getTodayDate, getYesterdayDate } from "../../helpers/getTodayDate.js";
import { handleError, acciones } from "../../helpers/handleError.js";

export const postSucursal = async (req, res) => {
  const { nombre } = req.body;
  if (!nombre)
    return res.send({
      status: false,
      message: "El campo nombre es obligatorio",
    });
  try {
    await giama_renting.query("INSERT INTO sucursales (nombre) VALUES (?)", {
      type: QueryTypes.INSERT,
      replacements: [nombre],
    });
    return res.send({
      status: true,
      message: "La sucursal ha sido creada con éxito",
    });
  } catch (error) {
    const { body } = handleError(error, "Sucursal", acciones.post);
    return res.send(body);
  }
};

export const updateSucursal = async (req, res) => {
  const { nombre, id } = req.body;
  try {
    await giama_renting.query("UPDATE sucursales SET nombre = ? WHERE id = ?", {
      type: QueryTypes.UPDATE,
      replacements: [nombre, id],
    });
    return res.send({
      status: true,
      message: "La sucursal ha sido actualizada con éxito",
    });
  } catch (error) {
    const { body } = handleError(error, "Sucursal", acciones.update);
    return res.send(body);
  }
};

export const deleteSucursal = async (req, res) => {
  const { id } = req.body;
  try {
    await giama_renting.query("DELETE FROM sucursales WHERE id = ?", {
      type: QueryTypes.DELETE,
      replacements: [id],
    });
    return res.send({
      status: true,
      message: "La sucursal ha eliminada sido con éxito",
    });
  } catch (error) {
    const { body } = handleError(error, "Sucursal", acciones.update);
    return res.send(body);
  }
};

export const getSucursalById = async (req, res) => {
  const { id } = req.body;
  try {
    const result = await giama_renting.query(
      "SELECT * FROM sucursales WHERE id = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id],
      }
    );
    return res.send(result);
  } catch (error) {
    const { body } = handleError(error, "Sucursal", acciones.get);
    return res.send(body);
  }
};

export const postProveedorGPS = async (req, res) => {
  const { nombre } = req.body;
  try {
    await giama_renting.query(
      "INSERT INTO proveedores_gps (nombre) VALUES (?)",
      {
        type: QueryTypes.INSERT,
        replacements: [nombre],
      }
    );
    return res.send({
      status: true,
      message: "El proveedor GPS ha sido creado con éxito",
    });
  } catch (error) {
    const { body } = handleError(error, "Sucursal", acciones.post);
    return res.send(body);
  }
};

export const updateProveedorGPS = async (req, res) => {
  const { nombre, id } = req.body;
  try {
    await giama_renting.query(
      "UPDATE proveedores_gps SET nombre = ? WHERE id = ?",
      {
        type: QueryTypes.UPDATE,
        replacements: [nombre, id],
      }
    );
    return res.send({
      status: true,
      message: "El proveedor GPS ha sido actualizado con éxito",
    });
  } catch (error) {
    const { body } = handleError(error, "Sucursal", acciones.update);
    return res.send(body);
  }
};

export const deleteProveedorGPS = async (req, res) => {
  const { id } = req.body;
  try {
    await giama_renting.query("DELETE FROM proveedores_gps WHERE id = ?", {
      type: QueryTypes.DELETE,
      replacements: [id],
    });
    return res.send({
      status: true,
      message: "El proveedor GPS ha eliminado sido con éxito",
    });
  } catch (error) {
    const { body } = handleError(error, "Sucursal", acciones.update);
    return res.send(body);
  }
};

export const getProveedorGPSById = async (req, res) => {
  const { id } = req.body;
  try {
    const result = await giama_renting.query(
      "SELECT * FROM proveedores_gps WHERE id = ?",
      {
        type: QueryTypes.SELECT,
        replacements: [id],
      }
    );
    return res.send(result);
  } catch (error) {
    const { body } = handleError(error, "Proveedor GPS", acciones.get);
    return res.send(body);
  }
};

export const getModelosVehiculos = async (req, res) => {
  try {
    const resultado = await giama_renting.query(
      `SELECT 
    m.id AS id_modelo,
    p.id AS id_precio,
    m.nombre AS nombre_modelo,
    p.precio,
    p.vigencia_desde,
    p.vigencia_hasta
    FROM modelos m
    INNER JOIN precios_modelos p ON m.id = p.modelo  
    AND p.vigencia_hasta IS NULL;`,
      {
        type: QueryTypes.SELECT,
      }
    );
    return res.send(resultado);
  } catch (error) {
    const { body } = handleError(error, "Modelos", acciones.get);
    return res.send(body);
  }
};

export const getModeloById = async (req, res) => {
  const { id } = req.body;
  if (!id)
    return res.send({ status: false, message: "Debe especificar un modelo" });
  try {
    const result = await giama_renting.query(
      `SELECT 
    m.id AS id_modelo,
    p.id AS id_precio,
    m.nombre AS nombre_modelo,
    p.precio,
    p.vigencia_desde,
    p.vigencia_hasta
      FROM modelos m
      INNER JOIN precios_modelos p 
      ON m.id = p.modelo  
      AND p.vigencia_hasta IS NULL
      WHERE m.id = ?`,
      {
        type: QueryTypes.SELECT,
        replacements: [id],
      }
    );
    return res.send(result);
  } catch (error) {
    const { body } = handleError(error, "Modelo", acciones.get);
    return res.send(body);
  }
};

export const postModelo = async (req, res) => {
  const { nombre, precio } = req.body;
  let transaction = await giama_renting.transaction();
  let insertedId;
  try {
    const result = await giama_renting.query(
      "INSERT INTO modelos (nombre) VALUES (?)",
      {
        type: QueryTypes.INSERT,
        replacements: [nombre],
        transaction: transaction,
      }
    );
    insertedId = result[0]; //id del modelo creado

    await giama_renting.query(
      "INSERT INTO precios_modelos (modelo, vigencia_desde, precio) VALUES (?,?,?)",
      {
        type: QueryTypes.INSERT,
        replacements: [insertedId, getTodayDate(), precio],
        transaction: transaction,
      }
    );
    transaction.commit();
    return res.send({
      status: true,
      message: "El modelo ha sido creado con éxito",
    });
  } catch (error) {
    const { body } = handleError(error, "Modelo", acciones.post);
    return res.send(body);
  }
};

export const updateModelo = async (req, res) => {
  const { nombre, id_modelo, precio } = req.body;
  console.log(req.body);
  let transaction = await giama_renting.transaction();
  let precio_anterior;
  try {
    const result = await giama_renting.query(
      "SELECT precio FROM precios_modelos WHERE modelo = ? AND vigencia_hasta IS NULL",
      {
        replacements: [id_modelo],
        type: QueryTypes.SELECT,
        transaction: transaction,
      }
    );
    precio_anterior = result[0]["precio"];
  } catch (error) {
    const { body } = handleError(error, "Precio anterior", acciones.get);
    return res.send(body);
  }
  try {
    await giama_renting.query("UPDATE modelos SET nombre = ? WHERE id = ?", {
      type: QueryTypes.UPDATE,
      replacements: [nombre, id_modelo],
      transaction: transaction,
    });
    if (precio !== precio_anterior) {
      await giama_renting.query(
        "UPDATE precios_modelos SET vigencia_hasta = ?  WHERE modelo = ?",
        {
          type: QueryTypes.UPDATE,
          replacements: [getYesterdayDate(), id_modelo],
          transaction: transaction,
        }
      );
      await giama_renting.query(
        "INSERT INTO precios_modelos (modelo, vigencia_desde, precio) VALUES (?,?,?)",
        {
          type: QueryTypes.INSERT,
          replacements: [id_modelo, getTodayDate(), precio],
          transaction: transaction,
        }
      );
    }
    transaction.commit();
    return res.send({
      status: true,
      message: "El modelo ha sido actualizado con éxito",
    });
  } catch (error) {
    const { body } = handleError(error, "Sucursal", acciones.update);
    return res.send(body);
  }
};

export const deleteModelo = async (req, res) => {
  const { id } = req.body;
  try {
    await giama_renting.query("DELETE FROM modelos WHERE id = ?", {
      type: QueryTypes.DELETE,
      replacements: [id],
    });
    return res.send({
      status: true,
      message: "El modelo ha sido eliminado con éxito",
    });
  } catch (error) {
    const { body } = handleError(error, "Sucursal", acciones.update);
    return res.send(body);
  }
};

export const getProveedoresVehiculoParam = async (req, res) => {
  try {
    const habilitados = await giama_renting.query(
      "SELECT id, codigo_proveedor FROM proveedores_vehiculos ORDER BY codigo_proveedor ASC",
      { type: QueryTypes.SELECT }
    );
    const codigos = habilitados
      .map((r) => Number(r.codigo_proveedor))
      .filter((c) => Number.isInteger(c) && c > 0);

    const tiposResponsable = await pa7_giama_renting.query(
      "SELECT Codigo, Descripcion FROM c_tiporesponsable ORDER BY Codigo ASC",
      { type: QueryTypes.SELECT }
    );

    if (!codigos.length) {
      return res.send({ status: true, data: [], tiposResponsable });
    }

    const proveedores = await pa7_giama_renting.query(
      `SELECT p.Codigo, p.RazonSocial, p.Cuit, p.Domicilio, p.Localidad, p.CodPostal, p.TipoResponsable,
              tr.Descripcion AS TipoResponsableDesc
       FROM c_proveedores p
       LEFT JOIN c_tiporesponsable tr ON tr.Codigo = p.TipoResponsable
       WHERE p.Codigo IN (?)
       ORDER BY p.RazonSocial ASC`,
      {
        replacements: [codigos],
        type: QueryTypes.SELECT,
      }
    );

    return res.send({ status: true, data: proveedores, tiposResponsable });
  } catch (error) {
    const { body } = handleError(error, "Proveedores de vehículos", acciones.get);
    return res.send(body);
  }
};

export const postProveedorVehiculo = async (req, res) => {
  const {
    nuevo,
    codigo_proveedor,
    RazonSocial,
    Cuit,
    TipoResponsable,
    Domicilio,
    Localidad,
    CodPostal,
    Telefonos,
    NroInscripcionIIBB,
    AdmiteCircuitoComplementario,
  } = req.body;

  try {
    let codigoFinal = Number(codigo_proveedor);

    if (nuevo) {
      const razonLimpia = String(RazonSocial || "").trim();
      const cuitLimpio = String(Cuit || "").trim();
      const tipoRespNum = Number(TipoResponsable);

      if (!razonLimpia || !cuitLimpio || !Number.isInteger(tipoRespNum) || tipoRespNum <= 0) {
        return res.send({
          status: false,
          message: "Debe completar Razón Social, CUIT y Tipo de Responsable",
        });
      }

      const existente = await pa7_giama_renting.query(
        "SELECT Codigo, RazonSocial FROM c_proveedores WHERE Cuit = ? LIMIT 1",
        { replacements: [cuitLimpio], type: QueryTypes.SELECT }
      );

      if (existente.length > 0) {
        return res.send({
          status: false,
          message: `Ya existe un proveedor con ese CUIT: ${existente[0].RazonSocial} (Código ${existente[0].Codigo})`,
        });
      }

      const [insertCodigo] = await pa7_giama_renting.query(
        `INSERT INTO c_proveedores (
          RazonSocial, Domicilio, Localidad, CodPostal, Telefonos,
          Cuit, TipoResponsable, AdmiteCircuitoComplementario, NroInscripcionIIBB
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        {
          replacements: [
            razonLimpia.slice(0, 60),
            String(Domicilio || "").trim().slice(0, 50),
            String(Localidad || "").trim().slice(0, 20),
            String(CodPostal || "").trim().slice(0, 8),
            String(Telefonos || "").trim().slice(0, 50),
            cuitLimpio.slice(0, 13),
            tipoRespNum,
            AdmiteCircuitoComplementario ? 1 : 0,
            String(NroInscripcionIIBB || "").trim().slice(0, 20),
          ],
          type: QueryTypes.INSERT,
        }
      );
      codigoFinal = Number(insertCodigo);
    } else {
      if (!Number.isInteger(codigoFinal) || codigoFinal <= 0) {
        return res.send({
          status: false,
          message: "Debe seleccionar un proveedor válido",
        });
      }

      const existeEnPa7 = await pa7_giama_renting.query(
        "SELECT Codigo FROM c_proveedores WHERE Codigo = ? LIMIT 1",
        { replacements: [codigoFinal], type: QueryTypes.SELECT }
      );
      if (!existeEnPa7.length) {
        return res.send({
          status: false,
          message: "El proveedor seleccionado no existe en PA7",
        });
      }
    }

    const yaHabilitado = await giama_renting.query(
      "SELECT id FROM proveedores_vehiculos WHERE codigo_proveedor = ? LIMIT 1",
      { replacements: [codigoFinal], type: QueryTypes.SELECT }
    );

    if (yaHabilitado.length > 0) {
      return res.send({
        status: false,
        message: "Ese proveedor ya está habilitado para vehículos",
      });
    }

    await giama_renting.query(
      "INSERT INTO proveedores_vehiculos (codigo_proveedor) VALUES (?)",
      { replacements: [codigoFinal], type: QueryTypes.INSERT }
    );

    return res.send({
      status: true,
      data: { codigo_proveedor: codigoFinal },
      message: nuevo
        ? "Proveedor creado en PA7 y habilitado para vehículos con éxito"
        : "Proveedor habilitado para vehículos con éxito",
    });
  } catch (error) {
    const { body } = handleError(error, "Proveedor de vehículo", acciones.post);
    return res.send(body);
  }
};

export const deleteProveedorVehiculo = async (req, res) => {
  const codigo = Number(req.body?.codigo_proveedor);
  if (!Number.isInteger(codigo) || codigo <= 0) {
    return res.send({
      status: false,
      message: "Código de proveedor inválido",
    });
  }

  try {
    await giama_renting.query(
      "DELETE FROM proveedores_vehiculos WHERE codigo_proveedor = ?",
      {
        replacements: [codigo],
        type: QueryTypes.DELETE,
      }
    );
    return res.send({
      status: true,
      message: "Proveedor quitado de la lista de vehículos con éxito",
    });
  } catch (error) {
    const { body } = handleError(error, "Proveedor de vehículo", acciones.delete);
    return res.send(body);
  }
};
