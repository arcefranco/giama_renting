import React, { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { ToastContainer, toast } from 'react-toastify';
import { ClipLoader } from 'react-spinners';
import DataGrid, { Column, SearchPanel, Paging } from 'devextreme-react/data-grid';
import Swal from 'sweetalert2';
import styles from './../Parametros.module.css';
import { getProveedores } from '../../../reducers/Generales/generalesSlice';
import {
  getProveedoresVehiculoParam,
  postProveedorVehiculo,
  deleteProveedorVehiculo,
} from '../../../reducers/Parametros/parametrosService';
import TableActionButton from '../../TableActionButton/TableActionButton';

const INITIAL_NUEVO = {
  RazonSocial: '',
  Cuit: '',
  TipoResponsable: '1',
  Domicilio: '',
  Localidad: 'CABA',
  CodPostal: '',
  Telefonos: '',
  NroInscripcionIIBB: '',
  AdmiteCircuitoComplementario: false,
};

const ProveedoresVehiculos = () => {
  const dispatch = useDispatch();
  const { proveedores } = useSelector((state) => state.generalesReducer);

  const [habilitados, setHabilitados] = useState([]);
  const [tiposResponsable, setTiposResponsable] = useState([]);
  const [codigoSeleccionado, setCodigoSeleccionado] = useState('');
  const [loading, setLoading] = useState(false);
  const [mostrarNuevo, setMostrarNuevo] = useState(false);
  const [nuevoForm, setNuevoForm] = useState(INITIAL_NUEVO);

  const cargarDatos = async () => {
    setLoading(true);
    try {
      const [resParam] = await Promise.all([
        getProveedoresVehiculoParam(),
        dispatch(getProveedores()),
      ]);
      if (resParam?.status) {
        setHabilitados(resParam.data?.data || []);
        setTiposResponsable(resParam.data?.tiposResponsable || []);
      } else if (resParam?.message) {
        toast.error(resParam.message);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const codigosHabilitadosSet = new Set(
    habilitados.map((p) => Number(p.Codigo))
  );
  const disponibles = (proveedores || [])
    .filter((p) => !codigosHabilitadosSet.has(Number(p.Codigo)))
    .sort((a, b) =>
      String(a.RazonSocial || '').localeCompare(String(b.RazonSocial || ''))
    );

  const handleHabilitarExistente = async (e) => {
    e.preventDefault();
    if (!codigoSeleccionado) return;
    setLoading(true);
    try {
      const res = await postProveedorVehiculo({
        codigo_proveedor: Number(codigoSeleccionado),
      });
      if (res?.status) {
        toast.success(res.message);
        setCodigoSeleccionado('');
        await cargarDatos();
      } else {
        toast.error(res?.message || 'No se pudo habilitar el proveedor');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCrearYHabilitar = async (e) => {
    e.preventDefault();
    if (!nuevoForm.RazonSocial.trim() || !nuevoForm.Cuit.trim()) {
      toast.error('Debe completar Razón Social y CUIT');
      return;
    }
    setLoading(true);
    try {
      const res = await postProveedorVehiculo({
        nuevo: true,
        ...nuevoForm,
      });
      if (res?.status) {
        toast.success(res.message);
        setNuevoForm(INITIAL_NUEVO);
        setMostrarNuevo(false);
        await cargarDatos();
      } else {
        toast.error(res?.message || 'No se pudo crear el proveedor');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleQuitar = async (data) => {
    const row = data.data;
    const confirm = await Swal.fire({
      title: `¿Quitar a "${row.RazonSocial}"?`,
      text: 'Dejará de aparecer en el alta de vehículos (no se elimina de PA7).',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#b91c1c',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Quitar',
      cancelButtonText: 'Cancelar',
    });
    if (!confirm.isConfirmed) return;

    setLoading(true);
    try {
      const res = await deleteProveedorVehiculo({
        codigo_proveedor: row.Codigo,
      });
      if (res?.status) {
        toast.success(res.message);
        await cargarDatos();
      } else {
        toast.error(res?.message || 'No se pudo quitar el proveedor');
      }
    } finally {
      setLoading(false);
    }
  };

  const renderQuitarCell = (data) => (
    <TableActionButton variant="danger" onClick={() => handleQuitar(data)}>
      Quitar
    </TableActionButton>
  );

  return (
    <div>
      <div className={styles.container}>
        <ToastContainer />
        {loading && (
          <div className={styles.spinnerOverlay}>
            <ClipLoader size={60} color="#800020" loading={true} />
            <p className={styles.loadingText}>Cargando...</p>
          </div>
        )}
        <h2>Proveedores de Vehículos (PA7)</h2>
        <button onClick={cargarDatos} className={styles.refreshButton}>
          🔄 Actualizar
        </button>

        <DataGrid
          className={styles.dataGrid}
          style={{ fontFamily: 'IBM', fontSize: '12px' }}
          dataSource={habilitados}
          keyExpr="Codigo"
          showBorders={true}
          rowAlternationEnabled={true}
          allowColumnResizing={true}
          columnAutoWidth={true}
          height="45vh"
        >
          <SearchPanel visible={true} highlightCaseSensitive={true} />
          <Paging defaultPageSize={10} />
          <Column dataField="Codigo" caption="Código" width={90} />
          <Column dataField="RazonSocial" caption="Razón Social" />
          <Column dataField="Cuit" caption="CUIT" width={130} />
          <Column dataField="TipoResponsableDesc" caption="Tipo Responsable" />
          <Column
            name="quitarBtn"
            width={110}
            caption=""
            alignment="center"
            cellRender={renderQuitarCell}
          />
        </DataGrid>
      </div>

      <div className={styles.container}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <h2 style={{ margin: 0 }}>Habilitar proveedor existente de PA7</h2>
          <button
            type="button"
            className={styles.sendBtn}
            style={{ width: 'auto', padding: '0 14px', marginTop: 0 }}
            onClick={() => setMostrarNuevo((prev) => !prev)}
          >
            {mostrarNuevo ? 'Volver a existentes' : '+ Nuevo proveedor en PA7'}
          </button>
        </div>

        {!mostrarNuevo ? (
          <form onSubmit={handleHabilitarExistente} className={styles.form} style={{ marginTop: '1rem' }}>
            <div className={styles.inputContainer} style={{ width: '24rem' }}>
              <span>Proveedor (c_proveedores)</span>
              <select
                value={codigoSeleccionado}
                onChange={(e) => setCodigoSeleccionado(e.target.value)}
                style={{ width: '100%' }}
              >
                <option value="">Seleccionar proveedor...</option>
                {disponibles.map((p) => (
                  <option key={p.Codigo} value={p.Codigo}>
                    {p.Codigo} - {p.RazonSocial}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ display: 'flex', alignItems: 'center' }}>
              <button
                type="submit"
                className={styles.sendBtn}
                style={{ width: 'auto', padding: '0 16px' }}
                disabled={!codigoSeleccionado || loading}
              >
                Habilitar
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleCrearYHabilitar} className={styles.form} style={{ marginTop: '1rem' }}>
            <div className={styles.inputContainer}>
              <span>Razón Social *</span>
              <input
                type="text"
                maxLength={60}
                value={nuevoForm.RazonSocial}
                onChange={(e) => setNuevoForm({ ...nuevoForm, RazonSocial: e.target.value })}
              />
            </div>
            <div className={styles.inputContainer}>
              <span>CUIT * (ej: 30-71021628-9)</span>
              <input
                type="text"
                maxLength={13}
                value={nuevoForm.Cuit}
                onChange={(e) => setNuevoForm({ ...nuevoForm, Cuit: e.target.value })}
              />
            </div>
            <div className={styles.inputContainer}>
              <span>Tipo Responsable *</span>
              <select
                value={nuevoForm.TipoResponsable}
                onChange={(e) => setNuevoForm({ ...nuevoForm, TipoResponsable: e.target.value })}
              >
                {tiposResponsable.map((t) => (
                  <option key={t.Codigo} value={t.Codigo}>
                    {t.Descripcion}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.inputContainer}>
              <span>Domicilio</span>
              <input
                type="text"
                maxLength={50}
                value={nuevoForm.Domicilio}
                onChange={(e) => setNuevoForm({ ...nuevoForm, Domicilio: e.target.value })}
              />
            </div>
            <div className={styles.inputContainer}>
              <span>Localidad</span>
              <input
                type="text"
                maxLength={20}
                value={nuevoForm.Localidad}
                onChange={(e) => setNuevoForm({ ...nuevoForm, Localidad: e.target.value })}
              />
            </div>
            <div className={styles.inputContainer}>
              <span>Código Postal</span>
              <input
                type="text"
                maxLength={8}
                value={nuevoForm.CodPostal}
                onChange={(e) => setNuevoForm({ ...nuevoForm, CodPostal: e.target.value })}
              />
            </div>
            <div className={styles.inputContainer}>
              <span>Teléfonos</span>
              <input
                type="text"
                maxLength={50}
                value={nuevoForm.Telefonos}
                onChange={(e) => setNuevoForm({ ...nuevoForm, Telefonos: e.target.value })}
              />
            </div>
            <div className={styles.inputContainer}>
              <span>Nro. Inscripción IIBB</span>
              <input
                type="text"
                maxLength={20}
                value={nuevoForm.NroInscripcionIIBB}
                onChange={(e) => setNuevoForm({ ...nuevoForm, NroInscripcionIIBB: e.target.value })}
              />
            </div>
            <div className={styles.inputContainer} style={{ justifyContent: 'center' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={nuevoForm.AdmiteCircuitoComplementario}
                  onChange={(e) =>
                    setNuevoForm({ ...nuevoForm, AdmiteCircuitoComplementario: e.target.checked })
                  }
                />
                Admite circuito 2
              </label>
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'center' }}>
              <button
                type="submit"
                className={styles.sendBtn}
                style={{ width: 'auto', padding: '0 20px' }}
                disabled={loading}
              >
                Crear y habilitar
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default ProveedoresVehiculos;

