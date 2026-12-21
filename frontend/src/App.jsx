import { Routes, Route } from "react-router-dom";
import VehiculosForm from './components/Vehiculos/VehiculosForm';
import Login from './components/Login/Login'
import MainLayout from './layouts/MainLayout';
import Home from './components/Home/Home';
import ProtectedRoute from './ProtectedRoute';
import ReporteVehiculos from './components/Vehiculos/ReporteVehiculos';
import ImagenesVehiculo from './components/Vehiculos/ImagenesVehiculo';
import UpdateVehiculo from './components/Vehiculos/UpdateVehiculo/UpdateVehiculo';
import ClientesForm from './components/Clientes/ClientesForm';
import ReporteClientes from './components/Clientes/ReporteClientes';
import ImagenesClientes from './components/Clientes/ImagenesClientes';
import UpdateCliente from './components/Clientes/UpdateCliente';
import AltaCostos from './components/Costos/AltaCostos';
import UpdateConcepto from './components/Costos/UpdateConcepto';
import Ingresos from "./components/Costos/Ingresos";
import FormasDeCobro from './components/Alquileres/FormasDeCobro/FormasDeCobro';
import AlquileresForm from './components/Alquileres/AlquileresForm/AlquileresForm';
import FichaVehiculo from './components/Vehiculos/FichaVehiculo/FichaVehiculo';
import ReporteFichasVehiculos from './components/Vehiculos/FichaVehiculo/ReporteFichasVehiculos';
import ReporteAlquileres from './components/Alquileres/ReporteAlquileres/ReporteAlquileres';
import AltaUsuario from './components/Usuarios/AltaUsuario/AltaUsuario';
import AltaPassword from './components/Usuarios/Password/AltaPassword';
import RecoveryPass from './components/Usuarios/Password/RecoveryPass';
import ReporteUsuarios from './components/Usuarios/ReporteUsuarios';
import ContratoAlquiler from './components/Alquileres/ContratoAlquiler/ContratoAlquiler';
import ContratoDigital from './components/Alquileres/ContratoDigital/ContratoDigital';
import ContratosDigitalesListado from './components/Alquileres/ContratoDigital/ContratosDigitalesListado';
import ReporteContratos from './components/Alquileres/ReporteContratos/ReporteContratos';
import SituacionFlota from './components/Vehiculos/SituacionFlota/SituacionFlota';
import ImportacionMasiva from './components/Vehiculos/ImportacionMasiva';
import Remitos from './components/Vehiculos/Remitos/Remitos';
import SiniestrosListado from './components/Vehiculos/Siniestros/SiniestrosListado';
import SiniestrosInspeccion from './components/Vehiculos/Siniestros/SiniestrosInspeccion';

