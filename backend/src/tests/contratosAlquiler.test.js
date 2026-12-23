import { describe, it, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { giama_renting, pa7_giama_renting } from "../../helpers/connection.js";
import {
  postContratoAlquiler as newPostContratoAlquiler,
  renovacionContratoFlota as newRenovacionContratoFlota,
} from "../controllers/alquileresController.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const oldControllerTmpPath = path.resolve(
  __dirname,
  "../controllers/__tmp_alquileresController_HEAD.js",
);

let oldPostContratoAlquiler;

/**
 * In-memory DB harness that intercepts giama_renting & pa7_giama_renting
 * without touching any real database, while tracking every transaction,
 * insert, update, invoice, and accounting entry (c_movimientos / c2_movimientos).
 */
function createDbHarness({ contratosExistentes = [], vehiculoVendidoId = null } = {}) {
  let seqContrato = 100;
  let seqAlquiler = 500;
  let seqFactura = 9000;
  let seqAsiento = 70000;

  const state = {
    txGiama: [],
    txPa7: [],
    contratosInsertados: [],
    alquileresInsertados: [],
    vehiculosActualizados: [],
    facturasInsertadas: [],
    facturasItemsInsertados: [],
    cMovimientos: [],
    c2Movimientos: [],
  };

  const vehiculosCatalog = {
    1: {
      id: 1,
      fecha_venta: vehiculoVendidoId === 1 ? "2026-01-10" : null,
      dominio: "AH645XB",
      dominio_provisorio: null,
      modelo_nombre: "Fiat Cronos",
      estado_actual: 2,
      activo: 1,
    },
    2: {
      id: 2,
      fecha_venta: vehiculoVendidoId === 2 ? "2026-01-10" : null,
      dominio: "AE123CC",
      dominio_provisorio: null,
      modelo_nombre: "Toyota Corolla",
      estado_actual: 2,
      activo: 1,
    },
    3: {
      id: 3,
      fecha_venta: vehiculoVendidoId === 3 ? "2026-01-10" : null,
      dominio: "AF999ZZ",
      dominio_provisorio: null,
      modelo_nombre: "Volkswagen Polo",
      estado_actual: 2,
      activo: 1,
    },
  };

  const clientesCatalog = {
    10: {
      id: 10,
      nombre: "Juan",
      apellido: "Perez",
      razon_social: null,
      nro_documento: "30112233",
      no_es_chofer: 0,
      resolucion_datero: 1,
      tipo_documento: 1,
      tipo_contribuyente: 5,
      provincia: 1,
      direccion: "Av. Corrientes 1234",
      mail: "juan@test.com",
      dias_cta_cte: 0,
    },
    20: {
      id: 20,
      nombre: "",
      apellido: "",
      razon_social: "SERVICIOS Y MARKETING AGROPECUARIO SRL",
      nro_documento: "30712345678",
      resolucion_datero: 1,
      tipo_documento: 2,
      tipo_contribuyente: 1,
      provincia: 1,
      direccion: "Av. Libertador 5000",
      mail: "admin@sma.com.ar",
      dias_cta_cte: 30,
    },
  };

  const parametros = {
    ALQU: "410101",
    ALQ2: "410102",
    IV21: "210301",
    IV22: "210302",
    DEPO: "210501",
    DEP2: "210502",
  };

  const makeTx = (bucket) => {
    const tx = {
      finished: false,
      committed: false,
      rolledBack: false,
      async commit() {
        this.finished = "commit";
        this.committed = true;
      },
      async rollback() {
        this.finished = "rollback";
        this.rolledBack = true;
      },
    };
    bucket.push(tx);
    return tx;
  };

  giama_renting.transaction = async () => makeTx(state.txGiama);
  pa7_giama_renting.transaction = async () => makeTx(state.txPa7);

  giama_renting.query = async (sql, options = {}) => {
    const q = sql.replace(/\s+/g, " ").trim();
    const rep = options.replacements || [];

    if (/SELECT .* FROM clientes WHERE id = \?/i.test(q)) {
      const cli = clientesCatalog[rep[0]];
      return cli ? [cli] : [];
    }
    if (/SELECT nombre FROM provincias WHERE id = \?/i.test(q)) {
      return [{ nombre: "Buenos Aires" }];
    }
    if (/SELECT valor_str FROM parametros WHERE codigo = \?/i.test(q)) {
      return [{ valor_str: parametros[rep[0]] || "999999" }];
    }
    if (/FROM vehiculos/i.test(q) && /SELECT/i.test(q)) {
      const v = vehiculosCatalog[rep[0]];
      return v ? [v] : [];
    }
    if (/SELECT fecha_desde, fecha_hasta FROM contratos_alquiler/i.test(q)) {
      return contratosExistentes.filter((c) => c.id_vehiculo === rep[0]);
    }
    if (/SELECT .* FROM alquileres WHERE id_vehiculo/i.test(q)) {
      return [];
    }
    if (/INSERT INTO contratos_alquiler/i.test(q)) {
      const id = ++seqContrato;
      state.contratosInsertados.push({ id, replacements: rep });
      return [id, 1];
    }
    if (/INSERT INTO alquileres/i.test(q)) {
      const id = ++seqAlquiler;
      state.alquileresInsertados.push({ id, replacements: rep });
      return [id, 1];
    }
    if (/UPDATE vehiculos SET estado_actual/i.test(q)) {
      state.vehiculosActualizados.push({ id_vehiculo: rep[0] });
      return [null, 1];
    }
    if (/UPDATE alquileres SET id_factura_pa6/i.test(q)) {
      return [null, 1];
    }
    if (/UPDATE contratos_alquiler/i.test(q)) {
      return [null, 1];
    }
    return [];
  };

  pa7_giama_renting.query = async (sql, options = {}) => {
    const q = sql.replace(/\s+/g, " ").trim();
    const rep = options.replacements || [];

    if (/SELECT @nro_asiento AS nroAsiento/i.test(q)) {
      const n = ++seqAsiento;
      return [{}, {}, { 0: { nroAsiento: n } }];
    }
    if (/SELECT Id, CUIT, DiasCtaCte, Email FROM clientesfacturacion/i.test(q)) {
      return [{ Id: 50, CUIT: rep[0], DiasCtaCte: 30, Email: "test@test.com" }];
    }
    if (/UPDATE clientesfacturacion/i.test(q)) {
      return [null, 1];
    }
    if (/INSERT INTO facturas /i.test(q)) {
      const id = ++seqFactura;
      state.facturasInsertadas.push({ id, replacements: rep });
      return [id, 1];
    }
    if (/INSERT INTO facturasitems/i.test(q)) {
      state.facturasItemsInsertados.push({ replacements: rep });
      return [1, 1];
    }
    if (/INSERT INTO c_movimientos/i.test(q)) {
      state.cMovimientos.push({ ...rep });
      return [1, 1];
    }
    if (/INSERT INTO c2_movimientos/i.test(q)) {
      state.c2Movimientos.push({ ...rep });
      return [1, 1];
    }
    return [];
  };

  return state;
}

