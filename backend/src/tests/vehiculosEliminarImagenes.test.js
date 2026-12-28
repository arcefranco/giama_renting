import { describe, it } from "node:test";
import assert from "node:assert/strict";
import vehiculosRouter from "../routes/vehiculosRoutes.js";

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

function getEliminarImagenesRouteLayer() {
  return vehiculosRouter.stack.find(
    (layer) =>
      layer.route &&
      layer.route.path === "/eliminarImagenes" &&
      layer.route.methods.post
  );
}

describe("POST /vehiculos/eliminarImagenes — RBAC (solo Admin '1' y Administración '4')", () => {
  it("tiene middleware de autorización entre auth y el handler final", () => {
    const layer = getEliminarImagenesRouteLayer();
    assert.ok(layer, "Debe existir la ruta POST /eliminarImagenes");
    assert.ok(
      layer.route.stack.length >= 3,
      `Se esperaban al menos 3 handlers (auth, authorizeRoles, controller), se encontraron ${layer.route.stack.length}`
    );
  });

  it("permite eliminar a Admin ('1') y Administración ('4'), y rechaza Finanzas ('2'), Ventas ('3'), General ('5') y Verificador ('6')", () => {
    const layer = getEliminarImagenesRouteLayer();
    assert.ok(layer, "Debe existir la ruta POST /eliminarImagenes");
    assert.ok(
      layer.route.stack.length >= 3,
      "Falta el middleware de autorización en POST /eliminarImagenes"
    );

    const roleMiddleware = layer.route.stack[1].handle;

    for (const roles of ["1", "4", "1,3", "3,4"]) {
      let nextCalled = false;
      const res = createMockRes();
      roleMiddleware({ user: { roles } }, res, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, true, `Debe permitir roles '${roles}'`);
      assert.equal(res.body, null);
    }

    for (const roles of ["2", "3", "5", "6", "7", "2,3"]) {
      let nextCalled = false;
      const res = createMockRes();
      roleMiddleware({ user: { roles } }, res, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, false, `Debe rechazar roles '${roles}'`);
      assert.equal(res.body?.status, false);
      assert.match(res.body?.message || "", /Acceso denegado/i);
    }
  });
});