import PrivateRoute from "./utils/PrivateRoute";
import Unauthorized from "./utils/Unauthorized";
import AdminRoute from "./utils/AdminRoute";
import Egresos from "./components/Costos/Egresos";
import Modelos from "./components/Parametros/Modelos/Modelos";
import ProveedoresGPS from "./components/Parametros/ProveedoresGPS/ProveedoresGPS";
import ProveedoresVehiculos from "./components/Parametros/ProveedoresVehiculos/ProveedoresVehiculos";
import Sucursales from "./components/Parametros/Sucursales/Sucursales";
import UpdateProveedorGPS from "./components/Parametros/ProveedoresGPS/UpdateProveedorGPS";
import UpdateModelo from "./components/Parametros/Modelos/UpdateModelo";
import UpdateSucursal from "./components/Parametros/Sucursales/UpdateSucursal";
import ReporteRecibos from "./components/Recibos/ReporteRecibos";
import UpdateContrato from "./components/Alquileres/ContratoAlquiler/UpdateContrato";
import RecibosFormaCobro from "./components/Recibos/RecibosFormaCobro";
import Prorrateo from "./components/Costos/Prorrateo";
import PagosClientes from "./components/PagosClientes/PagosClientes"
import FichaCtaCte from "./components/PagosClientes/FichaCtaCte";
import Devoluciones from "./components/PagosClientes/Devoluciones";
import IngresosSeguros from "./components/Costos/IngresosSeguros";
import Alertas from "./components/Usuarios/Alertas/Alertas";
import ImportacionesMultas from "./components/Costos/ImportacionesMultas";
import ImportacionesTelepases from "./components/Costos/ImportacionesTelepases";
import ImportacionesCabify from "./components/Costos/ImportacionesCabify";
import ReporteAsientos from "./components/Auditoria/ReporteAsientos";
import ReporteFacturas from "./components/Auditoria/ReporteFacturas";
import NotFound from "./utils/NotFound";
function App() {

  return (
    <Routes>
      {/* Rutas sin header */}
      <Route path="/" element={<Login />} />
      <Route path="/password/:token" element={<AltaPassword />} />
      <Route path="/recovery" element={<RecoveryPass />} />
      {/* Rutas con header y protección */}

      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route path="/unauthorized" element={<Unauthorized />} />
          <Route path="/home" element={<Home />} />
          <Route element={<PrivateRoute allowedRoles={["1", "2"]} />}>
            <Route path='/usuarios/alta' element={<AltaUsuario />} />
            {(import.meta.env.VITE_APP_ENV || "").trim().toLowerCase() === "testing" && (
              <>
                <Route path='/auditoria/asientos' element={<ReporteAsientos />} />
                <Route path='/auditoria/facturas' element={<ReporteFacturas />} />
              </>
            )}
          </Route>
          <Route element={<AdminRoute />}>
            <Route path='/usuarios/alertas' element={<Alertas />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["1", "2"]} />}>
            <Route path="/vehiculos" element={<VehiculosForm />} />
          </Route>
          <Route path="/vehiculosReporte" element={<ReporteVehiculos />} />
          <Route element={<PrivateRoute allowedRoles={["3", "4"]} />}>
            <Route path='/vehiculos/imagenes/:id' element={<ImagenesVehiculo />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2", "4"]} />}>
            <Route path='/vehiculos/actualizar/:id' element={<UpdateVehiculo />} />
          </Route>
          <Route path='/vehiculos/ficha/:id' element={<FichaVehiculo />} />
          <Route path='/vehiculos/ficha/:id/:anio/:mes' element={<FichaVehiculo />} />
          <Route path='/vehiculos/ficha/reporte' element={<ReporteFichasVehiculos />} />
          <Route path="/vehiculos/situacionFlota" element={<SituacionFlota />} />
          <Route element={<PrivateRoute allowedRoles={["1", "2", "4", "5", "6"]} />}>
            <Route path="/vehiculos/remitos" element={<Remitos />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["1", "2", "4", "6", "7"]} />}>
            <Route path="/vehiculos/siniestros" element={<SiniestrosListado />} />
            <Route path="/vehiculos/siniestros/nuevo" element={<SiniestrosInspeccion />} />
            <Route path="/vehiculos/siniestros/:id" element={<SiniestrosInspeccion />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["1"]} />}>
            <Route path="/vehiculos/importacionMasiva" element={<ImportacionMasiva />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["3", "4"]} />}>
            <Route path="/clientes" element={<ClientesForm />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2", "3", "4"]} />}>
            <Route path='/clientesReporte' element={<ReporteClientes />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["3", "4"]} />}>
            <Route path='/clientes/imagenes/:id' element={<ImagenesClientes />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["3"]} />}>
            <Route path='/clientes/actualizar/:id' element={<UpdateCliente />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2"]} />}>
            <Route path='/costos/alta/ingresos' element={<AltaCostos />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2", "3", "4", "5"]} />}>
            <Route path="/pagosClientes/:id" element={<PagosClientes />} />
            <Route path="/pagosClientes" element={<PagosClientes />} />
            <Route path="/fichaCtaCte" element={<FichaCtaCte />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2"]} />}>
            <Route path='/costos/alta/egresos' element={<AltaCostos />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2"]} />}>
            <Route path='/costos/conceptos/:id' element={<UpdateConcepto />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2"]} />}>
            <Route path='/costos/ingresos' element={<Ingresos />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2"]} />}>
            <Route path='/costos/egresos' element={<Egresos />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2"]} />}>
            <Route path='/costos/ingresos/:id' element={<Ingresos />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2"]} />}>
            <Route path='/costos/egresos/:id' element={<Egresos />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2", "4"]} />}>
            <Route path='/costos/importaciones' element={<ImportacionesMultas />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2"]} />}>
            <Route path='/costos/importacionTelepases' element={<ImportacionesTelepases />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2"]} />}>
            <Route path='/costos/pagos_cabify' element={<ImportacionesCabify />} />
          </Route>

          <Route element={<PrivateRoute allowedRoles={["2"]} />}>
            <Route path='/costos/prorrateo' element={<Prorrateo />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2"]} />}>
            <Route path='/costos/ingresos_seguros' element={<IngresosSeguros />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2"]} />}>
            <Route path='/costos/devoluciones' element={<Devoluciones />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2"]} />}>
            <Route path='/alquileres/contrato' element={<ContratoAlquiler />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["1", "2", "4", "5", "6"]} />}>
            <Route path='/alquileres/contrato-digital' element={<ContratoDigital />} />
            <Route path='/alquileres/contrato-digital/:idContrato' element={<ContratoDigital />} />
            <Route path='/alquileres/contrato-digital/ver/:idDigital' element={<ContratoDigital />} />
            <Route path='/alquileres/contratos-digitales/listado' element={<ContratosDigitalesListado />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2", "6"]} />}>
            <Route path='/contrato/actualizar/:id' element={<UpdateContrato />} />
            <Route path='/contrato/actualizar/:id/:vehiculo' element={<UpdateContrato />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2"]} />}>
            <Route path='/alquileres/:idContrato' element={<AlquileresForm key={location.pathname} />} />
            <Route path='/alquileres/formasDeCobro' element={<FormasDeCobro />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2", "3", "4", "5"]} />}>
            <Route path="/recibos/reporte" element={<ReporteRecibos />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["5"]} />}>
            <Route path="/recibos_formas_cobro" element={<RecibosFormaCobro />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2", "3", "5"]} />}>
            <Route path='/alquileres/reporte' element={<ReporteAlquileres />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2", "3", "5", "6"]} />}>
            <Route path='/alquileres/contrato/reporte' element={<ReporteContratos />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["2", "3", "5"]} />}>
            <Route path='/alquileres/contrato/reporte/a-vencer' element={<ReporteContratos />} />
          </Route>

          <Route element={<PrivateRoute allowedRoles={["1"]} />}>
            <Route path='/parametros/proveedoresGPS' element={<ProveedoresGPS />} />
            <Route path='/parametros/proveedoresGPS/:id' element={<UpdateProveedorGPS />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["1", "2"]} />}>
            <Route path='/parametros/modelos' element={<Modelos />} />
            <Route path='/parametros/modelos/:id' element={<UpdateModelo />} />
            <Route path='/parametros/proveedoresVehiculos' element={<ProveedoresVehiculos />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["1", "4"]} />}>
            <Route path='/parametros/sucursales' element={<Sucursales />} />
            <Route path='/parametros/sucursales/:id' element={<UpdateSucursal />} />
          </Route>
          <Route element={<PrivateRoute allowedRoles={["1", "2"]} />}>
            <Route path='/usuarios/reporte' element={<ReporteUsuarios />} />
          </Route>

          <Route path='*' element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  );
}

export default App
