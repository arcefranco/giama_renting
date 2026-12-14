import { describe, it, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { giama_renting, pa7_giama_renting } from "../../helpers/connection.js";
import {
  postDevolucionSaldo,
  anulacionDevolucionSaldo,
  getDevolucionesSaldo,
  ctaCteCliente,
  fichaCtaCte,
  exportarCtacteCliente,
} from "../controllers/ctacteController.js";
import { authorizeRoles } from "../middlewares/roles.js";

const createMockRes = () => {
  const res = {
    body: null,
    statusCode: 200,
    headers: {},
    status(code) {
      this.statusCode = code;
      return this;
    },
    setHeader(key, value) {
      this.headers[key] = value;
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

describe("Devolución de Excedente (Sin impacto en PA6) — Suite QA", () => {
  afterEach(() => {
    mock.restoreAll();
  });

  describe("1. postDevolucionSaldo — Registro en Renting y aislamiento de PA6", () => {
    it("registra en devoluciones_saldo con Orden de Pago y observación sin tocar PA6 ni pagos/recibos/costos", async () => {
      const tx = createMockTx();
      const queriesEjecutadas = [];

      mock.method(giama_renting, "transaction", async () => tx);
      mock.method(giama_renting, "query", async (sql, options) => {
        queriesEjecutadas.push({ sql, options });
        if (sql.includes("FROM clientes")) return [{ id: 526 }];
        return [1, 1];
      });

      const pa7QuerySpy = mock.method(pa7_giama_renting, "query", async () => {
        throw new Error("NO debe consultar ni escribir en pa7_giama_renting");
      });
      const pa7TxSpy = mock.method(pa7_giama_renting, "transaction", async () => {
        throw new Error("NO debe abrir transacción en pa7_giama_renting");
      });

      const req = {
        body: {
          id_cliente: 526,
          fecha: "2026-12-10",
          importe: "110955.54",
          nro_op_pa6: "2567",
          observacion: "Transferencia Banco Galicia",
        },
        user: { id: 2, user: "cbriola@giama.com.ar", roles: "2" },
      };
      const res = createMockRes();

      await postDevolucionSaldo(req, res);

      assert.equal(res.body.status, true);
      assert.equal(tx.committed, true);
      assert.equal(tx.rolledBack, false);
      assert.equal(pa7QuerySpy.mock.callCount(), 0);
      assert.equal(pa7TxSpy.mock.callCount(), 0);

      const insertDev = queriesEjecutadas.find((q) =>
        q.sql.includes("INSERT INTO devoluciones_saldo")
      );
      assert.ok(insertDev, "Debe insertar en devoluciones_saldo");
      assert.equal(insertDev.options.transaction, tx);
      assert.deepEqual(insertDev.options.replacements, [
        526,
        "2026-12-10",
        110955.54,
        "2567",
        "Transferencia Banco Galicia",
        "cbriola@giama.com.ar",
      ]);

      const touchedForbidden = queriesEjecutadas.some(
        (q) =>
          q.sql.includes("pagos_clientes") ||
          q.sql.includes("recibos") ||
          q.sql.includes("costos_ingresos")
      );
      assert.equal(touchedForbidden, false);
    });

    it("permite omitir nro_op_pa6 y observacion (campos opcionales)", async () => {
      const tx = createMockTx();
      const queriesEjecutadas = [];

      mock.method(giama_renting, "transaction", async () => tx);
      mock.method(giama_renting, "query", async (sql, options) => {
        queriesEjecutadas.push({ sql, options });
        if (sql.includes("FROM clientes")) return [{ id: 526 }];
        return [2, 1];
      });

      const req = {
        body: {
          id_cliente: 526,
          fecha: "2026-12-10",
          importe: 50000,
          usuario_alta_registro: "finanzas@giama.com.ar",
        },
      };
      const res = createMockRes();

      await postDevolucionSaldo(req, res);

      assert.equal(res.body.status, true);
      const insertDev = queriesEjecutadas.find((q) =>
        q.sql.includes("INSERT INTO devoluciones_saldo")
      );
      assert.deepEqual(insertDev.options.replacements, [
        526,
        "2026-12-10",
        50000,
        null,
        "",
        "finanzas@giama.com.ar",
      ]);
    });

    it("rechaza importes inválidos (0, negativo, NaN, null) sin abrir transacción", async () => {
      const txSpy = mock.method(giama_renting, "transaction", async () => {
        throw new Error("No debe abrir transacción ante importe inválido");
      });

      for (const importeInvalido of [0, -100, "abc", null, ""]) {
        const res = createMockRes();
        await postDevolucionSaldo(
          { body: { id_cliente: 526, fecha: "2026-12-10", importe: importeInvalido } },
          res
        );
        assert.equal(res.body.status, false);
        assert.match(res.body.message, /mayor a 0/i);
      }
      assert.equal(txSpy.mock.callCount(), 0);
    });

    it("rechaza si no existe el cliente sin abrir transacción", async () => {
      const txSpy = mock.method(giama_renting, "transaction", async () => {
        throw new Error("No debe abrir transacción si no existe el cliente");
      });
      mock.method(giama_renting, "query", async () => []);

      const res = createMockRes();
      await postDevolucionSaldo(
        { body: { id_cliente: 999999, fecha: "2026-12-10", importe: 1000 } },
        res
      );

      assert.equal(res.body.status, false);
      assert.match(res.body.message, /No se encontró el cliente/);
      assert.equal(txSpy.mock.callCount(), 0);
    });

    it("ejecuta ROLLBACK si falla el INSERT en devoluciones_saldo", async () => {
      const tx = createMockTx();
      mock.method(giama_renting, "transaction", async () => tx);
      mock.method(giama_renting, "query", async (sql) => {
        if (sql.includes("FROM clientes")) return [{ id: 526 }];
        if (sql.includes("INSERT INTO devoluciones_saldo")) {
          throw new Error("Simulated insert failure");
        }
        return [];
      });

      const res = createMockRes();
      await postDevolucionSaldo(
        { body: { id_cliente: 526, fecha: "2026-12-10", importe: 1000 } },
        res
      );

      assert.equal(res.body.status, false);
      assert.equal(tx.rolledBack, true);
      assert.equal(tx.committed, false);
    });
  });

  describe("2. anulacionDevolucionSaldo — Anulación limpia sin impacto en PA6", () => {
    it("rechaza anulación sin motivo o con espacios en blanco", async () => {
      const txSpy = mock.method(giama_renting, "transaction", async () => {
        throw new Error("No debe abrir transacción sin motivo");
      });

      for (const motivo of ["", "   ", null, undefined]) {
        const res = createMockRes();
        await anulacionDevolucionSaldo({ body: { id_registro: 1, motivo } }, res);
        assert.equal(res.body.status, false);
        assert.match(res.body.message, /motivo/i);
      }
      assert.equal(txSpy.mock.callCount(), 0);
    });

    it("marca anulado = 1 y registra en historial_anulaciones sin tocar PA6", async () => {
      const tx = createMockTx();
      const queriesEjecutadas = [];

      mock.method(giama_renting, "transaction", async () => tx);
      mock.method(giama_renting, "query", async (sql, options) => {
        queriesEjecutadas.push({ sql, options });
        if (sql.includes("FROM devoluciones_saldo")) {
          return [
            {
              id: 5,
              id_cliente: 526,
              importe: "110955.54",
              nro_op_pa6: "2567",
              observacion: "Transferencia Galicia",
              anulado: 0,
            },
          ];
        }
        return [1, 1];
      });

      const pa7QuerySpy = mock.method(pa7_giama_renting, "query", async () => {
        throw new Error("Anular devolución de excedente NO debe tocar PA6");
      });

      const req = {
        body: { id_registro: 5, motivo: "Importe cargado incorrectamente" },
        user: { id: 2, user: "cbriola@giama.com.ar" },
      };
      const res = createMockRes();

      await anulacionDevolucionSaldo(req, res);

      assert.equal(res.body.status, true);
      assert.equal(tx.committed, true);
      assert.equal(tx.rolledBack, false);
      assert.equal(pa7QuerySpy.mock.callCount(), 0);

      const upd = queriesEjecutadas.find((q) =>
        q.sql.includes("UPDATE devoluciones_saldo SET anulado = 1")
      );
      const hist = queriesEjecutadas.find((q) =>
        q.sql.includes("INSERT INTO historial_anulaciones")
      );

      assert.ok(upd);
      assert.equal(upd.options.transaction, tx);
      assert.ok(hist);
      assert.equal(hist.options.replacements[0], "devolucion_saldo");
      assert.equal(hist.options.replacements[1], 5);
      assert.equal(hist.options.transaction, tx);
    });

    it("impide doble anulación si anulado = 1", async () => {
      const tx = createMockTx();
      mock.method(giama_renting, "transaction", async () => tx);
      mock.method(giama_renting, "query", async (sql) => {
        if (sql.includes("FROM devoluciones_saldo")) {
          return [{ id: 5, id_cliente: 526, importe: "110955.54", anulado: 1 }];
        }
        return [];
      });

      const res = createMockRes();
      await anulacionDevolucionSaldo({ body: { id_registro: 5, motivo: "Reintento" } }, res);

      assert.equal(res.body.status, false);
      assert.match(res.body.message, /ya fue anulada/i);
      assert.equal(tx.rolledBack, true);
      assert.equal(tx.committed, false);
    });
  });

  describe("3. Consultas de Cta Cte — Impacto en Debe en las 3 vistas", () => {
    it("ctaCteCliente incluye devoluciones_saldo (tipo = 6, entra al Debe) con 7 replacements", async () => {
      let capturedSql = "";
      let capturedReplacements = [];

      mock.method(giama_renting, "query", async (sql, options) => {
        capturedSql = sql;
        capturedReplacements = options.replacements;
        return [
          { fecha: "2026-05-27", tipo: 4, debe: null, haber: "110955.54", saldo: -110955.54, anulado: 0 },
          { fecha: "2026-12-10", tipo: 6, debe: "110955.54", haber: null, saldo: 0, anulado: 0 },
        ];
      });

      const res = createMockRes();
      await ctaCteCliente({ body: { id_cliente: 526, ver_anulados: false } }, res);

      assert.match(capturedSql, /FROM devoluciones_saldo ds/);
      assert.match(capturedSql, /_utf8mb4'Devolución excedente'/);
      assert.doesNotMatch(capturedSql, /ds\.observacion/);
      assert.match(capturedSql, /ds\.importe AS debe/);
      assert.match(capturedSql, /6 AS tipo/);
      assert.equal(capturedReplacements.length, 7);
      assert.equal(res.body.length, 2);
      assert.equal(res.body[1].saldo, 0);
    });

    it("fichaCtaCte (sin fecha y con fecha) incluye devoluciones_saldo y suma al Debe", async () => {
      const captured = [];
      mock.method(giama_renting, "query", async (sql, options) => {
        captured.push({ sql, options });
        return [
          {
            id_cliente: 526,
            nombre_cliente: "Miguel Antonio Castro Aponte",
            razon_social: "",
            contratos_vigentes: 0,
            fecha: "2026-05-27",
            concepto: "Cabify",
            nro_comprobante: 5499,
            debe: null,
            haber: "110955.54",
            tipo: 4,
          },
          {
            id_cliente: 526,
            nombre_cliente: "Miguel Antonio Castro Aponte",
            razon_social: "",
            contratos_vigentes: 0,
            fecha: "2026-12-10",
            concepto: "Devolución excedente",
            nro_comprobante: "Orden de Pago 2567",
            debe: "110955.54",
            haber: null,
            tipo: 6,
          },
        ];
      });

      const resSinFecha = createMockRes();
      await fichaCtaCte({ body: { fecha: "" } }, resSinFecha);

      assert.match(captured[0].sql, /FROM devoluciones_saldo ds/);
      assert.match(captured[0].sql, /_utf8mb4'Devolución excedente'/);
      assert.doesNotMatch(captured[0].sql, /ds\.observacion/);
      assert.equal(
        Math.round(resSinFecha.body["Miguel Antonio Castro Aponte"].saldo * 100) / 100,
        0
      );

      const resConFecha = createMockRes();
      await fichaCtaCte({ body: { fecha: "2026-12-10" } }, resConFecha);
      assert.match(captured[1].sql, /FROM devoluciones_saldo ds[\s\S]*ds\.fecha <= :fecha/);
      assert.doesNotMatch(captured[1].sql, /ds\.observacion/);
      assert.equal(captured[1].options.replacements.fecha, "2026-12-10");
    });

    it("exportarCtacteCliente incluye devoluciones_saldo con 6 replacements", async () => {
      const captured = [];
      mock.method(giama_renting, "query", async (sql, options) => {
        captured.push({ sql, options });
        if (sql.includes("FROM clientes")) {
          return [{ nombre: "Miguel Antonio", apellido: "Castro Aponte", razon_social: "" }];
        }
        return [
          {
            fecha: "2026-12-10",
            concepto: "Devolución excedente",
            nro_comprobante: "Orden de Pago 2567",
            debe: "110955.54",
            haber: null,
            saldo: 0,
            tipo: 6,
          },
        ];
      });

      const res = createMockRes();
      await exportarCtacteCliente({ body: { id_cliente: 526 } }, res);

      const ctacteQuery = captured.find((q) => q.sql.includes("FROM devoluciones_saldo ds"));
      assert.ok(ctacteQuery);
      assert.doesNotMatch(ctacteQuery.sql, /ds\.observacion/);
      assert.equal(ctacteQuery.options.replacements.length, 6);
      assert.ok(Buffer.isBuffer(res.body));
    });
  });

  describe("4. authorizeRoles('2') — Control de acceso Finanzas / Admin", () => {
    it("permite roles '1' (Admin) y '2' (Finanzas) y rechaza '3' y '4'", () => {
      const middleware = authorizeRoles("2");

      for (const role of ["1", "2", "2,4"]) {
        let called = false;
        const res = createMockRes();
        middleware({ user: { roles: role } }, res, () => {
          called = true;
        });
        assert.equal(called, true, `Debe permitir rol ${role}`);
      }

      for (const role of ["3", "4", "5"]) {
        let called = false;
        const res = createMockRes();
        middleware({ user: { roles: role } }, res, () => {
          called = true;
        });
        assert.equal(called, false, `Debe rechazar rol ${role}`);
        assert.equal(res.body.status, false);
        assert.match(res.body.message, /Acceso denegado/i);
      }
    });
  });

  describe("5. getDevolucionesSaldo — Listado para módulo Finanzas", () => {
    it("consulta devoluciones_saldo con LEFT JOIN clientes ordenado DESC y devuelve array", async () => {
      let capturedSql = "";
      const mockRows = [
        {
          id: 10,
          id_cliente: 526,
          cuit_cliente: "20958755296",
          nombre_cliente: "Miguel Antonio Castro Aponte",
          fecha: "2026-12-10",
          importe: "110955.54",
          nro_op_pa6: "2567",
          observacion: "Transferencia Galicia",
          usuario_alta: "cbriola@giama.com.ar",
          anulado: 0,
        },
      ];

      mock.method(giama_renting, "query", async (sql) => {
        capturedSql = sql;
        return mockRows;
      });

      const res = createMockRes();
      await getDevolucionesSaldo({}, res);

      assert.match(capturedSql, /FROM devoluciones_saldo ds/);
      assert.match(capturedSql, /LEFT JOIN clientes c ON c\.id = ds\.id_cliente/);
      assert.match(capturedSql, /ORDER BY ds\.fecha DESC, ds\.id DESC/);
      assert.deepEqual(res.body, mockRows);
    });

    it("maneja errores de base de datos mediante handleError", async () => {
      mock.method(giama_renting, "query", async () => {
        throw new Error("DB error");
      });

      const res = createMockRes();
      await getDevolucionesSaldo({}, res);

      assert.equal(res.body.status, false);
    });
  });
});
