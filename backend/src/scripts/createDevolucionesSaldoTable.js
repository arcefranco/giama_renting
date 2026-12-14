import { giama_renting } from "../../helpers/connection.js";

async function run() {
  try {
    console.log("Creando tabla 'devoluciones_saldo'...");

    await giama_renting.query(`
      CREATE TABLE IF NOT EXISTS devoluciones_saldo (
        id                INT AUTO_INCREMENT PRIMARY KEY,
        id_cliente        INT            NOT NULL,
        fecha             DATE           NOT NULL,
        importe           DECIMAL(15,2)  NOT NULL,
        nro_op_pa6        VARCHAR(50)    NULL,
        observacion       TEXT           NULL,
        usuario_alta      VARCHAR(255)   NOT NULL,
        anulado           TINYINT(1)     NOT NULL DEFAULT 0,
        fecha_anulacion   DATE           NULL,
        motivo_anulacion  TEXT           NULL,
        created_at        DATETIME       NOT NULL DEFAULT NOW(),
        INDEX idx_dev_saldo_cliente (id_cliente),
        INDEX idx_dev_saldo_fecha (fecha),
        INDEX idx_dev_saldo_anulado (anulado)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    console.log("Tabla 'devoluciones_saldo' creada correctamente.");
  } catch (error) {
    console.error("Error al crear la tabla:", error);
  } finally {
    process.exit(0);
  }
}

run();
