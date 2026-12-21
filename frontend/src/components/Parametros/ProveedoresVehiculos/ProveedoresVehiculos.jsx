import React, { useState, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { ToastContainer, toast } from 'react-toastify';
import { ClipLoader } from 'react-spinners';
import DataGrid, { Column, SearchPanel, Paging } from 'devextreme-react/data-grid';
import Select from 'react-select';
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
  const [modalOpen, setModalOpen] = useState(false);
  const [modoNuevo, setModoNuevo] = useState(false);
  const [nuevoForm, setNuevoForm] = useState(INITIAL_NUEVO);

  const cerrarModal = () => {
    setModalOpen(false);
    setModoNuevo(false);
    setCodigoSeleccionado('');
    setNuevoForm(INITIAL_NUEVO);
  };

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

  const opcionesProveedores = disponibles.map((p) => ({
    value: String(p.Codigo),
    label: `${p.Codigo} - ${p.RazonSocial}`,
  }));

  const opcionSeleccionada =
    opcionesProveedores.find((opt) => opt.value === String(codigoSeleccionado)) || null;

  const selectStyles = {
    control: (base, state) => ({
      ...base,
      minHeight: '38px',
      border: 'none',
      borderBottom: `2px solid ${state.isFocused ? '#a52a2a' : '#800000'}`,
      borderRadius: 0,
      boxShadow: 'none',
      backgroundColor: 'transparent',
      fontSize: '14px',
      '&:hover': { borderBottomColor: '#a52a2a' },
    }),
    menuPortal: (base) => ({ ...base, zIndex: 9999 }),
  };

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
        cerrarModal();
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
        cerrarModal();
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
      text: 'Dejará de aparecer en el alta de vehículos.',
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
    <div style={{ paddingBottom: '4rem' }}>
      <div className={`${styles.container} ${styles.wideContainer}`}>
        <ToastContainer />
        {loading && (
          <div className={styles.spinnerOverlay}>
            <ClipLoader size={60} color="#800020" loading={true} />
            <p className={styles.loadingText}>Cargando...</p>
          </div>
        )}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
            marginBottom: '1rem',
          }}
        >
          <h2 style={{ margin: 0 }}>Proveedores de Vehículos</h2>
          <button
            type="button"
            className={styles.sendBtn}
            style={{ width: 'auto', padding: '0 16px', marginTop: 0, position: 'static' }}
            onClick={() => {
              setModoNuevo(false);
              setModalOpen(true);
            }}
          >
            + Dar de alta nuevo proveedor
          </button>
        </div>

        <DataGrid
          className={styles.dataGrid}
          style={{ fontFamily: 'IBM', fontSize: '12px' }}
          dataSource={habilitados}
          keyExpr="Codigo"
          showBorders={true}
          rowAlternationEnabled={true}
          allowColumnResizing={true}
          columnAutoWidth={true}
          height="60vh"
        >
          <SearchPanel visible={true} highlightCaseSensitive={true} />
          <Paging defaultPageSize={15} />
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

      {modalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1rem',
          }}
        >
          <div
            style={{
              backgroundColor: '#fff',
              borderRadius: '12px',
              boxShadow: '0 12px 32px rgba(0, 0, 0, 0.22)',
              width: '100%',
              maxWidth: modoNuevo ? '780px' : '540px',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '1.75rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem',
                marginBottom: '1rem',
                borderBottom: '1px solid #e2e8f0',
                paddingBottom: '0.75rem',
              }}
            >
              <h2 style={{ margin: 0, color: '#800000', fontSize: '20px' }}>
                {modoNuevo ? 'Crear proveedor nuevo' : 'Habilitar proveedor existente'}
              </h2>
              <button
                type="button"
                onClick={cerrarModal}
                style={{
                  border: 'none',
                  background: 'transparent',
                  fontSize: '22px',
                  cursor: 'pointer',
                  color: '#64748b',
                  lineHeight: 1,
                }}
                aria-label="Cerrar modal"
              >
                ×
              </button>
            </div>

            {!modoNuevo ? (
              <form onSubmit={handleHabilitarExistente} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div className={styles.inputContainer} style={{ width: '100%', height: 'auto', margin: 0, padding: 0 }}>
                  <span>Proveedor</span>
                  <Select
                    options={opcionesProveedores}
                    value={opcionSeleccionada}
                    onChange={(opt) => setCodigoSeleccionado(opt ? opt.value : '')}
                    placeholder="Buscar por código o razón social..."
                    noOptionsMessage={() => 'Sin resultados'}
                    isClearable
                    isSearchable
                    menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
                    styles={selectStyles}
                  />
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                    paddingTop: '0.75rem',
                    borderTop: '1px solid #e2e8f0',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setModoNuevo(true)}
                    style={{
                      padding: '0.45rem 0.9rem',
                      border: '1px solid #800000',
                      borderRadius: '4px',
                      backgroundColor: '#fff',
                      color: '#800000',
                      cursor: 'pointer',
                      fontWeight: 600,
                      fontSize: '13px',
                    }}
                  >
                    + Dar de alta proveedor nuevo
                  </button>

                  <div style={{ display: 'flex', gap: '0.6rem' }}>
                    <button
                      type="button"
                      onClick={cerrarModal}
                      style={{
                        padding: '0.45rem 1rem',
                        border: '1px solid #cbd5e1',
                        borderRadius: '4px',
                        backgroundColor: '#f8fafc',
                        color: '#334155',
                        cursor: 'pointer',
                        fontWeight: 600,
                      }}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className={styles.sendBtn}
                      style={{ width: 'auto', padding: '0 18px', marginTop: 0, position: 'static' }}
                      disabled={!codigoSeleccionado || loading}
                    >
                      Habilitar
                    </button>
                  </div>
                </div>
              </form>
            ) : (
              <form onSubmit={handleCrearYHabilitar} className={styles.form} style={{ padding: 0 }}>
                <div className={styles.inputContainer} style={{ width: 'auto' }}>
                  <span>Razón Social *</span>
                  <input
                    type="text"
                    maxLength={60}
                    value={nuevoForm.RazonSocial}
                    onChange={(e) => setNuevoForm({ ...nuevoForm, RazonSocial: e.target.value })}
                    autoFocus
                  />
                </div>
                <div className={styles.inputContainer} style={{ width: 'auto' }}>
                  <span>CUIT * (ej: 30-71021628-9)</span>
                  <input
                    type="text"
                    maxLength={13}
                    value={nuevoForm.Cuit}
                    onChange={(e) => setNuevoForm({ ...nuevoForm, Cuit: e.target.value })}
                  />
                </div>
                <div className={styles.inputContainer} style={{ width: 'auto' }}>
                  <span>Tipo Responsable *</span>
                  <select
                    style={{ width: '100%' }}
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
                <div className={styles.inputContainer} style={{ width: 'auto' }}>
                  <span>Domicilio</span>
                  <input
                    type="text"
                    maxLength={50}
                    value={nuevoForm.Domicilio}
                    onChange={(e) => setNuevoForm({ ...nuevoForm, Domicilio: e.target.value })}
                  />
                </div>
                <div className={styles.inputContainer} style={{ width: 'auto' }}>
                  <span>Localidad</span>
                  <input
                    type="text"
                    maxLength={20}
                    value={nuevoForm.Localidad}
                    onChange={(e) => setNuevoForm({ ...nuevoForm, Localidad: e.target.value })}
                  />
                </div>
                <div className={styles.inputContainer} style={{ width: 'auto' }}>
                  <span>Código Postal</span>
                  <input
                    type="text"
                    maxLength={8}
                    value={nuevoForm.CodPostal}
                    onChange={(e) => setNuevoForm({ ...nuevoForm, CodPostal: e.target.value })}
                  />
                </div>
                <div className={styles.inputContainer} style={{ width: 'auto' }}>
                  <span>Teléfonos</span>
                  <input
                    type="text"
                    maxLength={50}
                    value={nuevoForm.Telefonos}
                    onChange={(e) => setNuevoForm({ ...nuevoForm, Telefonos: e.target.value })}
                  />
                </div>
                <div className={styles.inputContainer} style={{ width: 'auto' }}>
                  <span>Nro. Inscripción IIBB</span>
                  <input
                    type="text"
                    maxLength={20}
                    value={nuevoForm.NroInscripcionIIBB}
                    onChange={(e) => setNuevoForm({ ...nuevoForm, NroInscripcionIIBB: e.target.value })}
                  />
                </div>
                <div className={styles.inputContainer} style={{ width: 'auto', justifyContent: 'center' }}>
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
                <div
                  style={{
                    gridColumn: '1 / -1',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.75rem',
                    marginTop: '0.5rem',
                    paddingTop: '0.75rem',
                    borderTop: '1px solid #e2e8f0',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setModoNuevo(false)}
                    style={{
                      padding: '0.45rem 1rem',
                      border: '1px solid #cbd5e1',
                      borderRadius: '4px',
                      backgroundColor: '#f8fafc',
                      color: '#334155',
                      cursor: 'pointer',
                      fontWeight: 600,
                    }}
                  >
                    ← Volver a existentes
                  </button>
                  <div style={{ display: 'flex', gap: '0.6rem' }}>
                    <button
                      type="button"
                      onClick={cerrarModal}
                      style={{
                        padding: '0.45rem 1rem',
                        border: '1px solid #cbd5e1',
                        borderRadius: '4px',
                        backgroundColor: '#f8fafc',
                        color: '#334155',
                        cursor: 'pointer',
                        fontWeight: 600,
                      }}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className={styles.sendBtn}
                      style={{ width: 'auto', padding: '0 20px', marginTop: 0, position: 'static' }}
                      disabled={loading}
                    >
                      Crear y habilitar
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ProveedoresVehiculos;

