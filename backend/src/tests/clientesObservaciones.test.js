import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { giama_renting } from "../../helpers/connection.js";
import clientesRouter from "../routes/clientesRoutes.js";
import {
  getObservacionesCliente,
  postObservacionCliente,
  updateObservacionCliente,
} from "../controllers/clientesController.js";

const originalQuery = giama_renting.query.bind(giama_renting);

afterEach(() => {
  giama_renting.query = originalQuery;
});

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    send(payload) {
      this.body = payload;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function findPostRoute(path) {
  return clientesRouter.stack.find(
    (layer) => layer.route && layer.route.path === path && layer.route.methods.post
  );
}

describe("Rutas de observaciones de clientes", () => {
  for (const path of [
    "/getObservacionesCliente",
    "/postObservacionCliente",
    "/updateObservacionCliente",
  ]) {
    it(`registra POST ${path} con middleware auth`, () => {
      const layer = findPostRoute(path);
      assert.ok(layer, `Debe existir la ruta POST ${path}`);
      assert.ok(
        layer.route.stack.length >= 2,
        `POST ${path} debe incluir middleware auth antes del controlador`
      );
    });
  }
});

describe("Validación de entrada en observaciones de clientes", () => {
  it("getObservacionesCliente rechaza si falta cliente_id", async () => {
    const res = createMockRes();
    await getObservacionesCliente({ body: {} }, res);
    assert.equal(res.body?.status, false);
    assert.match(res.body?.message || "", /obligatorio/i);
  });

  it("postObservacionCliente rechaza si falta cliente_id u observacion vacía", async () => {
    for (const body of [
      { observacion: "Nota válida" },
      { cliente_id: 1, observacion: "   " },
      { cliente_id: 1 },
    ]) {
      const res = createMockRes();
      await postObservacionCliente({ body }, res);
      assert.equal(res.body?.status, false);
      assert.match(res.body?.message || "", /requeridos/i);
    }
  });

  it("updateObservacionCliente rechaza si falta id u observacion vacía", async () => {
    for (const body of [
      { observacion: "Editada" },
      { id: 10, observacion: "   " },
      { id: 10 },
    ]) {
      const res = createMockRes();
      await updateObservacionCliente({ body }, res);
      assert.equal(res.body?.status, false);
      assert.match(res.body?.message || "", /requeridos/i);
    }
  });
});

describe("Comportamiento de observaciones de clientes (DB mockeada)", () => {
  it("getObservacionesCliente migra observación legacy de datero_clientes cuando no existe en historial", async () => {
    const calls = [];
    let selectObsCount = 0;

    giama_renting.query = async (sql, opts) => {
      calls.push({ sql, opts });
      if (sql.includes("CREATE TABLE IF NOT EXISTS clientes_observaciones")) {
        return [[], {}];
      }
      if (sql.includes("FROM clientes_observaciones") && sql.includes("ORDER BY")) {
        selectObsCount += 1;
        if (selectObsCount === 1) return [];
        return [
          {
            id: 1,
            cliente_id: 7,
            observacion: "Nota previa",
            usuario: "operador@test.com",
            fecha: null,
            usuario_edicion: null,
            fecha_edicion: null,
          },
        ];
      }
      if (sql.includes("FROM datero_clientes d")) {
        return [
          {
            observacion_perfil: "  Nota previa  ",
            usuario_ultima_modificacion: "operador@test.com",
            usuario_alta: "alta@test.com",
          },
        ];
      }
      if (sql.includes("INSERT INTO clientes_observaciones")) {
        return [1, 1];
      }
      throw new Error(`Query inesperada: ${sql}`);
    };

    const res = createMockRes();
    await getObservacionesCliente({ body: { cliente_id: 7 } }, res);

    assert.equal(res.body?.status, true);
    assert.equal(res.body?.data?.length, 1);
    assert.equal(res.body?.data[0].observacion, "Nota previa");
    const insertCall = calls.find((c) =>
      c.sql.includes("INSERT INTO clientes_observaciones")
    );
    assert.ok(insertCall, "Debe insertar la observación legacy");
    assert.equal(insertCall.opts.replacements.observacion, "Nota previa");
    assert.equal(insertCall.opts.replacements.usuario, "operador@test.com");
  });

  it("postObservacionCliente inserta usando req.user.user como fallback y sincroniza datero_clientes", async () => {
    const calls = [];
    giama_renting.query = async (sql, opts) => {
      calls.push({ sql, opts });
      if (sql.includes("CREATE TABLE IF NOT EXISTS clientes_observaciones")) {
        return [[], {}];
      }
      if (sql.includes("INSERT INTO clientes_observaciones")) {
        return [42, 1];
      }
      if (sql.includes("UPDATE datero_clientes")) {
        return [undefined, 1];
      }
      throw new Error(`Query inesperada: ${sql}`);
    };

    const res = createMockRes();
    await postObservacionCliente(
      {
        body: { cliente_id: 9, observacion: "  Se presentó documentación  " },
        user: { user: "juan@giama.com" },
      },
      res
    );

    assert.equal(res.body?.status, true);
    assert.equal(res.body?.data?.id, 42);
    const insertCall = calls.find((c) =>
      c.sql.includes("INSERT INTO clientes_observaciones")
    );
    assert.equal(insertCall.opts.replacements.observacion, "Se presentó documentación");
    assert.equal(insertCall.opts.replacements.usuario, "juan@giama.com");
    const syncCall = calls.find((c) => c.sql.includes("UPDATE datero_clientes"));
    assert.ok(syncCall, "Debe sincronizar datero_clientes.observacion_perfil");
    assert.equal(syncCall.opts.replacements.observacion, "Se presentó documentación");
  });

  it("updateObservacionCliente devuelve error si la observación no existe", async () => {
    giama_renting.query = async (sql) => {
      if (sql.includes("CREATE TABLE IF NOT EXISTS clientes_observaciones")) {
        return [[], {}];
      }
      if (sql.includes("SELECT id, cliente_id FROM clientes_observaciones")) {
        return [];
      }
      throw new Error(`Query inesperada: ${sql}`);
    };

    const res = createMockRes();
    await updateObservacionCliente(
      { body: { id: 999, observacion: "Editada", usuario: "ana@giama.com" } },
      res
    );

    assert.equal(res.body?.status, false);
    assert.match(res.body?.message || "", /no encontrada/i);
  });

  it("updateObservacionCliente actualiza usuario_edicion y no sobreescribe datero_clientes si es nota histórica", async () => {
    const calls = [];
    giama_renting.query = async (sql, opts) => {
      calls.push({ sql, opts });
      if (sql.includes("CREATE TABLE IF NOT EXISTS clientes_observaciones")) {
        return [[], {}];
      }
      if (sql.includes("SELECT id, cliente_id FROM clientes_observaciones")) {
        return [{ id: 5, cliente_id: 12 }];
      }
      if (sql.includes("UPDATE clientes_observaciones")) {
        return [undefined, 1];
      }
      if (sql.includes("LIMIT 1") && sql.includes("ORDER BY fecha DESC, id DESC")) {
        return [{ id: 8 }];
      }
      throw new Error(`Query inesperada: ${sql}`);
    };

    const res = createMockRes();
    await updateObservacionCliente(
      { body: { id: 5, observacion: "Texto corregido", usuario: "maria@giama.com" } },
      res
    );

    assert.equal(res.body?.status, true);
    const updateCall = calls.find((c) =>
      c.sql.includes("UPDATE clientes_observaciones")
    );
    assert.equal(updateCall.opts.replacements.observacion, "Texto corregido");
    assert.equal(updateCall.opts.replacements.usuario_edicion, "maria@giama.com");
    const syncCall = calls.find((c) => c.sql.includes("UPDATE datero_clientes"));
    assert.equal(syncCall, undefined, "No debe sobrescribir la observación más reciente");
  });

  it("updateObservacionCliente sincroniza datero_clientes cuando se edita la observación más reciente", async () => {
    const calls = [];
    giama_renting.query = async (sql, opts) => {
      calls.push({ sql, opts });
      if (sql.includes("CREATE TABLE IF NOT EXISTS clientes_observaciones")) {
        return [[], {}];
      }
      if (sql.includes("SELECT id, cliente_id FROM clientes_observaciones")) {
        return [{ id: 8, cliente_id: 12 }];
      }
      if (sql.includes("UPDATE clientes_observaciones")) {
        return [undefined, 1];
      }
      if (sql.includes("LIMIT 1") && sql.includes("ORDER BY fecha DESC, id DESC")) {
        return [{ id: 8 }];
      }
      if (sql.includes("UPDATE datero_clientes")) {
        return [undefined, 1];
      }
      throw new Error(`Query inesperada: ${sql}`);
    };

    const res = createMockRes();
    await updateObservacionCliente(
      { body: { id: 8, observacion: "Última nota editada", usuario: "maria@giama.com" } },
      res
    );

    assert.equal(res.body?.status, true);
    const syncCall = calls.find((c) => c.sql.includes("UPDATE datero_clientes"));
    assert.ok(syncCall, "Debe sincronizar datero_clientes al editar la última nota");
    assert.equal(syncCall.opts.replacements.observacion, "Última nota editada");
  });
});

