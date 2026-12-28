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

const CODIGOS_INICIALES = [11, 111, 177, 180, 190, 214];

const runMigration = async () => {
  const targetLabel = isProd ? "PRODUCCIÓN" : "TESTING";
  try {
    console.log(`[${targetLabel}] Conectando a ${host} (BD: ${dbName})...`);
    await db.authenticate();
    console.log(`[${targetLabel}] Conexión establecida.`);

    await db.query(`
      CREATE TABLE IF NOT EXISTS proveedores_vehiculos (
        id INT AUTO_INCREMENT PRIMARY KEY,
        codigo_proveedor INT NOT NULL UNIQUE,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log(`[${targetLabel}] Tabla 'proveedores_vehiculos' verificada/creada.`);

    for (const codigo of CODIGOS_INICIALES) {
      await db.query(
        "INSERT IGNORE INTO proveedores_vehiculos (codigo_proveedor) VALUES (?)",
        { replacements: [codigo] }
      );
    }

    const rows = await db.query(
      "SELECT codigo_proveedor FROM proveedores_vehiculos ORDER BY codigo_proveedor ASC",
      { type: QueryTypes.SELECT }
    );
    console.log(
      `[${targetLabel}] Códigos registrados:`,
      rows.map((r) => r.codigo_proveedor)
    );
  } catch (error) {
    console.error(`[${targetLabel}] Error durante la migración:`, error);
    process.exitCode = 1;
  } finally {
    await db.close();
  }
};

runMigration();

