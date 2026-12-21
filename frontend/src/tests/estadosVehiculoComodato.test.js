import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ESTADOS_ESTATICOS,
  getColorByEstadoId,
  getNombreByEstadoId,
  getEstadoVehiculoInfo,
} from "../utils/estadosVehiculoConfig.js";

describe("Estados de Vehículo — Soporte Comodato (Estado 12)", () => {
  it("incluye el estado 12 'Devuelto comodato' en ESTADOS_ESTATICOS", () => {
    const estado12 = ESTADOS_ESTATICOS.find((e) => e.id === 12);
    assert.ok(estado12);
    assert.equal(estado12.nombre, "Devuelto comodato");
    assert.equal(getNombreByEstadoId(12), "Devuelto comodato");
    assert.equal(getColorByEstadoId(12), "#6c757d");
  });

  it("getEstadoVehiculoInfo prioriza 'Devuelto comodato' sobre alquilado/reservado", () => {
    const vehiculo = {
      id: 700,
      dominio: "AH645XB",
      estado_actual: 12,
      vehiculo_alquilado: 1,
      vehiculo_reservado: 1,
    };

    const info = getEstadoVehiculoInfo(vehiculo, ESTADOS_ESTATICOS);
    assert.deepEqual(info, {
      nombre: "Devuelto comodato",
      color: "#6c757d",
    });
  });

  it("mantiene intacta la prioridad de vehículos propios (Alquilado / Vendido Facturado / Listo para alquilar)", () => {
    assert.equal(
      getEstadoVehiculoInfo(
        { estado_actual: 2, vehiculo_alquilado: 1 },
        ESTADOS_ESTATICOS
      ).nombre,
      "Alquilado"
    );
    assert.equal(
      getEstadoVehiculoInfo(
        { estado_actual: 11, fecha_venta: "2026-12-10" },
        ESTADOS_ESTATICOS
      ).nombre,
      "Vendido Facturado"
    );
    assert.equal(
      getEstadoVehiculoInfo(
        { estado_actual: 2, vehiculo_alquilado: 0, vehiculo_reservado: 0 },
        ESTADOS_ESTATICOS
      ).nombre,
      "Listo para alquilar"
    );
  });
});

