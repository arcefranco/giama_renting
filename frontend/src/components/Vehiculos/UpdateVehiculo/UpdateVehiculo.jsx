import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { getModelos, getProveedoresGPS, getSucursales, getEstados } from '../../../reducers/Generales/generalesSlice';
import { getVehiculosById, updateVehiculo, reset, postObservacionVehiculo } from '../../../reducers/Vehiculos/vehiculosSlice';
import styles from './UpdateVehiculo.module.css';
import { ToastContainer, toast } from 'react-toastify';
import { ClipLoader } from "react-spinners";
import SelectEstados from '../../../utils/SelectEstados';
import { renderEstadoVehiculo } from '../../../utils/renderEstadoVehiculo';
import { useToastFeedback } from '../../../customHooks/useToastFeedback';
import FacturaVentaModal from './FacturaVentaModal';
import Swal from 'sweetalert2';
import {
  getFacturaVentaVehiculo,
  anularFacturaVentaVehiculo as anularFacturaVentaVehiculoService,
  getConcesionarios,
} from '../../../reducers/Vehiculos/vehiculosService';

const UpdateVehiculo = () => {
  const { id } = useParams();
  const dispatch = useDispatch();
  const { modelos, proveedoresGPS, sucursales, estados } = useSelector(state => state.generalesReducer);
  const { username } = useSelector(state => state.loginReducer);
  const { vehiculo, isError, isSuccess, isLoading, message } = useSelector(state => state.vehiculosReducer);
  const { roles } = useSelector((state) => state.loginReducer)
  const [userRoles, setUserRoles] = useState([]);
  const [disabledAdm, setDisabledAdm] = useState(true);
  const [disabledFin, setDisabledFin] = useState(true);
  const [form, setForm] = useState({
    usuario: username,
    modelo: '',
    fecha_inicio_amortizacion: '',
    nro_chasis: '',
    nro_motor: '',
    kilometros: '',
    fecha_medicion_km: '',
    proveedor_gps: '',
    nro_serie_gps: '',
    dispositivo: '',
    meses_amortizacion: '',
    dominio: '',
    dominio_provisorio: '',
    color: '',
    calcomania: 0,
    gnc: 0,
    sucursal: '',
    ubicacion: '',
    estado: '',
    polarizado: '',
    cubre_asiento: '',
    observaciones: '',
    concesionaria_comodato: '',
    nro_contrato_comodato: ''
  });

  const esComodato =
    String(vehiculo?.[0]?.tipo_ingreso || "COMPRA").toUpperCase() === "COMODATO";

  const [modalFacturaVentaOpen, setModalFacturaVentaOpen] = useState(false);
  const [facturaVentaData, setFacturaVentaData] = useState(null);
  const [tieneFacturaVentaAnulable, setTieneFacturaVentaAnulable] = useState(false);
  const [concesionarios, setConcesionarios] = useState([]);

  useEffect(() => {
    getConcesionarios()
      .then((res) => {
        if (res?.status && Array.isArray(res.data)) {
          setConcesionarios(res.data);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    dispatch(getModelos());
    dispatch(getProveedoresGPS());
    dispatch(getSucursales()),
      dispatch(getEstados())
    dispatch(getVehiculosById({ id: id }));
  }, [id]);
  useEffect(() => {
    setUserRoles(roles.split(","))
  }, [roles])
  useEffect(() => {
    if (userRoles.includes("2")) {
      setDisabledFin(false)
    }
    if (userRoles.includes("4")) {
      setDisabledAdm(false)
    }
    if (userRoles.includes("1")) {
      setDisabledAdm(false)
      setDisabledFin(false)
    }
  }, [userRoles])
  useEffect(() => {
    if (vehiculo) {
      setForm({
        usuario: username,
        modelo: vehiculo[0].modelo || '',
        nro_chasis: vehiculo[0].nro_chasis || '',
        fecha_inicio_amortizacion: vehiculo[0].fecha_inicio_amortizacion || '',
        nro_motor: vehiculo[0].nro_motor || '',
        kilometros: vehiculo[0].kilometros_actuales || '',
        fecha_medicion_km: vehiculo[0].fecha_medicion_km || '',
        proveedor_gps: vehiculo[0].proveedor_gps || '',
        nro_serie_gps: vehiculo[0].nro_serie_gps || '',
        dispositivo: vehiculo[0].dispositivo_peaje || '',
        meses_amortizacion: vehiculo[0].meses_amortizacion || '',
        color: vehiculo[0].color || '',
        calcomania: vehiculo[0].calcomania || 0,
        gnc: vehiculo[0].gnc || 0,
        polarizado: vehiculo[0].polarizado || 0,
        cubre_asiento: vehiculo[0].cubre_asiento || 0,
        sucursal: vehiculo[0].sucursal || '',
        ubicacion: vehiculo[0].ubicacion || '',
        estado: vehiculo[0].estado_actual || '',
        dominio: vehiculo[0].dominio ? vehiculo[0].dominio : "",
        dominio_provisorio: vehiculo[0].dominio_provisorio ? vehiculo[0].dominio_provisorio : "",
        observaciones: vehiculo[0].observaciones ? vehiculo[0].observaciones : "",
        concesionaria_comodato: vehiculo[0].concesionaria_comodato || "",
        nro_contrato_comodato: vehiculo[0].nro_contrato_comodato || "",
      });
    }
  }, [vehiculo]);

  useEffect(() => {
    let cancelado = false;
    const v = vehiculo?.[0];
    const esFacturado = v && (Number(v.estado_actual) === 11 || Boolean(v.fecha_venta));

    if (!esFacturado || disabledFin) {
      setTieneFacturaVentaAnulable(false);
      return;
    }

    getFacturaVentaVehiculo(id)
      .then((res) => {
        if (!cancelado) {
          setTieneFacturaVentaAnulable(Boolean(res?.status && res?.data && !res.data.yaAnulada));
        }
      })
      .catch(() => {
        if (!cancelado) {
          setTieneFacturaVentaAnulable(false);
        }
      });

    return () => {
      cancelado = true;
    };
  }, [vehiculo, id, disabledFin]);

  useToastFeedback({
    isError,
    isSuccess,
    message,
    resetAction: reset,
    onSuccess: () => {
      dispatch(getVehiculosById({ id }));
    },
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const handleCheckChange = (e) => {
    const { name, checked } = e.target;
    setForm(prevForm => ({
      ...prevForm,
      [name]: checked ? 1 : 0
    }));
  }

  const handleSubmit = (e) => {
    e.preventDefault();

    const body = { ...form, id: id, facturaVentaData: facturaVentaData };
    dispatch(updateVehiculo(body));

    if (vehiculo && vehiculo[0] && form.estado && vehiculo[0].estado_actual != form.estado) {
      const estadoViejoId = vehiculo[0].estado_actual;
      const estadoNuevoId = form.estado;
      const estadoViejoStr = estados?.find(est => est.id == estadoViejoId)?.nombre || "desconocido";
      const estadoNuevoStr = estados?.find(est => est.id == estadoNuevoId)?.nombre || "desconocido";
      
      const obsCambio = `El estado del vehículo cambió de ${estadoViejoStr} a ${estadoNuevoStr}`;
      
      dispatch(postObservacionVehiculo({
        vehiculo_id: id,
        observacion: obsCambio,
        usuario: username || "Sistema"
      }));
    }
  };

  const handleAnularFacturaClick = async () => {
    try {
      Swal.fire({
        title: "Buscando factura de venta...",
        didOpen: () => {
          Swal.showLoading();
        },
        allowOutsideClick: false,
      });

      const resFactura = await getFacturaVentaVehiculo(id);
      if (!resFactura.status || !resFactura.data) {
        Swal.fire({
          icon: "warning",
          title: "Atención",
          text: resFactura.message || "No se encontró la factura de venta asociada.",
        });
        return;
      }

      const fact = resFactura.data;
      if (fact.yaAnulada) {
        Swal.fire({
          icon: "info",
          title: "Factura ya anulada",
          text: `La factura ya cuenta con una Nota de Crédito emitida (Id: ${fact.notaCredito?.Id || ''}).`,
        });
        return;
      }

      const nroComprobanteStr = fact.NumeroFacturaEmitida
        ? `${String(fact.PuntoVenta).padStart(5, "0")}-${String(fact.NumeroFacturaEmitida).padStart(8, "0")}`
        : `Id Interno #${fact.Id}`;
      const totalStr = Number(fact.Total || 0).toLocaleString("es-AR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

      const result = await Swal.fire({
        title: "¿Está seguro que desea anular esta factura?",
        input: "textarea",
        inputLabel: "Motivo de la anulación (obligatorio)",
        inputPlaceholder: "Ingrese el motivo...",
        inputAttributes: {
          "aria-label": "Motivo de la anulación",
        },
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#b91c1c",
        cancelButtonColor: "#6c757d",
        confirmButtonText: "Sí, anular",
        cancelButtonText: "Cancelar",
        preConfirm: (motivo) => {
          if (!motivo || !motivo.trim()) {
            Swal.showValidationMessage("El motivo es obligatorio");
            return false;
          }
          return motivo.trim();
        },
        didOpen: () => {
          document.body.classList.remove("swal2-height-auto");
        },
      });

      if (result.isConfirmed) {
        Swal.fire({
          title: "Anulando factura...",
          text: "Generando Nota de Crédito y contra-asientos...",
          didOpen: () => {
            Swal.showLoading();
          },
          allowOutsideClick: false,
        });

        const anularRes = await anularFacturaVentaVehiculoService(id, {
          motivo: result.value,
        });

        if (anularRes.status) {
          await Swal.fire({
            icon: "success",
            title: "Factura anulada",
            text: anularRes.message || "La factura fue anulada exitosamente.",
          });
          dispatch(getVehiculosById({ id }));
        } else {
          Swal.fire({
            icon: "error",
            title: "Error al anular",
            text: anularRes.message || "Ocurrió un error al anular la factura.",
          });
        }
      }
    } catch (error) {
      console.error("Error al anular factura:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "Error inesperado al procesar la anulación.",
      });
    }
  };

  const customStyles = {
    container: (provided) => ({
      ...provided,
      width: '16rem',
    })
  };

  return (
    <div>
      <div className={styles.container}>
        <ToastContainer />
        {isLoading && (
          <div className={styles.spinnerOverlay}>
            <ClipLoader size={60} color="#800020" loading={true} />
            <p className={styles.loadingText}>Cargando...</p>
          </div>
        )}
        <h2 style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          Modificar datos del vehículo: {vehiculo && vehiculo[0]?.dominio ? vehiculo[0]?.dominio :
            vehiculo && vehiculo[0]?.dominio_provisorio ? vehiculo[0]?.dominio_provisorio + " (PROVISORIO)" : "SIN DOMINIO"} {vehiculo && renderEstadoVehiculo(vehiculo[0], "grande")}
          {esComodato && (
            <span
              style={{
                backgroundColor: "#4f46e5",
                color: "#fff",
                fontSize: "0.75rem",
                fontWeight: 600,
                padding: "4px 10px",
                borderRadius: "999px",
              }}
            >
              COMODATO
            </span>
          )}
        </h2>
        <form className={styles.form}>
          <fieldset className={styles.fieldSet}>
            <legend>Datos generales del vehículo</legend>
            <div className={styles.inputContainer}>
              <span>Modelo</span>
              <select disabled={true} name="modelo" value={form.modelo} onChange={handleChange}>
                <option value="">Seleccione un modelo</option>
                {modelos?.map((m) => (
                  <option key={m.id} value={m.id}>{m.nombre}</option>
                ))}
              </select>
            </div>

            {
              vehiculo?.length && !vehiculo[0]["dominio"] &&
              <div className={styles.inputContainer}>
                <span>Dominio</span>
                <input disabled={disabledFin} type="text" name="dominio" value={form.dominio} onChange={handleChange} />
              </div>

            }
            {
              vehiculo?.length && !vehiculo[0]["dominio"] && !vehiculo[0]["dominio_provisorio"] &&
              <div className={styles.inputContainer}>
                <span>Dominio provisorio</span>
                <input disabled={disabledFin} type="text" name="dominio_provisorio" value={form.dominio_provisorio} onChange={handleChange} />
              </div>

            }


            <div className={styles.inputContainer}>
              <span>Nro. Chasis</span>
              <input disabled={disabledFin} type="text" name="nro_chasis" value={form.nro_chasis} onChange={handleChange} />
            </div>

            <div className={styles.inputContainer}>
              <span>Nro. Motor</span>
              <input disabled={disabledFin} type="text" name="nro_motor" value={form.nro_motor} onChange={handleChange} />
            </div>



            {esComodato ? (
              <>
                <div className={styles.inputContainer}>
                  <span>Concesionario / Empresa</span>
                  <select
                    disabled={disabledFin}
                    name="concesionaria_comodato"
                    value={form.concesionaria_comodato}
                    onChange={handleChange}
                  >
                    <option value="">Seleccionar</option>
                    {concesionarios
                      .filter(
                        (c) =>
                          Number(c.activo ?? 1) === 1 ||
                          String(c.id) === String(form.concesionaria_comodato)
                      )
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nombre}
                          {Number(c.activo ?? 1) === 0 ? " (Bloqueada)" : ""}
                        </option>
                      ))}
                  </select>
                </div>
                <div className={styles.inputContainer}>
                  <span>Número de contrato</span>
                  <input
                    disabled={disabledFin}
                    type="number"
                    min={1}
                    step={1}
                    name="nro_contrato_comodato"
                    value={form.nro_contrato_comodato}
                    onChange={handleChange}
                  />
                </div>
              </>
            ) : (
              <>
                <div className={styles.inputContainer}>
                  <span>Fecha inicio de amortización</span>
                  <input type="date" name="fecha_inicio_amortizacion" value={form.fecha_inicio_amortizacion}
                    disabled={vehiculo?.length && vehiculo[0]["fecha_inicio_amortizacion"] ? true : disabledFin} onChange={handleChange} />
                </div>

                <div className={styles.inputContainer}>
                  <span>Meses amortización</span>
                  <input disabled={disabledFin} type="number" name="meses_amortizacion" value={form.meses_amortizacion} onChange={handleChange} />
                </div>
              </>
            )}

            <div className={styles.inputContainer}>
              <span>Color</span>
              <input disabled={disabledFin} type="text" name="color" value={form.color} onChange={handleChange} />
            </div>

            {!esComodato && !disabledFin && !vehiculo?.[0]?.fecha_venta && (Number(vehiculo?.[0]?.estado_actual) === 10 || Number(form?.estado) === 10) && (
              <div className={styles.inputContainer}>
                <span>Factura de venta</span>
                <button
                  type="button"
                  className={styles.sendBtn}
                  style={{
                    width: 'auto',
                    height: 'auto',
                    whiteSpace: 'nowrap',
                    marginTop: 0,
                    padding: '6px 12px',
                    fontSize: '0.85rem',
                    alignSelf: 'flex-start'
                  }}
                  onClick={() => setModalFacturaVentaOpen(true)}
                >
                  Facturar venta
                </button>
              </div>
            )}

            {!disabledFin && tieneFacturaVentaAnulable && (
              <div className={styles.inputContainer}>
                <span>Factura de venta</span>
                <button
                  type="button"
                  className={styles.sendBtn}
                  style={{
                    width: 'auto',
                    height: 'auto',
                    whiteSpace: 'nowrap',
                    marginTop: 0,
                    padding: '6px 12px',
                    fontSize: '0.85rem',
                    alignSelf: 'flex-start',
                    backgroundColor: '#b91c1c',
                    borderColor: '#991b1b',
                  }}
                  onClick={handleAnularFacturaClick}
                >
                  Anular factura
                </button>
              </div>
            )}

          </fieldset>
          <fieldset className={styles.fieldSet}>
            <legend>Preparación del vehículo</legend>
            {!(Number(vehiculo?.[0]?.estado_actual) === 11 || Boolean(vehiculo?.[0]?.fecha_venta)) && (
              <div className={styles.inputContainer}>
                <span>Estado</span>
                <SelectEstados
                  disabled={disabledAdm}
                  disabledOptions={esComodato ? [5, 9, 10, 11] : [11, 12]}
                  estados={estados}
                  value={form.estado}
                  onChange={(value) => {
                    if (value != 11) {
                      setFacturaVentaData(null);
                    }
                    setForm((prev) => ({
                      ...prev,
                      estado: value
                    }));
                  }}
                />
              </div>
            )}
            <div className={styles.inputContainer}>
              <span>Kilómetros actuales</span>
              <input disabled={disabledAdm} type="number" min={0} name="kilometros" value={!form.kilometros ? "0" : form.kilometros} onChange={handleChange} />
            </div>

            <div className={styles.inputContainer}>
              <span>Fecha medición km</span>
              <input disabled={disabledAdm} type="date" name="fecha_medicion_km" value={form.fecha_medicion_km}
                onChange={handleChange} />
            </div>

            <div className={styles.inputContainer}>
              <span>Dispositivo Peaje</span>
              <input disabled={disabledAdm} type="text" name="dispositivo" value={form.dispositivo} onChange={handleChange} />
            </div>
            <div className={styles.inputContainer}>
              <span>Sucursal</span>
              <select disabled={disabledAdm} name="sucursal" value={form.sucursal} onChange={handleChange}>
                <option value="">Seleccione una sucursal</option>
                {sucursales.map((m) => (
                  <option key={m.id} value={m.id}>{m.nombre}</option>
                ))}
              </select>
            </div>
            <div className={styles.inputContainer}>
              <span>Ubicación</span>
              <input disabled={disabledAdm} type="text" name="ubicacion" value={form.ubicacion} onChange={handleChange} />
            </div>
            <div className={styles.inputContainer}>
              <span>Proveedor GPS</span>
              <select disabled={disabledAdm} name="proveedor_gps" value={form.proveedor_gps} onChange={handleChange}>
                <option value="">Seleccione un proveedor</option>
                {proveedoresGPS.map((p) => (
                  <option key={p.id} value={p.id}>{p.nombre}</option>
                ))}
              </select>
            </div>

            <div className={styles.inputContainer}>
              <span>Nro. Serie GPS</span>
              <input disabled={disabledAdm} type="text" name="nro_serie_gps" value={form.nro_serie_gps} onChange={handleChange} />
            </div>

            <div className={styles.inputContainer}>
              <span>Calcomanía</span>
              <input
                disabled={disabledAdm}
                type="checkbox"
                name="calcomania"
                checked={form.calcomania === 1}
                onChange={handleCheckChange}
              />
            </div>

            <div className={styles.inputContainer}>
              <span>GNC</span>
              <input
                disabled={disabledAdm}
                type="checkbox"
                name="gnc"
                checked={form.gnc === 1}
                onChange={handleCheckChange}
              />
            </div>

            <div className={styles.inputContainer}>
              <span>Polarizado</span>
              <input
                disabled={disabledAdm}
                type="checkbox"
                name="polarizado"
                checked={form.polarizado === 1}
                onChange={handleCheckChange}
              />
            </div>

            <div className={styles.inputContainer}>
              <span>Cubre asiento</span>
              <input
                disabled={disabledAdm}
                type="checkbox"
                name="cubre_asiento"
                checked={form.cubre_asiento === 1}
                onChange={handleCheckChange}
              />
            </div>

            <div className={styles.inputContainer}>
              <span>Observaciones</span>
              <textarea disabled={disabledAdm} type="text" name='observaciones' value={form["observaciones"]} maxLength={100}
                onChange={handleChange} />
            </div>
          </fieldset>
        </form>

        <button
          className={styles.sendBtn}
          onClick={handleSubmit}
          disabled={!form.modelo}
        >
          Guardar Cambios
        </button>
      </div>

      <FacturaVentaModal
        isOpen={modalFacturaVentaOpen}
        onClose={() => {
          setModalFacturaVentaOpen(false);
        }}
        onSubmit={(data) => {
          setFacturaVentaData(data);
          setModalFacturaVentaOpen(false);
          // Auto-submit forzando estado 11 (Vendido Facturado)
          const body = { ...form, id: id, estado: 11, facturaVentaData: data };
          dispatch(updateVehiculo(body));
        }}
      />
    </div>
  );
};

export default UpdateVehiculo;