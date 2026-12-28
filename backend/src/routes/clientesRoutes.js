import { Router } from "express";
import { upload } from "../middlewares/upload.js";
import {
  getClientes,
  postCliente,
  getClientesById,
  getImagenesClientes,
  eliminarImagenes,
  updateCliente,
  getDateroByIdCliente,
  getEstadoCliente,
  postImagenesCliente,
  getObservacionesCliente,
  postObservacionCliente,
  updateObservacionCliente,
  /*   postClientesMasivo, */
} from "../controllers/clientesController.js";
import { auth } from "../middlewares/auth.js";

const clientesRouter = Router();
clientesRouter.use((req, res, next) => {
  res.header(
    "Access-Control-Allow-Headers",
    "x-access-token, Origin, Content-Type, Accept"
  );
  next();
});
clientesRouter.post(
  "/postCliente",
  upload.array("images"),
  auth,
  postCliente
);
clientesRouter.post(
  "/postImagenesCliente",
  upload.array("images"),
  auth,
  postImagenesCliente
);
clientesRouter.get(
  "/getClientes",
  auth,
  getClientes
);
clientesRouter.post("/getclientesById", auth,   getClientesById);
clientesRouter.post("/getDateroByIdCliente", auth,   getDateroByIdCliente);
clientesRouter.post("/getEstadoCliente", auth,   getEstadoCliente);
clientesRouter.post("/getImagenesclientes", auth,   getImagenesClientes);
clientesRouter.post("/eliminarImagenes", auth, eliminarImagenes);
clientesRouter.post("/updateCliente", auth, updateCliente);
clientesRouter.post("/getObservacionesCliente", auth, getObservacionesCliente);
clientesRouter.post("/postObservacionCliente", auth, postObservacionCliente);
clientesRouter.post("/updateObservacionCliente", auth, updateObservacionCliente);
/* clientesRouter.post(
  "/postClientesMasivo",
  upload.single("file"),
  postClientesMasivo
); */
export default clientesRouter;