function assertAsientosBalanceados(movimientos, label) {
  const porAsiento = new Map();
  for (const m of movimientos) {
    const key = m.NroAsiento;
    if (!porAsiento.has(key)) porAsiento.set(key, { D: 0, H: 0 });
    const acc = porAsiento.get(key);
    acc[m.DH] += parseFloat(m.importe);
  }
  for (const [nro, { D, H }] of porAsiento.entries()) {
    assert.ok(
      Math.abs(D - H) < 0.01,
      `${label} asiento ${nro} desbalanceado: Debe=${D.toFixed(2)} vs Haber=${H.toFixed(2)}`,
    );
  }
  return porAsiento;
}

async function runController(controllerFn, body) {
  let response;
  const req = { body };
  const res = {
    send: (data) => {
      response = data;
      return data;
    },
  };
  await controllerFn(req, res);
  return response;
}

const origGiamaQuery = giama_renting.query.bind(giama_renting);
const origGiamaTx = giama_renting.transaction.bind(giama_renting);
const origPa7Query = pa7_giama_renting.query.bind(pa7_giama_renting);
const origPa7Tx = pa7_giama_renting.transaction.bind(pa7_giama_renting);

describe("Contratos de Alquiler (Particular y Empresa) — Comparativa HEAD vs Nuevo + Balance Contable", () => {
  before(async () => {
    const headSource = execSync(
      "git show HEAD:backend/src/controllers/alquileresController.js",
      { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 },
    );
    fs.writeFileSync(oldControllerTmpPath, headSource, "utf8");
    const oldMod = await import(pathToFileURL(oldControllerTmpPath).href);
    oldPostContratoAlquiler = oldMod.postContratoAlquiler;
  });

  after(() => {
    if (fs.existsSync(oldControllerTmpPath)) {
      fs.unlinkSync(oldControllerTmpPath);
    }
    giama_renting.query = origGiamaQuery;
    giama_renting.transaction = origGiamaTx;
    pa7_giama_renting.query = origPa7Query;
    pa7_giama_renting.transaction = origPa7Tx;
  });

  beforeEach(() => {
    // Each test initializes its own fresh harness
  });

  it("Caso 1: Contrato particular CON semana adelantada — HEAD y NUEVO idénticos y asientos balanceados", async () => {
    const payload = {
      es_flota: false,
      id_vehiculo: 1,
      id_cliente: 10,
      apellido_cliente: "Perez",
      usuario: "gaston",
      sucursal_vehiculo: "Central",
      fecha_desde_contrato: "2026-08-01",
      fecha_hasta_contrato: "2026-11-01",
      hora_desde_contrato: "09:00:00",
      hora_hasta_contrato: "18:00:00",
      ingresa_deposito: 0,
      ingresa_alquiler: 1,
      fecha_desde_alquiler: "2026-08-01",
      fecha_hasta_alquiler: "2026-08-08",
      debe_alquiler: 121000,
      debe_alquiler_neto: 100000,
      debe_alquiler_iva: 21000,
      fecha_deuda_alquiler: "2026-08-01",
      importe_total: "",
      importe_neto: "",
      importe_iva: "",
      id_forma_cobro_alquiler: "",
    };

    const oldState = createDbHarness();
    const oldRes = await runController(oldPostContratoAlquiler, payload);

    const newState = createDbHarness();
    const newRes = await runController(newPostContratoAlquiler, payload);

    assert.strictEqual(oldRes.status, true);
    assert.strictEqual(newRes.status, true);
    assert.deepStrictEqual(newRes, oldRes);

    assert.strictEqual(newState.contratosInsertados.length, 1);
    assert.strictEqual(newState.alquileresInsertados.length, 1);
    assert.strictEqual(newState.facturasInsertadas.length, 1);
    assert.deepStrictEqual(newState.cMovimientos, oldState.cMovimientos);
    assert.deepStrictEqual(newState.c2Movimientos, oldState.c2Movimientos);

    assertAsientosBalanceados(newState.cMovimientos, "Caso 1 c_movimientos");
    assertAsientosBalanceados(newState.c2Movimientos, "Caso 1 c2_movimientos");
  });

  it("Caso 2: Contrato particular SIN semana adelantada — HEAD y NUEVO idénticos, 0 alquileres, 0 facturas, 0 asientos", async () => {
    const payload = {
      es_flota: false,
      id_vehiculo: 1,
      id_cliente: 10,
      apellido_cliente: "Perez",
      usuario: "gaston",
      sucursal_vehiculo: "Central",
      fecha_desde_contrato: "2026-08-01",
      fecha_hasta_contrato: "2026-11-01",
      hora_desde_contrato: "09:00:00",
      hora_hasta_contrato: "18:00:00",
      ingresa_deposito: 0,
      ingresa_alquiler: 0,
    };

    const oldState = createDbHarness();
    const oldRes = await runController(oldPostContratoAlquiler, payload);

    const newState = createDbHarness();
    const newRes = await runController(newPostContratoAlquiler, payload);

    assert.strictEqual(oldRes.status, true);
    assert.strictEqual(newRes.status, true);
    assert.deepStrictEqual(newRes, oldRes);

    assert.strictEqual(newState.contratosInsertados.length, 1);
    assert.strictEqual(newState.alquileresInsertados.length, 0);
    assert.strictEqual(newState.facturasInsertadas.length, 0);
    assert.strictEqual(newState.cMovimientos.length, 0);
    assert.strictEqual(newState.c2Movimientos.length, 0);
  });

  it("Caso 3: Contrato EMPRESA (flota 3 vehículos, $100.000) CON alquiler — HEAD y NUEVO 100% idénticos y asientos balanceados", async () => {
    const payload = {
      es_flota: true,
      id_cliente: 20,
      vehiculos_flota: [1, 2, 3],
      usuario: "gaston",
      fecha_desde_contrato: "2026-08-01",
      fecha_hasta_contrato: "2026-12-31",
      hora_desde_contrato: "08:00:00",
      hora_hasta_contrato: "18:00:00",
      ingresa_alquiler: 1,
      fecha_desde_alquiler: "2026-08-01",
      fecha_hasta_alquiler: "2026-08-31",
      debe_alquiler: 100000,
    };

    const oldState = createDbHarness();
    const oldRes = await runController(oldPostContratoAlquiler, payload);

    const newState = createDbHarness();
    const newRes = await runController(newPostContratoAlquiler, payload);

    assert.strictEqual(oldRes.status, true);
    assert.strictEqual(newRes.status, true);
    assert.deepStrictEqual(newRes, oldRes);

    assert.strictEqual(newState.contratosInsertados.length, 3);
    assert.strictEqual(newState.alquileresInsertados.length, 3);
    assert.strictEqual(newState.facturasInsertadas.length, 1);
    assert.strictEqual(newState.facturasItemsInsertados.length, 3);
    assert.strictEqual(newState.cMovimientos.length, 3);
    assert.strictEqual(newState.c2Movimientos.length, 3);

    // Exact parity between HEAD and NEW
    assert.deepStrictEqual(newState.alquileresInsertados, oldState.alquileresInsertados);
    assert.deepStrictEqual(newState.facturasInsertadas, oldState.facturasInsertadas);
    assert.deepStrictEqual(newState.cMovimientos, oldState.cMovimientos);
    assert.deepStrictEqual(newState.c2Movimientos, oldState.c2Movimientos);

    // Sum of prorated totals across 3 vehicles === 100000.00 exactly
    const sumaProrrateada = newState.alquileresInsertados.reduce(
      (acc, a) => acc + parseFloat(a.replacements[6]),
      0,
    );
    assert.ok(Math.abs(sumaProrrateada - 100000) < 0.001);

    // Double-entry balance in c_movimientos & c2_movimientos
    assertAsientosBalanceados(newState.cMovimientos, "Caso 3 c_movimientos");
    assertAsientosBalanceados(newState.c2Movimientos, "Caso 3 c2_movimientos");
  });

  it("Caso 4: Contrato EMPRESA (flota 2 vehículos) SIN alquiler — HEAD rechazaba, NUEVO crea solo contratos sin tocar PA7/facturas/asientos", async () => {
    const payload = {
      es_flota: true,
      id_cliente: 20,
      vehiculos_flota: [1, 2],
      usuario: "gaston",
      fecha_desde_contrato: "2026-08-01",
      fecha_hasta_contrato: "2026-12-31",
      hora_desde_contrato: "08:00:00",
      hora_hasta_contrato: "18:00:00",
      ingresa_alquiler: 0,
      fecha_desde_alquiler: "",
      fecha_hasta_alquiler: "",
      debe_alquiler: "",
      importe_total_1: "",
    };

    const oldState = createDbHarness();
    const oldRes = await runController(oldPostContratoAlquiler, payload);
    assert.strictEqual(oldRes.status, false, "HEAD debía rechazar flota sin alquiler");
    assert.strictEqual(oldState.contratosInsertados.length, 0);

    const newState = createDbHarness();
    const newRes = await runController(newPostContratoAlquiler, payload);
    assert.strictEqual(newRes.status, true);
    assert.strictEqual(newState.contratosInsertados.length, 2);
    assert.strictEqual(newState.vehiculosActualizados.length, 2);
    assert.strictEqual(newState.alquileresInsertados.length, 0);
    assert.strictEqual(newState.facturasInsertadas.length, 0);
    assert.strictEqual(newState.cMovimientos.length, 0);
    assert.strictEqual(newState.c2Movimientos.length, 0);
    assert.strictEqual(newState.txPa7.length, 0, "No debe abrir transacción en pa7_giama_renting");
    assert.strictEqual(newState.txGiama.length, 1);
    assert.strictEqual(newState.txGiama[0].committed, true);
  });

  it("Caso 5: Edge cases — Overbooking y vehículo vendido en flota sin alquiler ejecutan ROLLBACK completo", async () => {
    // 5a: Overbooking en el segundo vehículo -> rollback de toda la transacción
    const stateOverlap = createDbHarness({
      contratosExistentes: [
        { id_vehiculo: 2, fecha_desde: "2026-09-01", fecha_hasta: "2026-10-01" },
      ],
    });
    const resOverlap = await runController(newPostContratoAlquiler, {
      es_flota: true,
      id_cliente: 20,
      vehiculos_flota: [1, 2],
      fecha_desde_contrato: "2026-08-01",
      fecha_hasta_contrato: "2026-12-31",
      ingresa_alquiler: 0,
    });
    assert.strictEqual(resOverlap.status, false);
    assert.match(resOverlap.message, /ya tiene un contrato/i);
    assert.strictEqual(stateOverlap.txGiama[0].rolledBack, true);
    assert.strictEqual(stateOverlap.txGiama[0].committed, false);

    // 5b: Vehículo vendido -> rollback
    const stateSold = createDbHarness({ vehiculoVendidoId: 1 });
    const resSold = await runController(newPostContratoAlquiler, {
      es_flota: true,
      id_cliente: 20,
      vehiculos_flota: [1],
      fecha_desde_contrato: "2026-08-01",
      fecha_hasta_contrato: "2026-12-31",
      ingresa_alquiler: 0,
    });
    assert.strictEqual(resSold.status, false);
    assert.match(resSold.message, /vendido/i);
    assert.strictEqual(stateSold.txGiama[0].rolledBack, true);

    // 5c: renovacionContratoFlota sobre contrato sin alquiler previo
    const stateRenov = createDbHarness();
    const resRenov = await runController(newRenovacionContratoFlota, {
      id_alquiler: null,
      alquileres_ids: [null],
      fecha_desde_nuevo: "2026-09-01",
      fecha_hasta_nuevo: "2026-09-30",
      importe_total_nuevo: 50000,
      usuario: "gaston",
    });
    assert.strictEqual(resRenov.status, false);
    assert.match(resRenov.message, /sin un alquiler previo/i);
    assert.strictEqual(stateRenov.txGiama.length, 0);
    assert.strictEqual(stateRenov.txPa7.length, 0);
  });
});
