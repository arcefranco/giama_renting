import { Sequelize, QueryTypes } from "sequelize";
import dotenv from "dotenv";

dotenv.config();

const isProd = process.argv.includes("--prod") || process.argv.includes("--env=prod");

const host = isProd
  ? process.env.DB_HOST_prod || process.env.DB_HOST
  : process.env.DB_HOST;
const dbName = isProd
  ? process.env.DB_NAME_PROD || "giama_renting"
  : process.env.DB_NAME;

const db = new Sequelize(dbName, process.env.DB_USERNAME, process.env.DB_PASSWORD, {
  host,
  dialect: "mysql",
  timezone: "-03:00",
  dialectOptions: {
    multipleStatements: true,
  },
  logging: false,
});

const ensureColumn = async (table, column, definitionSql) => {
  const existing = await db.query(
    `SELECT COLUMN_NAME
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = ?
       AND COLUMN_NAME = ?`,
    {
      replacements: [table, column],
      type: QueryTypes.SELECT,
    }
  );

  if (existing.length === 0) {
    await db.query(`ALTER TABLE \`${table}\` ADD COLUMN ${definitionSql}`);
    console.log(`Columna '${column}' agregada en '${table}'.`);
  } else {
    console.log(`La columna '${column}' ya existe en '${table}'.`);
  }
};

