import { giama_renting } from "../../helpers/connection.js";
import { QueryTypes } from "sequelize";

async function createTable() {
  try {
    console.log("Creando tabla clientes_observaciones si no existe...");
    await giama_renting.query(
      `
      CREATE TABLE IF NOT EXISTS clientes_observaciones (
        id INT AUTO_INCREMENT PRIMARY KEY,
        cliente_id INT NOT NULL,
        observacion TEXT NOT NULL,
        usuario VARCHAR(100) NULL,
        fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
        usuario_edicion VARCHAR(100) NULL,
        fecha_edicion DATETIME NULL,
        INDEX idx_cliente_id (cliente_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `,
      { type: QueryTypes.RAW }
    );
    console.log("Tabla clientes_observaciones creada / verificada con éxito.");

    console.log("Migrando observaciones iniciales de datero_clientes...");
    const registrosConObs = await giama_renting.query(
      `
      SELECT d.id_cliente, d.observacion_perfil, c.usuario_ultima_modificacion, c.usuario_alta
      FROM datero_clientes d
      INNER JOIN clientes c ON c.id = d.id_cliente
      WHERE d.observacion_perfil IS NOT NULL AND TRIM(d.observacion_perfil) != ''
    `,
      { type: QueryTypes.SELECT }
    );

    let migrados = 0;
    for (const r of registrosConObs) {
      const obsTexto = String(r.observacion_perfil).trim();
      if (!obsTexto) continue;

      const existentes = await giama_renting.query(
        `SELECT id FROM clientes_observaciones WHERE cliente_id = :cliente_id LIMIT 1`,
        { replacements: { cliente_id: r.id_cliente }, type: QueryTypes.SELECT }
      );

      if (!existentes || existentes.length === 0) {
        await giama_renting.query(
          `INSERT INTO clientes_observaciones (cliente_id, observacion, usuario, fecha)
           VALUES (:cliente_id, :observacion, :usuario, NULL)`,
          {
            replacements: {
              cliente_id: r.id_cliente,
              observacion: obsTexto,
              usuario: r.usuario_ultima_modificacion || r.usuario_alta || "Sistema",
            },
            type: QueryTypes.INSERT,
          }
        );
        migrados++;
      }
    }

    console.log(`Migración completada. Registros insertados: ${migrados}`);
    await giama_renting.close();
    process.exit(0);
  } catch (error) {
    console.error("Error al crear la tabla o migrar observaciones de clientes:", error);
    await giama_renting.close().catch(() => {});
    process.exit(1);
  }
}

createTable();

