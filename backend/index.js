import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import vehiculosRouter from "./src/routes/vehiculosRoutes.js";
import generalesRouter from "./src/routes/generalesRoutes.js";
import loginRouter from "./src/routes/loginRoutes.js";
import clientesRouter from "./src/routes/clientesRoutes.js";
import costosRouter from "./src/routes/costosRoutes.js";
import alquileresRouter from "./src/routes/alquileresRoutes.js";
import recibosRouter from "./src/routes/recibosRoutes.js";
import parametrosRouter from "./src/routes/parametrosRoutes.js";
import ctacteRouter from "./src/routes/ctacteRoutes.js";
import usuariosRouter from "./src/routes/usuariosRoutes.js";
import auditoriaRouter from "./src/routes/auditoriaRoutes.js";
import siniestrosRouter from "./src/routes/siniestrosRoutes.js";
import contratoDigitalRouter from "./src/routes/contratoDigitalRoutes.js";

dotenv.config();

const isDev = process.env.NODE_ENV === "development";
if (!isDev) {
  const noop = () => {};
  console.log = noop;
  console.info = noop;
  console.debug = noop;
  console.warn = noop;
}

const app = express();
const allowedOrigins = [
  process.env.HOST,
  process.env.DNS,
];

const corsOptions = {
  origin: function (origin, callback) {
      // Permitir requests sin origin (como Postman o servidores internos)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error("Not allowed by CORS"));
    },
  credentials: true, // Permite envío de cookies
};
app.use(cors(corsOptions));
app.use(cookieParser());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));
app.listen(process.env.PORT, (error) => {
  if (!error) console.log("Escuchando en puerto: " + process.env.PORT);
  else console.error("Ocurrió un error: ", error);
});
app.get("/", (req, res) => {
  return res.send("API giama_renting");
});
app.use("/login", loginRouter);
app.use("/public", express.static("public"));
/*SOLO ADMIN app.use(auth);
app.use(authorizeAdmin()); */
app.use("/generales", generalesRouter);
app.use("/vehiculos", vehiculosRouter);
app.use("/clientes", clientesRouter);
app.use("/costos", costosRouter);
app.use("/alquileres", alquileresRouter);
app.use("/recibos", recibosRouter);
app.use("/parametros", parametrosRouter);
app.use("/ctacte", ctacteRouter);
app.use("/usuarios", usuariosRouter);
app.use("/auditoria", auditoriaRouter);
app.use("/siniestros", siniestrosRouter);
app.use("/contratos-digitales", contratoDigitalRouter);