const runMigration = async () => {
  const targetLabel = isProd ? "PRODUCCIÓN" : "TESTING";
  try {
    console.log(`[${targetLabel}] Conectando a ${host} (BD: ${dbName})...`);
    await db.authenticate();
    console.log(`[${targetLabel}] Conexión establecida.`);

    await ensureColumn(
      "vehiculos",
      "tipo_ingreso",
      "tipo_ingreso ENUM('COMPRA', 'COMODATO') NOT NULL DEFAULT 'COMPRA' AFTER nro_factura_compra"
    );
    await ensureColumn(
      "vehiculos",
      "concesionaria_comodato",
      "concesionaria_comodato VARCHAR(150) NULL DEFAULT NULL AFTER tipo_ingreso"
    );
    await ensureColumn(
      "vehiculos",
      "nro_contrato_comodato",
      "nro_contrato_comodato INT NULL DEFAULT NULL AFTER concesionaria_comodato"
    );

    const nroContratoCol = await db.query(
      `SELECT DATA_TYPE
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'vehiculos'
         AND COLUMN_NAME = 'nro_contrato_comodato'`,
      { type: QueryTypes.SELECT }
    );

    if (nroContratoCol.length > 0 && nroContratoCol[0].DATA_TYPE !== "int") {
      await db.query(
        "ALTER TABLE vehiculos MODIFY COLUMN nro_contrato_comodato INT NULL DEFAULT NULL"
      );
      console.log("Columna 'nro_contrato_comodato' convertida a INT NULL.");
    }

    const nroFacturaCol = await db.query(
      `SELECT COLUMN_TYPE, IS_NULLABLE
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'vehiculos'
         AND COLUMN_NAME = 'nro_factura_compra'`,
      { type: QueryTypes.SELECT }
    );

    if (nroFacturaCol.length > 0 && nroFacturaCol[0].IS_NULLABLE === "NO") {
      await db.query(
        `ALTER TABLE vehiculos MODIFY COLUMN nro_factura_compra ${nroFacturaCol[0].COLUMN_TYPE} NULL DEFAULT NULL`
      );
      console.log("Columna 'nro_factura_compra' actualizada para permitir NULL.");
    } else {
      console.log("La columna 'nro_factura_compra' ya permite NULL.");
    }

    const estadoDevuelto = await db.query(
      "SELECT id, nombre FROM estados_vehiculos WHERE id = 12 OR nombre = 'Devuelto comodato'",
      { type: QueryTypes.SELECT }
    );

    if (estadoDevuelto.length === 0) {
      await db.query(
        "INSERT INTO estados_vehiculos (id, nombre) VALUES (12, 'Devuelto comodato')"
      );
      console.log("Estado 'Devuelto comodato' insertado con ID 12.");
    } else {
      console.log(`Estado existente: ${JSON.stringify(estadoDevuelto)}`);
    }

    await db.query(`
      CREATE TABLE IF NOT EXISTS concesionarios (
        id INT AUTO_INCREMENT PRIMARY KEY,
        nombre VARCHAR(150) NOT NULL UNIQUE,
        activo TINYINT(1) NOT NULL DEFAULT 1
      )
    `);
    console.log("Tabla 'concesionarios' verificada/creada.");

    await ensureColumn(
      "concesionarios",
      "activo",
      "activo TINYINT(1) NOT NULL DEFAULT 1 AFTER nombre"
    );

    const concCol = await db.query(
      `SELECT DATA_TYPE
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'vehiculos'
         AND COLUMN_NAME = 'concesionaria_comodato'`,
      { type: QueryTypes.SELECT }
    );

    if (concCol.length > 0 && concCol[0].DATA_TYPE !== "int") {
      const legacyRows = await db.query(
        `SELECT id, concesionaria_comodato
         FROM vehiculos
         WHERE concesionaria_comodato IS NOT NULL
           AND TRIM(concesionaria_comodato) <> ''`,
        { type: QueryTypes.SELECT }
      );

      for (const row of legacyRows) {
        const val = String(row.concesionaria_comodato).trim();
        if (/^\d+$/.test(val)) continue;
        await db.query("INSERT IGNORE INTO concesionarios (nombre) VALUES (?)", {
          replacements: [val],
        });
        const [conc] = await db.query(
          "SELECT id FROM concesionarios WHERE nombre = ? LIMIT 1",
          { replacements: [val], type: QueryTypes.SELECT }
        );
        if (conc) {
          await db.query(
            "UPDATE vehiculos SET concesionaria_comodato = ? WHERE id = ?",
            { replacements: [String(conc.id), row.id] }
          );
        }
      }

      await db.query(
        `UPDATE vehiculos
         SET concesionaria_comodato = NULL
         WHERE concesionaria_comodato IS NOT NULL
           AND TRIM(concesionaria_comodato) = ''`
      );

      await db.query(
        "ALTER TABLE vehiculos MODIFY COLUMN concesionaria_comodato INT NULL DEFAULT NULL"
      );
      console.log("Columna 'concesionaria_comodato' convertida a INT NULL.");
    }

    const fkExists = await db.query(
      `SELECT CONSTRAINT_NAME
       FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'vehiculos'
         AND COLUMN_NAME = 'concesionaria_comodato'
         AND REFERENCED_TABLE_NAME = 'concesionarios'`,
      { type: QueryTypes.SELECT }
    );

    if (fkExists.length === 0) {
      await db.query(
        `ALTER TABLE vehiculos
         ADD CONSTRAINT fk_vehiculos_concesionaria_comodato
         FOREIGN KEY (concesionaria_comodato) REFERENCES concesionarios(id)
         ON UPDATE CASCADE ON DELETE RESTRICT`
      );
      console.log("Foreign key 'fk_vehiculos_concesionaria_comodato' agregada.");
    } else {
      console.log("La foreign key en 'concesionaria_comodato' ya existe.");
    }

    const verificacionCols = await db.query(
      `SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'vehiculos'
         AND COLUMN_NAME IN ('nro_factura_compra', 'tipo_ingreso', 'concesionaria_comodato', 'nro_contrato_comodato')
       ORDER BY ORDINAL_POSITION`,
      { type: QueryTypes.SELECT }
    );
    const verificacionEstado = await db.query(
      "SELECT id, nombre FROM estados_vehiculos WHERE id = 12",
      { type: QueryTypes.SELECT }
    );

    console.log(`[${targetLabel}] Columnas verificadas:`, verificacionCols);
    console.log(`[${targetLabel}] Estado 12 verificado:`, verificacionEstado);
    console.log(`[${targetLabel}] Migración de comodato finalizada con éxito.`);
  } catch (error) {
    console.error(`[${targetLabel}] Error durante la migración de comodato:`, error);
    process.exitCode = 1;
  } finally {
    await db.close();
  }
};

runMigration();
