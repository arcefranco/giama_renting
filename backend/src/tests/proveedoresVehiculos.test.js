import { describe, it, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { giama_renting, pa7_giama_renting } from "../../helpers/connection.js";
import { getProveedoresVehiculo } from "../controllers/generalesController.js";
import {
  getProveedoresVehiculoParam,
  postProveedorVehiculo,
  deleteProveedorVehiculo,
} from "../controllers/parametrosController.js";

const createMockRes = () => {
  const res = {
    body: null,
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    send(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

describe("Proveedores de Vehículos (dinámico, sin hardcode)", () => {
  afterEach(() => {
    mock.restoreAll();
  });

  it("getProveedoresVehiculo lee códigos desde proveedores_vehiculos y consulta PA7", async () => {
    mock.method(giama_renting, "query", async () => [
      { codigo_proveedor: 11 },
      { codigo_proveedor: 111 },
    ]);
    let pa7Replacements = null;
    mock.method(pa7_giama_renting, "query", async (sql, opts) => {
      pa7Replacements = opts.replacements;
      return [
        { Codigo: 11, RazonSocial: "GIAMA SA", TipoResponsable: 1 },
        { Codigo: 111, RazonSocial: "DETROIT 1925 SA", TipoResponsable: 1 },
      ];
    });

    const res = createMockRes();
    await getProveedoresVehiculo({}, res);

    assert.deepEqual(pa7Replacements, [[11, 111]]);
    assert.equal(res.body.length, 2);
  });

  it("getProveedoresVehiculo devuelve [] si no hay códigos habilitados sin consultar PA7", async () => {
    mock.method(giama_renting, "query", async () => []);
    const pa7Spy = mock.method(pa7_giama_renting, "query", async () => {
      throw new Error("No debe consultar PA7 si no hay códigos");
    });

    const res = createMockRes();
    await getProveedoresVehiculo({}, res);

    assert.deepEqual(res.body, []);
    assert.equal(pa7Spy.mock.callCount(), 0);
  });

  it("postProveedorVehiculo habilita proveedor existente de PA7", async () => {
    mock.method(pa7_giama_renting, "query", async () => [{ Codigo: 214 }]);
    mock.method(giama_renting, "query", async (sql) => {
      if (sql.includes("SELECT id FROM proveedores_vehiculos")) return [];
      if (sql.includes("INSERT INTO proveedores_vehiculos")) return [6, 1];
      return [];
    });

    const res = createMockRes();
    await postProveedorVehiculo({ body: { codigo_proveedor: 214 } }, res);

    assert.equal(res.body.status, true);
    assert.deepEqual(res.body.data, { codigo_proveedor: 214 });
  });

  it("postProveedorVehiculo crea proveedor nuevo en c_proveedores y lo habilita", async () => {
    mock.method(pa7_giama_renting, "query", async (sql) => {
      if (sql.includes("SELECT Codigo, RazonSocial FROM c_proveedores")) return [];
      if (sql.includes("INSERT INTO c_proveedores")) return [350, 1];
      return [];
    });
    mock.method(giama_renting, "query", async (sql) => {
      if (sql.includes("SELECT id FROM proveedores_vehiculos")) return [];
      if (sql.includes("INSERT INTO proveedores_vehiculos")) return [7, 1];
      return [];
    });

    const res = createMockRes();
    await postProveedorVehiculo(
      {
        body: {
          nuevo: true,
          RazonSocial: "CONCESIONARIA NUEVA SA",
          Cuit: "30-12345678-9",
          TipoResponsable: 1,
          Localidad: "CABA",
        },
      },
      res
    );

    assert.equal(res.body.status, true);
    assert.deepEqual(res.body.data, { codigo_proveedor: 350 });
  });

  it("deleteProveedorVehiculo quita el código de proveedores_vehiculos sin tocar PA7", async () => {
    mock.method(giama_renting, "query", async () => [1]);
    const pa7Spy = mock.method(pa7_giama_renting, "query", async () => {
      throw new Error("No debe tocar PA7");
    });

    const res = createMockRes();
    await deleteProveedorVehiculo({ body: { codigo_proveedor: 111 } }, res);

    assert.equal(res.body.status, true);
    assert.equal(pa7Spy.mock.callCount(), 0);
  });

  it("getProveedoresVehiculoParam devuelve habilitados y tiposResponsable", async () => {
    mock.method(giama_renting, "query", async () => [{ id: 1, codigo_proveedor: 111 }]);
    mock.method(pa7_giama_renting, "query", async (sql) => {
      if (sql.includes("FROM c_tiporesponsable")) {
        return [{ Codigo: 1, Descripcion: "RESPONSABLE INSCRIPTO" }];
      }
      return [{ Codigo: 111, RazonSocial: "DETROIT 1925 SA", TipoResponsableDesc: "RESPONSABLE INSCRIPTO" }];
    });

    const res = createMockRes();
    await getProveedoresVehiculoParam({}, res);

    assert.equal(res.body.status, true);
    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.tiposResponsable.length, 1);
  });
});

