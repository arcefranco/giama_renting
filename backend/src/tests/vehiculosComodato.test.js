import { describe, it, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { giama_renting, pa7_giama_renting } from "../../helpers/connection.js";
import {
  insertVehiculo,
  updateVehiculo,
  getVehiculos,
  getVehiculosById,
  getCostoNetoVehiculo,
  getAmortizacion,
  getFichas,
  calcularProximoNroComodato,
  getProximoNroContratoComodato,
  getConcesionarios,
  postConcesionario,
  toggleBloqueoConcesionario,
  deleteConcesionario,
} from "../controllers/vehiculosController.js";
import { authorizeAdmin } from "../middlewares/roles.js";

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

const createMockTx = () => {
  let committed = false;
  let rolledBack = false;
  return {
    get committed() {
      return committed;
    },
    get rolledBack() {
      return rolledBack;
    },
    async commit() {
      committed = true;
    },
    async rollback() {
      rolledBack = true;
    },
  };
};

describe("Vehículos en Comodato — Suite QA", () => {
  afterEach(() => {
    mock.restoreAll();
  });

  describe("1. insertVehiculo (COMODATO)", () => {
    it("inserta vehículo en comodato sin factura ni impacto en pa7_giama_renting", async () => {
      const tx = createMockTx();
      const queries = [];

      mock.method(giama_renting, "transaction", async () => tx);
      mock.method(giama_renting, "query", async (sql, options) => {
        queries.push({ sql, options });
        return [999, 1];
      });

      const pa7QuerySpy = mock.method(pa7_giama_renting, "query", async () => {
        throw new Error("NO debe consultar ni escribir en pa7_giama_renting");
      });
      const pa7TxSpy = mock.method(pa7_giama_renting, "transaction", async () => {
        throw new Error("NO debe abrir transacción en pa7_giama_renting");
      });

      const req = {
        body: {
          tipo_ingreso: "COMODATO",
          modelo: 12,
          sucursal: 1,
          concesionaria_comodato: 1,
          nro_contrato_comodato: 1,
          dominio: "ag123bc",
          estado_actual: "2",
          nro_chasis: "CHASIS123",
          nro_motor: "MOTOR123",
          kilometros: 1500,
          usuario: "gaston",
        },
        files: [],
      };

      const result = await insertVehiculo(req);

      assert.equal(result.status, true);
      assert.equal(result.id, 999);
      assert.equal(tx.committed, true);
      assert.equal(tx.rolledBack, false);
      assert.equal(pa7QuerySpy.mock.callCount(), 0);
      assert.equal(pa7TxSpy.mock.callCount(), 0);

      assert.equal(queries.length, 1);
      assert.ok(queries[0].sql.includes("INSERT INTO vehiculos"));
      const reps = queries[0].options.replacements;
      assert.equal(reps[0], 12); // modelo
      assert.equal(reps[2], 0); // precio_inicial
      assert.equal(reps[3], "AG123BC"); // dominio normalizado
      assert.equal(reps[9], 0); // meses_amortizacion
      assert.equal(reps[13], null); // nro_factura_compra
      assert.equal(reps[14], "COMODATO"); // tipo_ingreso
      assert.equal(reps[15], 1); // concesionaria_comodato (FK id)
      assert.equal(reps[16], 1); // nro_contrato_comodato
      assert.equal(reps[17], 2); // estado_actual
    });

    it("rechaza alta en comodato si falta concesionaria o nro_contrato_comodato", async () => {
      const pa7TxSpy = mock.method(pa7_giama_renting, "transaction", async () => {
        throw new Error("NO debe abrir transacción en pa7");
      });

      const result = await insertVehiculo({
        body: {
          tipo_ingreso: "COMODATO",
          modelo: 12,
          sucursal: 1,
          concesionaria_comodato: "",
          nro_contrato_comodato: "",
        },
        files: [],
      });

      assert.equal(result.status, false);
      assert.equal(pa7TxSpy.mock.callCount(), 0);
    });

    it("rechaza estado inicial de venta (11) en comodato", async () => {
      const result = await insertVehiculo({
        body: {
          tipo_ingreso: "COMODATO",
          modelo: 12,
          sucursal: 1,
          concesionaria_comodato: 2,
          nro_contrato_comodato: 2,
          estado_actual: "11",
        },
        files: [],
      });

      assert.equal(result.status, false);
      assert.match(result.message, /estado inicial/i);
    });
  });

  describe("2. updateVehiculo (resguardos COMODATO)", () => {
    const vehiculoComodatoDB = [
      {
        id: 500,
        tipo_ingreso: "COMODATO",
        concesionaria_comodato: 1,
        nro_contrato_comodato: 1,
        estado_actual: 2,
        fecha_venta: null,
        precio_venta: null,
        fecha_preparacion: null,
        fecha_inicio_amortizacion: null,
        meses_amortizacion: 0,
        nro_chasis: "CH1",
        nro_motor: "MO1",
        color: "Blanco",
        observaciones: "",
        dominio: "AG123BC",
        dominio_provisorio: null,
        kilometros_actuales: 1500,
        fecha_medicion_km: null,
        ubicacion: "Central",
        dispositivo_peaje: null,
        sucursal: 1,
        proveedor_gps: null,
        nro_serie_gps: null,
        calcomania: 0,
        gnc: 0,
        polarizado: 0,
        cubre_asiento: 0,
      },
    ];

    it("bloquea pasar un vehículo en comodato a Vendido Facturado (estado 11)", async () => {
      mock.method(giama_renting, "query", async () => vehiculoComodatoDB);
      const res = createMockRes();

      await updateVehiculo(
        {
          body: { id: 500, estado: 11, facturaVentaData: { importe_neto: 10000 } },
          user: { roles: "1" },
        },
        res
      );

      assert.equal(res.body.status, false);
      assert.match(res.body.message, /comodato/i);
    });

    it("bloquea cargar fecha_inicio_amortizacion o meses_amortizacion en comodato", async () => {
      mock.method(giama_renting, "query", async () => vehiculoComodatoDB);
      const res = createMockRes();

      await updateVehiculo(
        {
          body: { id: 500, fecha_inicio_amortizacion: "2026-12-17", estado: 2 },
          user: { roles: "1" },
        },
        res
      );

      assert.equal(res.body.status, false);
      assert.match(res.body.message, /no se amortiza/i);
    });

    it("marca activo = 0 al pasar a estado 12 (Devuelto comodato)", async () => {
      const txGiama = createMockTx();
      const txPa7 = createMockTx();
      let updateReplacements = null;

      mock.method(giama_renting, "transaction", async () => txGiama);
      mock.method(pa7_giama_renting, "transaction", async () => txPa7);
      mock.method(giama_renting, "query", async (sql, options) => {
        if (sql.includes("SELECT * FROM vehiculos")) return vehiculoComodatoDB;
        if (sql.includes("FROM estados_vehiculos")) return [{ nombre: "Devuelto comodato" }];
        if (sql.includes("UPDATE vehiculos SET")) {
          updateReplacements = options.replacements;
          return [1];
        }
        return [];
      });

      const res = createMockRes();
      await updateVehiculo(
        {
          body: {
            id: 500,
            estado: 12,
            concesionaria_comodato: 1,
            nro_contrato_comodato: 2,
            usuario: "gaston",
          },
          user: { roles: "1" },
        },
        res
      );

      assert.equal(res.body.status, true);
      assert.equal(txGiama.committed, true);
      assert.equal(updateReplacements.activo, 0);
      assert.equal(updateReplacements.meses_amortizacion, 0);
      assert.equal(updateReplacements.fechaDeAmortizacion, null);
      assert.equal(updateReplacements.nro_contrato_comodato, 2);
    });
  });

  describe("3. Costo Neto y Amortización en COMODATO", () => {
    it("getCostoNetoVehiculo devuelve 0 para comodato sin NaN", async () => {
      mock.method(giama_renting, "query", async () => [
        { id_vehiculo: 500, precio_inicial: 0, tipo_ingreso: "COMODATO", importe_neto: -5000 },
      ]);
      const res = createMockRes();
      await getCostoNetoVehiculo({ body: { id_vehiculo: 500 } }, res);
      assert.deepEqual(res.body, { costo_neto_total: 0 });
    });

    it("getAmortizacion devuelve 0 para comodato sin NaN ni Infinity", async () => {
      mock.method(giama_renting, "query", async () => [
        {
          id: 500,
          tipo_ingreso: "COMODATO",
          precio_inicial: 0,
          meses_amortizacion: 0,
          dias_diferencia: 30,
          dias_totales_amortizacion: 0,
          dias_transcurridos_amortizacion: 30,
          fecha_inicio_amortizacion: null,
          activable: 0,
          importe: 0,
        },
      ]);
      const res = createMockRes();
      await getAmortizacion({ body: { id_vehiculo: 500, mes: 12, anio: 2026 } }, res);
      assert.deepEqual(res.body, {
        amortizacion: 0,
        amortizacion_todos_movimientos: 0,
      });
    });
  });

  describe("4. Sugerencia automática de número de contrato comodato", () => {
    it("sugiere 1 cuando no hay contratos previos", () => {
      assert.equal(calcularProximoNroComodato([]), 1);
    });

    it("incrementa el mayor correlativo entero", () => {
      assert.equal(calcularProximoNroComodato([1, 9, 3]), 10);
      assert.equal(calcularProximoNroComodato([42]), 43);
    });

    it("endpoint getProximoNroContratoComodato consulta por concesionaria y devuelve proximo_nro entero", async () => {
      mock.method(giama_renting, "query", async () => [
        { nro_contrato_comodato: 4 },
      ]);
      const res = createMockRes();
      await getProximoNroContratoComodato(
        { query: { concesionaria: "1" } },
        res
      );
      assert.deepEqual(res.body, { status: true, proximo_nro: 5 });
    });

    it("devuelve 1 para una concesionaria sin contratos previos (sin mezclar con otras)", async () => {
      let callCount = 0;
      mock.method(giama_renting, "query", async () => {
        callCount += 1;
        return [];
      });
      const res = createMockRes();
      await getProximoNroContratoComodato(
        { query: { concesionaria: "2" } },
        res
      );
      assert.equal(callCount, 1);
      assert.deepEqual(res.body, { status: true, proximo_nro: 1 });
    });
  });

  describe("5. Catálogo de concesionarios", () => {
    it("getConcesionarios devuelve la lista ordenada con estado activo", async () => {
      mock.method(giama_renting, "query", async () => [
        { id: 1, nombre: "Giama Fiat", activo: 1 },
        { id: 2, nombre: "Giama Jeep", activo: 0 },
      ]);
      const res = createMockRes();
      await getConcesionarios({}, res);
      assert.deepEqual(res.body, [
        { id: 1, nombre: "Giama Fiat", activo: 1 },
        { id: 2, nombre: "Giama Jeep", activo: 0 },
      ]);
    });

    it("postConcesionario rechaza nombre vacío o duplicado y crea nuevo", async () => {
      const resVacio = createMockRes();
      await postConcesionario({ body: { nombre: "   " } }, resVacio);
      assert.equal(resVacio.body.status, false);

      mock.method(giama_renting, "query", async (sql) => {
        if (sql.includes("SELECT id, nombre FROM concesionarios")) {
          return [{ id: 1, nombre: "Giama Fiat" }];
        }
        return [1];
      });
      const resDup = createMockRes();
      await postConcesionario({ body: { nombre: "giama fiat" } }, resDup);
      assert.equal(resDup.body.status, false);

      mock.restoreAll();
      mock.method(giama_renting, "query", async (sql) => {
        if (sql.includes("SELECT id, nombre FROM concesionarios")) return [];
        if (sql.includes("INSERT INTO concesionarios")) return [3, 1];
        return [];
      });
      const resOk = createMockRes();
      await postConcesionario({ body: { nombre: "Giama Volkswagen" } }, resOk);
      assert.equal(resOk.body.status, true);
      assert.deepEqual(resOk.body.data, {
        id: 3,
        nombre: "Giama Volkswagen",
        activo: 1,
      });
    });

    it("toggleBloqueoConcesionario alterna activo 1 <-> 0", async () => {
      mock.method(giama_renting, "query", async (sql) => {
        if (sql.includes("SELECT id, nombre, activo")) {
          return [{ id: 1, nombre: "Giama Fiat", activo: 1 }];
        }
        return [1];
      });
      const res = createMockRes();
      await toggleBloqueoConcesionario({ params: { id: "1" } }, res);
      assert.equal(res.body.status, true);
      assert.deepEqual(res.body.data, { id: 1, activo: 0 });
    });

    it("deleteConcesionario impide borrar si tiene vehículos asociados y permite si no tiene", async () => {
      mock.method(giama_renting, "query", async (sql) => {
        if (sql.includes("SELECT id FROM concesionarios")) return [{ id: 1 }];
        if (sql.includes("COUNT(*)")) return [{ total: 2 }];
        return [];
      });
      const resBloq = createMockRes();
      await deleteConcesionario({ params: { id: "1" } }, resBloq);
      assert.equal(resBloq.body.status, false);
      assert.match(resBloq.body.message, /vehículos en comodato asociados/i);

      mock.restoreAll();
      mock.method(giama_renting, "query", async (sql) => {
        if (sql.includes("SELECT id FROM concesionarios")) return [{ id: 2 }];
        if (sql.includes("COUNT(*)")) return [{ total: 0 }];
        return [1];
      });
      const resOk = createMockRes();
      await deleteConcesionario({ params: { id: "2" } }, resOk);
      assert.equal(resOk.body.status, true);
    });

    it("authorizeAdmin permite rol 1 y bloquea otros roles", async () => {
      const mw = authorizeAdmin();
      let nextCalled = false;
      const resDeny = createMockRes();
      mw({ user: { roles: "2,4" } }, resDeny, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, false);
      assert.equal(resDeny.body.status, false);

      const resOk = createMockRes();
      mw({ user: { roles: "1" } }, resOk, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, true);
    });
  });

  describe("6. Edge cases críticos de transaccionalidad, permisos y reportes", () => {
    it("hace ROLLBACK en giama_renting si falla el INSERT en comodato y nunca toca PA7", async () => {
      const tx = createMockTx();
      mock.method(giama_renting, "transaction", async () => tx);
      mock.method(giama_renting, "query", async () => {
        throw new Error("Simulated FK error");
      });
      const pa7Spy = mock.method(pa7_giama_renting, "transaction", async () => {
        throw new Error("NO debe abrir transacción en pa7");
      });

      const result = await insertVehiculo({
        body: {
          tipo_ingreso: "COMODATO",
          modelo: 12,
          sucursal: 1,
          concesionaria_comodato: 999,
          nro_contrato_comodato: 1,
          dominio: "AH645XB",
        },
        files: [],
      });

      assert.equal(result.status, false);
      assert.equal(tx.rolledBack, true);
      assert.equal(tx.committed, false);
      assert.equal(pa7Spy.mock.callCount(), 0);
    });

    it("rechaza tipo_ingreso inválido y valores no enteros para concesionaria/contrato", async () => {
      const resTipo = await insertVehiculo({
        body: { tipo_ingreso: "PRESTAMO", modelo: 12, sucursal: 1 },
        files: [],
      });
      assert.equal(resTipo.status, false);

      const resContratoCero = await insertVehiculo({
        body: {
          tipo_ingreso: "COMODATO",
          modelo: 12,
          sucursal: 1,
          concesionaria_comodato: 1,
          nro_contrato_comodato: 0,
        },
        files: [],
      });
      assert.equal(resContratoCero.status, false);

      const resConcTexto = await insertVehiculo({
        body: {
          tipo_ingreso: "COMODATO",
          modelo: 12,
          sucursal: 1,
          concesionaria_comodato: "Giama Fiat",
          nro_contrato_comodato: 1,
        },
        files: [],
      });
      assert.equal(resConcTexto.status, false);
    });

    it("updateVehiculo bloquea estados de venta (5, 9, 10), meses_amortizacion > 0 y exige rol Finanzas para editar comodato", async () => {
      const vehiculoComodato = [
        {
          id: 700,
          tipo_ingreso: "COMODATO",
          concesionaria_comodato: 1,
          nro_contrato_comodato: 1,
          estado_actual: 2,
          fecha_venta: null,
          precio_venta: null,
          fecha_preparacion: null,
          fecha_inicio_amortizacion: null,
          meses_amortizacion: 0,
          nro_chasis: "CH700",
          nro_motor: "MO700",
          color: "Gris",
          observaciones: "",
          dominio: "AH645XB",
          dominio_provisorio: null,
          kilometros_actuales: 1200,
          fecha_medicion_km: null,
          ubicacion: "Central",
          dispositivo_peaje: null,
          sucursal: 1,
          proveedor_gps: null,
          nro_serie_gps: null,
          calcomania: 0,
          gnc: 0,
          polarizado: 0,
          cubre_asiento: 0,
        },
      ];
      mock.method(giama_renting, "query", async () => vehiculoComodato);

      for (const estadoVenta of [5, 9, 10]) {
        const res = createMockRes();
        await updateVehiculo(
          { body: { id: 700, estado: estadoVenta }, user: { roles: "1" } },
          res
        );
        assert.equal(res.body.status, false);
        assert.match(res.body.message, /comodato/i);
      }

      const resMeses = createMockRes();
      await updateVehiculo(
        { body: { id: 700, meses_amortizacion: 60, estado: 2 }, user: { roles: "1" } },
        resMeses
      );
      assert.equal(resMeses.body.status, false);
      assert.match(resMeses.body.message, /no se amortiza/i);

      const resPermiso = createMockRes();
      await updateVehiculo(
        {
          body: { id: 700, nro_contrato_comodato: 2, estado: 2 },
          user: { roles: "4" },
        },
        resPermiso
      );
      assert.equal(resPermiso.body.status, false);
      assert.match(resPermiso.body.message, /finanzas/i);
    });

    it("getVehiculos y getVehiculosById hacen LEFT JOIN con concesionarios devolviendo concesionaria_comodato_nombre", async () => {
      const sqls = [];
      mock.method(giama_renting, "query", async (sql) => {
        sqls.push(sql);
        return [
          {
            id: 700,
            dominio: "AH645XB",
            tipo_ingreso: "COMODATO",
            concesionaria_comodato: 1,
            concesionaria_comodato_nombre: "DETROIT 1925 SA",
          },
        ];
      });

      const resAll = createMockRes();
      await getVehiculos({}, resAll);
      assert.equal(resAll.body[0].concesionaria_comodato_nombre, "DETROIT 1925 SA");
      assert.ok(sqls[0].includes("LEFT JOIN concesionarios conc"));

      const resById = createMockRes();
      await getVehiculosById({ body: { id: 700 } }, resById);
      assert.equal(resById.body[0].concesionaria_comodato_nombre, "DETROIT 1925 SA");
      assert.ok(sqls[1].includes("LEFT JOIN concesionarios conc"));
    });

    it("getFichas incluye guard v.tipo_ingreso = 'COMODATO' para amortización = 0", async () => {
      let sqlEjecutado = "";
      mock.method(giama_renting, "query", async (sql) => {
        if (sql.includes("FROM conceptos_costos")) {
          return [{ nombre: "Seguro" }];
        }
        sqlEjecutado = sql;
        return [
          {
            vehiculo: 700,
            dominio: "AH645XB",
            fecha_ingreso: "2026-12-17",
            fecha_preparacion: "2026-12-17",
            fecha_inicio_amortizacion: null,
            dominio_provisorio: null,
            alquiler: 500000,
            dias_en_mes: 30,
            amortizacion: 0,
            costos_detallados: JSON.stringify([{ nombre: "Seguro", importe: -50000 }]),
          },
        ];
      });

      const res = createMockRes();
      await getFichas({ body: { mes: 12, anio: 2026 } }, res);
      assert.ok(sqlEjecutado.includes("v.tipo_ingreso = 'COMODATO'"));
      assert.equal(res.body[0].amortizacion, 0);
      assert.equal(res.body[0].total, 450000);
    });
  });
});

