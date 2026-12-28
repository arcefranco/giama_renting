import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import DataGrid, { Column, Scrolling, Export, SearchPanel, FilterRow, HeaderFilter, Paging } from "devextreme-react/data-grid"
import { getClientes } from '../../reducers/Clientes/clientesSlice';
import { getTiposDocumento, getTiposResponsable, getProvincias } from '../../reducers/Generales/generalesSlice.js';
import styles from "./ReporteClientes.module.css"
import { locale } from 'devextreme/localization';
import 'devextreme/dist/css/dx.carmine.css';
import { ClipLoader } from "react-spinners";
import sinResolucionIcon from "../../assets/sin_resolucion.png"
import rechazadoIcon from "../../assets/rechazado.png"
import aprobadoIcon from "../../assets/aprobado.png"
import { ToastContainer } from 'react-toastify';
import { useToastFeedback } from '../../customHooks/useToastFeedback.jsx';
import { reset } from '../../reducers/Costos/costosSlice.js';
import ReportHeader from '../ReportHeader/ReportHeader';
import TableActionButton from '../TableActionButton/TableActionButton';
import ObservacionesClienteModal from './ObservacionesClienteModal/ObservacionesClienteModal';
const ReporteClientes = () => {
  const dispatch = useDispatch();
  const [modalObservacionesOpen, setModalObservacionesOpen] = useState(false);
  const [clienteSeleccionado, setClienteSeleccionado] = useState(null);
  useEffect(() => {
    Promise.all([
      dispatch(getClientes()),
      dispatch(getTiposResponsable()),
      dispatch(getTiposDocumento()),
      dispatch(getProvincias()),
      locale('es')
    ])

  }, [])
  const {
    clientes,
    message,
    isError,
    isSuccess,
    isLoading
  } = useSelector((state) => state.clientesReducer)
  
  const { roles } = useSelector((state) => state.loginReducer);
  const userRoles = roles ? roles.split(",") : [];
  useToastFeedback({
    isError,
    isSuccess,
    message,
    resetAction: reset
  })
  
  const {
    provincias,
    tipos_responsable,
    tipos_documento
  } = useSelector((state) => state.generalesReducer)

  const handleActualizar = () => {
    dispatch(getClientes())
  }
  const getTipoDocumento = (id) => {

    const tipoDoc = tipos_documento.find((m) => m.id === id);
    return tipoDoc ? tipoDoc.nombre : id;
  }

  const getTipoResponsableCell = (id) => {
    const tipoRes = tipos_responsable.find((m) => m.id == id);
    return tipoRes ? tipoRes.nombre : id;
  }

  const getProvinciasCell = (id) => {
    const provincia = provincias.find((m) => m.id === id);
    return provincia ? provincia.nombre : id;
  }
  const renderFecha = (data) => {
    if (data.value) {
      let fechaSplit = data?.value?.split("-")
      return `${fechaSplit[2]}/${fechaSplit[1]}/${fechaSplit[0]}`

    }
  }
  const renderFechaHora = (data) => {
    const valor = data.value;
    if (valor) {
      const fecha = new Date(valor);
      if (!isNaN(fecha)) {
        return fecha.toLocaleString("es-AR", {
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit"
        });
      }
      return valor;
    }
  }
  const handleOpenObservaciones = (clienteData) => {
    setClienteSeleccionado(clienteData);
    setModalObservacionesOpen(true);
  };
  const renderObservacionesCell = (data) => {
    return (
      <TableActionButton
        variant="neutral"
        onClick={() => handleOpenObservaciones(data.data)}
      >
        Observaciones
      </TableActionButton>
    );
  };
  const renderCtaCteCell = (data) => {
    if (!userRoles.includes("1") && !userRoles.includes("2")) return null;
    return (
      <TableActionButton
        variant="brand"
        onClick={() => window.open(`${import.meta.env.VITE_BASENAME}pagosClientes/${data.data.id}`, '_blank')}
      >
        Ver Cta Cte
      </TableActionButton>
    );
  };
  const renderImagenesCell = (data) => {
    return (
      <TableActionButton
        variant="neutral"
        onClick={() => window.open(`${import.meta.env.VITE_BASENAME}clientes/imagenes/${data.data.id}`, '_blank')}
      >
        Ver imágenes
      </TableActionButton>
    );
  };
  const renderModificarCell = (data) => {
    if (!userRoles.includes("1") && !userRoles.includes("3")) return null;
    return (
      <TableActionButton
        variant="primary"
        onClick={() => window.open(`${import.meta.env.VITE_BASENAME}clientes/actualizar/${data.data.id}`, '_blank')}
      >
        Modificar
      </TableActionButton>
    );
  };
  const renderImprimirCell = (data) => {
    return (
      <TableActionButton
        variant="success"
        onClick={() => window.open(`${import.meta.env.VITE_BASENAME}clientes/actualizar/${data.data.id}?imprimir=true`, '_blank')}
      >
        Imprimir
      </TableActionButton>
    );
  };
  const renderResolucion = ({ data }) => {
    const valor = data.resolucion_datero;

    const opciones = {
      0: { label: 'Pendiente de aprobación', icon: sinResolucionIcon },
      1: { label: 'Aprobado', icon: aprobadoIcon },
      2: { label: 'Rechazado', icon: rechazadoIcon }
    };

    const seleccion = opciones[valor] || { label: 'Desconocido', icon: sinResolucionIcon };

    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <img src={seleccion.icon} alt={seleccion.label} style={{ width: 20, height: 20 }} />
        <span>{seleccion.label}</span>
      </div>
    );
  };
  return (
    <div className={styles.container}>
      <ToastContainer />
      {isLoading && (
        <div className={styles.spinnerOverlay}>
          <ClipLoader
            size={60}
            color="#800020" // bordó
            loading={true}
          />
          <span className={styles.loadingText}>Cargando clientes...</span>
        </div>
      )}
      <ReportHeader
        title="Reporte de clientes ingresados"
        onRefresh={handleActualizar}
        isLoading={isLoading}
      />
      <DataGrid
        className={styles.dataGrid}
        dataSource={clientes || []}
        showBorders={true}
        style={{ fontFamily: "IBM" }}
        rowAlternationEnabled={true}
        allowColumnResizing={true}
        columnAutoWidth={true}
        height={700}> 
        <SearchPanel visible={true} highlightCaseSensitive={true} />
        <FilterRow visible={true} />
        <HeaderFilter visible={true} />
        <Export enabled={true} allowExportSelectedData={true} />
        <Scrolling mode="standard" />
        <Paging defaultPageSize={15} />
        <Column dataField="id" caption="ID" width={60} />
        <Column dataField="nombre" caption="Nombre" width={110} />
        <Column dataField="apellido" caption="Apellido" width={85} />
        <Column dataField="razon_social" caption="Razón social" width={85} />
        <Column dataField="fecha_nacimiento" alignment="center"
          cellRender={renderFecha}
          caption="Nacimiento" width={110} />
        <Column dataField="nacionalidad" caption="Nacionalidad" width={90} />
        <Column dataField="tipo_contribuyente" caption="Tipo responsable"
          cellRender={({ data }) => getTipoResponsableCell(data["tipo_contribuyente"])}
          width={140} />
        <Column dataField="tipo_documento"
          cellRender={({ data }) => getTipoDocumento(data["tipo_documento"])}
          caption="Tipo documento" width={90} />
        <Column dataField="nro_documento" caption="Nro. documento" width={90} />
        <Column dataField="doc_expedido_por" caption="Doc. exp. por" width={90} />
        <Column dataField="licencia" caption="Licencia" width={90} />
        <Column dataField="lic_expedida_por" caption="Lic. exp. por" width={90} />
        <Column dataField="fecha_vencimiento_licencia"
          cellRender={renderFecha} alignment="center"
          caption="Vencimiento (licencia)" width={120} />
        <Column dataField="direccion" caption="Dirección" width={90} />
        <Column dataField="nro_direccion" caption="Nro. dirección" width={90} />
        <Column dataField="piso" caption="Piso" width={60} />
        <Column dataField="depto" caption="Depto." width={60} />
        <Column dataField="codigo_postal" caption="Código postal" width={90} />
        <Column dataField="provincia" caption="Provincia"
          cellRender={({ data }) => getProvinciasCell(data["provincia"])}
          width={100} />
        <Column dataField="ciudad" caption="Ciudad" width={110} />
        <Column dataField="celular" caption="Celular" width={90} />
        <Column dataField="telefono_alternativo" caption="Tél. alternativo" width={90} />
        <Column dataField="mail" caption="Mail" width={90} />
        <Column dataField="notas" caption="Notas" width={200} />
        <Column dataField="resolucion_datero" caption="Res. datero" width={200} cellRender={renderResolucion} />
        <Column dataField="usuario_alta" caption="Usuario alta" width={200} />
        <Column dataField="usuario_ultima_modificacion" caption="Últ. mod. por" width={150} />
        <Column dataField="fecha_ultima_modificacion" cellRender={renderFechaHora} alignment="center" caption="Fecha últ. mod." width={150} />
        <Column dataField="id" caption="" name="observacionesBtn" width={115} alignment="center" cellRender={renderObservacionesCell} />
        <Column dataField="id" caption="" name="btn1" width={100} alignment="center" cellRender={renderCtaCteCell} />
        <Column dataField="id" caption="" name="btn2" width={100} alignment="center" cellRender={renderImagenesCell} />
        <Column dataField="id" width={100} name="btn3" caption="" alignment="center" cellRender={renderModificarCell} />
        <Column
          dataField="id"
          name="btn4"
          caption="Imprimir"
          width={100}
          alignment="center"
          cellRender={renderImprimirCell}
        />
      </DataGrid>
      <ObservacionesClienteModal
        isOpen={modalObservacionesOpen}
        onClose={() => setModalObservacionesOpen(false)}
        cliente={clienteSeleccionado}
      />
    </div>
  )
}

export default ReporteClientes