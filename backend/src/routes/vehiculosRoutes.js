import { Router } from "express";
import {
  getVehiculos,
  postVehiculo,
  getImagenesVehiculos,
  getVehiculosById,
  updateVehiculo,
  eliminarImagenes,
  getCostosPeriodo,
  getAlquileresPeriodo,
  /*   getAllCostosPeriodo,
  getAllAlquileresPeriodo,
  getAllAmortizaciones, */
  getAmortizacion,
  getCostoNetoVehiculo,
  getSituacionFlota,
  getFichas,
  postImagenesVehiculo,
  postVehiculosMasivos,
  postActualizarKilometraje,
  getObservacionesVehiculo,
  postObservacionVehiculo,
  getRemitos,
  getRemitoById,
  postRemito,
  anularRemito,
  getFacturaVentaVehiculo,
  anularFacturaVentaVehiculo,
  getProximoNroContratoComodato,
  getConcesionarios,
  postConcesionario,
  toggleBloqueoConcesionario,
  deleteConcesionario,
} from "../controllers/vehiculosController.js";
import { upload } from "../middlewares/upload.js";
import { auth } from "../middlewares/auth.js";
import { authorizeAdmin, authorizeRoles } from "../middlewares/roles.js";


const vehiculosRouter = Router();

vehiculosRouter.use((req, res, next) => {
  res.header(
    "Access-Control-Allow-Headers",
    "x-access-token, Origin, Content-Type, Accept"
  );
  next();
});
vehiculosRouter.get(
  "/getVehiculos",
  auth,
  getVehiculos
);
vehiculosRouter.post(
  "/getVehiculosById",
  auth,
  getVehiculosById
);
vehiculosRouter.post(
  "/postVehiculo",
  auth,
  upload.array("images"),
  postVehiculo
);
vehiculosRouter.get(
  "/proximo-nro-comodato",
  auth,
  getProximoNroContratoComodato
);
vehiculosRouter.get("/concesionarios", auth, getConcesionarios);
vehiculosRouter.post("/concesionarios", auth, postConcesionario);
vehiculosRouter.patch(
  "/concesionarios/:id/bloquear",
  auth,
  toggleBloqueoConcesionario
);
vehiculosRouter.delete(
  "/concesionarios/:id",
  auth,
  authorizeAdmin(),
  deleteConcesionario
);
vehiculosRouter.post(
  "/postImagenesVehiculo",
  auth,
  upload.array("images"),
  postImagenesVehiculo
);
vehiculosRouter.post(
  "/postVehiculosMasivos",
  auth,
  upload.single("file"),
  postVehiculosMasivos
);
/* vehiculosRouter.post("/getAllCostosPeriodo", auth, getAllCostosPeriodo);
vehiculosRouter.post("/getAllAlquileresPeriodo", auth, getAllAlquileresPeriodo);
vehiculosRouter.get("/getAllAmortizaciones", auth, getAllAmortizaciones); */

vehiculosRouter.post("/getImagenesVehiculos", auth, getImagenesVehiculos);
vehiculosRouter.post("/eliminarImagenes", auth, authorizeRoles("4"), eliminarImagenes);
vehiculosRouter.post(
  "/updateVehiculo",
  auth,
  updateVehiculo
);
vehiculosRouter.post("/getCostosPeriodo", auth, getCostosPeriodo);
vehiculosRouter.post("/getCostoNetoVehiculo", auth, getCostoNetoVehiculo);
vehiculosRouter.post(
  "/getSituacionFlota",
  auth,
  getSituacionFlota
);
vehiculosRouter.post("/getAlquileresPeriodo", auth, getAlquileresPeriodo);
vehiculosRouter.post("/getAmortizacion", auth, getAmortizacion);
vehiculosRouter.post(
  "/getFichas",
  auth,
  getFichas
);
vehiculosRouter.post(
  "/postActualizarKilometraje",
  auth,
  upload.single("file"),
  postActualizarKilometraje
); 

vehiculosRouter.post("/getObservacionesVehiculo", auth, getObservacionesVehiculo);
vehiculosRouter.post("/postObservacionVehiculo", auth, postObservacionVehiculo);

// Remitos
vehiculosRouter.get("/remitos", auth, getRemitos);
vehiculosRouter.post("/remito/id", auth, getRemitoById);
vehiculosRouter.post("/remito/nuevo", auth, postRemito);
vehiculosRouter.post("/remito/anular", auth, anularRemito);

// Factura Venta Bien de Uso
vehiculosRouter.get("/factura-venta/:id", auth, getFacturaVentaVehiculo);
vehiculosRouter.post("/anular-factura-venta/:id", auth, anularFacturaVentaVehiculo);

export default vehiculosRouter;

