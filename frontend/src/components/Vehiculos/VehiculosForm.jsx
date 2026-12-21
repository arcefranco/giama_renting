import { useState, useEffect, useRef } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import styles from './VehiculosForm.module.css'
import {
  getModelos, getSucursales, getPreciosModelos,
  getParametroAMRT, getPlanCuentas, getProveedoresVehiculo
} from '../../reducers/Generales/generalesSlice'
import { postVehiculo, reset } from '../../reducers/Vehiculos/vehiculosSlice'
import {
  getProximoNroComodato,
  getConcesionarios,
  postConcesionario,
  toggleBloqueoConcesionario,
  deleteConcesionario,
} from '../../reducers/Vehiculos/vehiculosService'
import { ToastContainer } from 'react-toastify';
import { ClipLoader } from "react-spinners";
import { useToastFeedback } from '../../customHooks/useToastFeedback'
import Swal from "sweetalert2"
const VehiculosForm = () => {
  const dispatch = useDispatch()
  useEffect(() => {
    Promise.all([
      dispatch(getModelos()),
      dispatch(getSucursales()),
      dispatch(getPreciosModelos()),
      dispatch(getParametroAMRT()),
      dispatch(getPlanCuentas()),
      dispatch(getProveedoresVehiculo())
    ])
  }, [])

  const { username, roles } = useSelector((state) => state.loginReducer)
  const isAdmin = String(roles || "").split(",").includes("1");
  const tasas = [
    {
      concepto: "21",
      codigo: 1
    },
    {
      concepto: "10.5",
      codigo: 2
    }
  ]
  const [tasa, setTasa] = useState("")
  const [form, setFormData] = useState({
    tipo_ingreso: 'COMPRA',
    concesionaria_comodato: '',
    nro_contrato_comodato: '',
    estado_actual: '6',
    modelo: '',
    dominio: '',
    dominio_provisorio: '',
    fecha_inicio_amortizacion: '',
    nro_chasis: '',
    nro_motor: '',
    kilometros: '',
    fecha_medicion_km: '',
    proveedor_gps: '',
    nro_serie_gps: '',
    dispositivo: '',
    meses_amortizacion: '',
    color: '',
    sucursal: '',
    ubicacion: '',
    numero_comprobante_1: '',
    numero_comprobante_2: '',
    cuenta_contable: '',
    cuenta_secundaria: '',
    proveedor_vehiculo: '',
    observaciones: '',
    fecha_factura: '',
    usuario: username,
    importe_neto: '',
    importe_iva: '',
    importe_iva_10_5: '',
    tasa_IIBB_CABA: '',
    tasa_IIBB: '',
    tasa_IVA: '',
    importe_tasa_IIBB_CABA: '',
    importe_tasa_IIBB: '',
    importe_tasa_IVA: '',
    importe_total: '',

  })

  const { modelos, sucursales, preciosModelos,
    AMRT, plan_cuentas, proveedores_vehiculo } = useSelector((state) => state.generalesReducer)
  const { isError, isSuccess, isLoading, message } = useSelector((state) => state.vehiculosReducer)
  const [cuentasFiltradas, setCuentasFiltradas] = useState([])
  const [imagenes, setImagenes] = useState([]);
  const [nroComodatoManual, setNroComodatoManual] = useState(false);
  const [concesionarios, setConcesionarios] = useState([]);
  const [modalConcesionarioOpen, setModalConcesionarioOpen] = useState(false);
  const [verEmpresasOpen, setVerEmpresasOpen] = useState(false);
  const [nuevoConcesionario, setNuevoConcesionario] = useState("");
  const [guardandoConcesionario, setGuardandoConcesionario] = useState(false);
  const fileInputRef = useRef(null);

  const cargarConcesionarios = async () => {
    try {
      const res = await getConcesionarios();
      if (res?.status && Array.isArray(res.data)) {
        setConcesionarios(res.data);
      }
    } catch (err) {
      console.error("Error cargando concesionarios:", err);
    }
  };

  useEffect(() => {
    cargarConcesionarios();
  }, []);

  const handleFileClick = () => {
    fileInputRef.current.click();
  };
  const eliminarImagen = (index) => {
    setImagenes((prev) => prev.filter((_, i) => i !== index));
  };

  const esComodato = form.tipo_ingreso === "COMODATO";

  useToastFeedback({
    isError,
    isSuccess,
    message,
    resetAction: reset,
    onSuccess: () => {
      setFormData({
        tipo_ingreso: 'COMPRA',
        concesionaria_comodato: '',
        nro_contrato_comodato: '',
        estado_actual: '6',
        modelo: '',
        dominio: '',
        fecha_inicio_amortizacion: '',
        nro_chasis: '',
        nro_motor: '',
        kilometros: '',
        fecha_medicion_km: '',
        proveedor_gps: '',
        nro_serie_gps: '',
        dispositivo: '',
        meses_amortizacion: AMRT || '',
        color: '',
        sucursal: '',
        ubicacion: '',
        numero_comprobante_1: '',
        numero_comprobante_2: '',
        cuenta_contable: '',
        cuenta_secundaria: '',
        proveedor_vehiculo: '',
        fecha_factura: '',
        usuario: username,
        observaciones: '',
        importe_neto: '',
        importe_iva: '',
        importe_iva_10_5: '',
        tasa_IIBB_CABA: '',
        tasa_IIBB: '',
        tasa_IVA: '',
        importe_tasa_IIBB_CABA: '',
        importe_tasa_IIBB: '',
        importe_tasa_IVA: '',
        importe_total: '',
      })
      setTasa("")
      setNroComodatoManual(false)
      setImagenes([])
    }
  })


  useEffect(() => {
    if (AMRT) {
      setFormData({
        ...form,
        "meses_amortizacion": AMRT
      })
    }
  }, [AMRT])

  useEffect(() => {
    if (plan_cuentas?.length) {
      setCuentasFiltradas(plan_cuentas.filter(e => e.Codigo == "210110" || e.Codigo == "210119" || e.Codigo == "210122"))
    }
  }, [plan_cuentas])


  useEffect(() => {
    if (form.cuenta_contable) {
      setFormData({
        ...form,
        "cuenta_secundaria": plan_cuentas?.find(e => e.Codigo == form.cuenta_contable)?.CuentaSecundaria
      })
    }
  }, [form.cuenta_contable, plan_cuentas])

  useEffect(() => {
    if (tasa) {
      setFormData({
        ...form,
        fecha_factura: '',
        importe_neto: '',
        importe_iva: '',
        importe_iva_10_5: '',
        tasa_IIBB_CABA: '',
        tasa_IIBB: '',
        tasa_IVA: '',
        importe_tasa_IIBB_CABA: '',
        importe_tasa_IIBB: '',
        importe_tasa_IVA: '',
        importe_total: '',
      })
    }
  }, [tasa])


  const round2 = (value) =>
    Math.round((Number(value) || 0) * 100) / 100;

  const sugerirNroComodato = async (concesionaria = "") => {
    try {
      const res = await getProximoNroComodato(concesionaria);
      const proximoNro = res?.data?.proximo_nro ?? res?.proximo_nro;
      if (res?.status && proximoNro !== undefined && proximoNro !== null) {
        setFormData((prev) => ({
          ...prev,
          nro_contrato_comodato: String(proximoNro),
        }));
      }
    } catch (err) {
      console.error("Error sugiriendo número de comodato:", err);
    }
  };

  useEffect(() => {
    if (!esComodato || nroComodatoManual) return;
    const timer = setTimeout(() => {
      sugerirNroComodato(form.concesionaria_comodato);
    }, 250);
    return () => clearTimeout(timer);
  }, [esComodato, form.concesionaria_comodato, nroComodatoManual]);

  const handleModoIngresoChange = (nuevoModo) => {
    if (form.tipo_ingreso === nuevoModo) return;
    const activaComodato = nuevoModo === "COMODATO";
    setNroComodatoManual(false);
    setFormData((prev) => ({
      ...prev,
      tipo_ingreso: nuevoModo,
      ...(activaComodato ? {} : { concesionaria_comodato: "", nro_contrato_comodato: "" }),
    }));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    if (name === "nro_contrato_comodato") {
      setNroComodatoManual(true);
    }
    if (name === "concesionaria_comodato") {
      setNroComodatoManual(false);
    }

    let newForm = {
      ...form,
      [name]: value,
    };

    const neto = Number(newForm.importe_neto) || 0;
    const iva = Number(newForm.importe_iva) || 0;

    // 1️⃣ Modificación del importe neto
    if (name === "importe_neto") {

      if (tasa == "1") {
        const nuevoIVA = round2(neto * 0.21)
        newForm = {
          ...newForm,
          importe_iva: nuevoIVA,
          importe_total: round2(neto + nuevoIVA),
          // Reset de tasas
          tasa_IVA: "",
          tasa_IIBB: "",
          tasa_IIBB_CABA: "",
          importe_tasa_IVA: "",
          importe_tasa_IIBB: "",
          importe_tasa_IIBB_CABA: "",
        };
      }
      if (tasa == "2") {
        const nuevoIVA = round2(neto * 0.105)
        newForm = {
          ...newForm,
          importe_iva_10_5: nuevoIVA,
          importe_total: round2(neto + nuevoIVA),
          // Reset de tasas
          tasa_IVA: "",
          tasa_IIBB: "",
          tasa_IIBB_CABA: "",
          importe_tasa_IVA: "",
          importe_tasa_IIBB: "",
          importe_tasa_IIBB_CABA: "",
        };
      }

    }

    // 2️⃣ Modificación del importe IVA
    if (name === "importe_iva" || name === "importe_iva_10_5") {
      newForm.importe_total = round2(neto + iva);
    }



    // 3️⃣ Modificación de tasas
    const tasasMap = {
      tasa_IVA: "importe_tasa_IVA",
      tasa_IIBB: "importe_tasa_IIBB",
      tasa_IIBB_CABA: "importe_tasa_IIBB_CABA",
    };

    if (tasasMap[name]) {
      const tasaIVA = Number(
        name === "tasa_IVA" ? value : newForm.tasa_IVA
      ) || 0;

      const tasaIIBB = Number(
        name === "tasa_IIBB" ? value : newForm.tasa_IIBB
      ) || 0;

      const tasaIIBBCABA = Number(
        name === "tasa_IIBB_CABA" ? value : newForm.tasa_IIBB_CABA
      ) || 0;

      const importeTasaIVA = round2(neto * (tasaIVA / 100));
      const importeTasaIIBB = round2(neto * (tasaIIBB / 100));
      const importeTasaIIBBCABA = round2(neto * (tasaIIBBCABA / 100));

      newForm.importe_tasa_IVA = importeTasaIVA;
      newForm.importe_tasa_IIBB = importeTasaIIBB;
      newForm.importe_tasa_IIBB_CABA = importeTasaIIBBCABA;

      const totalTasas =
        importeTasaIVA + importeTasaIIBB + importeTasaIIBBCABA;
      console.log("TOTALTASAS: ", totalTasas)

      newForm.importe_total = round2(
        neto +
        (Number(newForm.importe_iva) || 0) +
        totalTasas
      );
    }

    setFormData(newForm);
  };


  const handleFileChange = (e) => {
    const archivosSeleccionados = Array.from(e.target.files);
    const archivosValidos = [];
    const extensionesValidas = ["png", "jpg", "jpeg", "webp", "pdf"];
    
    for (const archivo of archivosSeleccionados) {
      const extension = archivo.name.split('.').pop().toLowerCase();
      if (!extensionesValidas.includes(extension)) {
        alert(`El archivo ${archivo.name} no es válido. Extensiones permitidas: ${extensionesValidas.join(", ")}`);
      } else {
        archivosValidos.push(archivo);
      }
    }

    setImagenes((prev) => [...prev, ...archivosValidos]);

    // Limpiá el value del input para permitir volver a subir el mismo archivo si se desea
    e.target.value = null;
  };
  const handleGuardarConcesionario = async (e) => {
    e.preventDefault();
    const nombreLimpio = nuevoConcesionario.trim();
    if (!nombreLimpio) {
      Swal.fire("Debe ingresar el nombre del concesionario");
      return;
    }

    setGuardandoConcesionario(true);
    try {
      const res = await postConcesionario({ nombre: nombreLimpio });
      if (res?.status) {
        await cargarConcesionarios();
        const idCreado = res?.data?.id ? String(res.data.id) : "";
        setNroComodatoManual(false);
        setFormData((prev) => ({
          ...prev,
          concesionaria_comodato: idCreado,
        }));
        setNuevoConcesionario("");
        setModalConcesionarioOpen(false);
        setVerEmpresasOpen(false);
      } else {
        Swal.fire(res?.message || "No se pudo agregar el concesionario");
      }
    } catch (err) {
      Swal.fire("Error al agregar el concesionario");
    } finally {
      setGuardandoConcesionario(false);
    }
  };

  const handleToggleBloqueoEmpresa = async (empresa) => {
    const res = await toggleBloqueoConcesionario(empresa.id);
    if (res?.status) {
      await cargarConcesionarios();
      if (
        Number(res?.data?.activo) === 0 &&
        String(form.concesionaria_comodato) === String(empresa.id)
      ) {
        setFormData((prev) => ({ ...prev, concesionaria_comodato: "" }));
      }
    } else {
      Swal.fire(res?.message || "No se pudo actualizar el estado de la empresa");
    }
  };

  const handleEliminarEmpresa = async (empresa) => {
    const confirm = await Swal.fire({
      title: `¿Eliminar "${empresa.nombre}"?`,
      text: "Esta acción no se puede deshacer.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#b91c1c",
      cancelButtonColor: "#6c757d",
      confirmButtonText: "Eliminar",
      cancelButtonText: "Cancelar",
    });
    if (!confirm.isConfirmed) return;

    const res = await deleteConcesionario(empresa.id);
    if (res?.status) {
      await cargarConcesionarios();
      if (String(form.concesionaria_comodato) === String(empresa.id)) {
        setFormData((prev) => ({ ...prev, concesionaria_comodato: "" }));
      }
    } else {
      Swal.fire(res?.message || "No se pudo eliminar la empresa");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (esComodato) {
      if (!form.modelo || !form.sucursal) {
        Swal.fire("Debe especificar modelo y sucursal");
        return;
      }
      if (!form.concesionaria_comodato.trim() || !Number.isInteger(Number(form.nro_contrato_comodato)) || Number(form.nro_contrato_comodato) <= 0) {
        Swal.fire("Debe especificar la concesionaria y un número de contrato de comodato válido");
        return;
      }
    } else if (!form.numero_comprobante_1 || !form.numero_comprobante_2) {
      Swal.fire("Debe especificar punto de venta y nº comprobante");
      return;
    }

    const formData = new FormData();
    // Agrego los campos normales
    Object.entries(form).forEach(([key, value]) => {
      formData.append(key, value);
    });

    // Agrego las imágenes
    imagenes.forEach((img) => {
      formData.append("images", img);
    });
    dispatch(postVehiculo(formData));
  }

  return (
    <div>

      <div className={styles.container}>
        <ToastContainer />
        {isLoading && (
          <div className={styles.spinnerOverlay}>
            <ClipLoader
              size={60}
              color="#800020" // bordó
              loading={true}
            />
            <p className={styles.loadingText}>Ingresando vehículo...</p>
          </div>
        )}
        <div className={styles.docHeader}>
          <h2>Formulario de ingreso de vehiculos</h2>
          <div className={styles.modoToggle} role="group" aria-label="Tipo de documentación de ingreso">
            <span
              aria-hidden="true"
              className={`${styles.modoSlider} ${esComodato ? styles.modoSliderRight : ""}`}
            />
            <button
              type="button"
              aria-pressed={!esComodato}
              className={`${styles.modoBtn} ${!esComodato ? styles.modoBtnActive : ""}`}
              onClick={() => handleModoIngresoChange("COMPRA")}
            >
              Factura
            </button>
            <button
              type="button"
              aria-pressed={esComodato}
              className={`${styles.modoBtn} ${esComodato ? styles.modoBtnActive : ""}`}
              onClick={() => handleModoIngresoChange("COMODATO")}
            >
              Comodato
            </button>
          </div>
        </div>

        <form action="" encType="multipart/form-data" className={styles.form}>
          <div className={styles.inputContainer}>
            <span>Modelo</span>
            <select name="modelo" value={form["modelo"]}
              onChange={handleChange} id="">
              <option value={""} disabled >{"Seleccione un modelo"}</option>
              {
                modelos?.length && modelos?.map(e => {
                  return <option key={e.id} value={e.id}>{e.nombre}</option>
                })
              }
            </select> 
          </div>
          <div className={styles.inputContainer}>
            <span>Nro. Chasis</span>
            <input type="text" name='nro_chasis' value={form["nro_chasis"]}
              onChange={handleChange} />
          </div>
          <div className={styles.inputContainer}>
            <span>Nro. Motor</span>
            <input type="text" name='nro_motor' value={form["nro_motor"]}
              onChange={handleChange} />
          </div>
          <div className={styles.inputContainer}>
            <span>Kilometros iniciales</span>
            <input type="number" name='kilometros' value={form["kilometros"]}
              onChange={handleChange} />
          </div>
          <div className={styles.inputContainer}>
            <span>Fecha medicion km</span>
            <input type="date" name='fecha_medicion_km' value={form["fecha_medicion_km"]}
              onChange={handleChange} />
          </div>

          {/*     <div className={styles.inputContainer}>
        <span>Proveedor GPS</span>
        <select name="proveedor_gps" value={form["proveedor_gps"]}
        onChange={handleChange} id="">
          <option value={""} disabled selected>{"Seleccione un proveedor"}</option>
            {
              proveedoresGPS?.length && proveedoresGPS?.map(e => {
                return <option value={e.id}>{e.nombre}</option>
              })
            }
        </select>
        </div> */}
          {/*     <div className={styles.inputContainer}>
        <span>Nro. Serie GPS</span>
        <input type="number" name='nro_serie_gps' value={form["nro_serie_gps"]}
        onChange={handleChange} />
        </div> */}
          {!esComodato && (
            <>
              <div className={styles.inputContainer}>
                <span>Cuenta contable</span>
                <select name="cuenta_contable" value={form["cuenta_contable"]} onChange={handleChange}>
                  <option value={""} disabled >{"Seleccione una cuenta"}</option>
                  {
                    cuentasFiltradas?.length && cuentasFiltradas?.map(e => {
                      return <option key={e.Codigo} value={e.Codigo}>{e.Nombre}</option>
                    })
                  }
                </select>
              </div>

              <div className={styles.inputContainer}>
                <span>Punto de venta</span>
                <input type="text" name='numero_comprobante_1' value={form["numero_comprobante_1"]}
                  onChange={handleChange} />
              </div>
              <div className={styles.inputContainer}>
                <span>Nº comprobante</span>
                <input type="text" name='numero_comprobante_2' value={form["numero_comprobante_2"]}
                  onChange={handleChange} />
              </div>
              <div className={styles.inputContainer}>
                <span>Meses amortización</span>
                <input type="number" name='meses_amortizacion' value={form["meses_amortizacion"]}
                  onChange={handleChange} />
              </div>
            </>
          )}
          <div className={styles.inputContainer}>
            <span>Color</span>
            <input type="text" name='color' value={form["color"]}
              onChange={handleChange} />
          </div>
          <div className={styles.inputContainer}>
            <span>Sucursal</span>
            <select name="sucursal" value={form.sucursal} onChange={handleChange}>
              <option value="">Seleccione una sucursal</option>
              {sucursales.map((m) => (
                <option key={m.id} value={m.id}>{m.nombre}</option>
              ))}
            </select>
          </div>
          <div className={styles.inputContainer}>
            <span>Ubicación</span>
            <input type="text" name='ubicacion' value={form["ubicacion"]}
              onChange={handleChange} />
          </div>
          {!esComodato && (
            <div className={styles.inputContainer}>
              <span>Proveedor</span>
              <select name="proveedor_vehiculo" onChange={handleChange} value={form.proveedor_vehiculo}>
                <option value={""}>Seleccione un proveedor</option>
                {proveedores_vehiculo?.map((m) => (
                  <option key={m.Codigo} value={m.Codigo}>{m.RazonSocial}</option>
                ))}
              </select>
            </div>
          )}
          <div className={styles.inputContainer}>
            <span>Observaciones</span>
            <textarea type="text" name='observaciones' value={form["observaciones"]} maxLength={100}
              onChange={handleChange} />
          </div>
          <div></div>
          <div className={styles.inputContainer} style={{ gridColumn: "span 1" }}>
            <span>Cargar archivos</span>
            <button type="button" style={{ width: "9rem" }} className={styles.sendBtn} onClick={handleFileClick}>
              Seleccionar archivos
            </button>
            <input
              type="file"
              ref={fileInputRef}
              multiple
              accept="image/*,application/pdf"
              style={{ display: "none" }}
              onChange={handleFileChange}
            />
          </div>

          <div className={styles.previewGrid} style={{ gridColumn: "span 1" }}>
            {imagenes.map((archivo, index) => (
              <div key={index} className={styles.thumbnailWrapper}>
                <img
                  src={URL.createObjectURL(archivo)}
                  alt={`preview-${index}`}
                  className={styles.thumbnail}
                />
                <button type="button" className={styles.removeBtn} onClick={() => eliminarImagen(index)}>×</button>
              </div>
            ))}
          </div>

        </form>

      </div>
      <div className={styles.container}>
        <div key={form.tipo_ingreso} className={styles.sectionTransition}>
          <h2>{esComodato ? "Contrato de Comodato" : "Factura"}</h2>

          {esComodato ? (
          <>
            <form className={styles.form}>
              <div className={`${styles.inputContainer} ${styles.concesionarioContainer}`}>
                <div className={styles.concesionarioHeader}>
                  <span>Concesionario / Empresa</span>
                  <button
                    type="button"
                    name="agregar concesionario"
                    className={styles.addInlineBtn}
                    onClick={() => setModalConcesionarioOpen(true)}
                  >
                    <span aria-hidden="true">+</span> Agregar concesionario
                  </button>
                </div>
                <select
                  name="concesionaria_comodato"
                  value={form.concesionaria_comodato}
                  onChange={handleChange}
                >
                  <option value="">Seleccionar</option>
                  {concesionarios
                    .filter((c) => Number(c.activo ?? 1) === 1)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                </select>
              </div>
              <div className={styles.inputContainer}>
                <span>Número de contrato</span>
                <input
                  type="number"
                  min={1}
                  step={1}
                  name="nro_contrato_comodato"
                  placeholder="Ej: 1"
                  value={form.nro_contrato_comodato}
                  onChange={handleChange}
                />
              </div>
              <div className={styles.inputContainer}>
                <span>Dominio (opcional)</span>
                <input
                  type="text"
                  name="dominio"
                  placeholder="Si ya está patentado"
                  value={form.dominio}
                  onChange={handleChange}
                />
              </div>
              <div className={styles.inputContainer}>
                <span>Estado inicial</span>
                <select name="estado_actual" value={form.estado_actual} onChange={handleChange}>
                  <option value="6">Unidades 0km a recibir</option>
                  <option value="1">Sin preparar</option>
                  <option value="2">Listo para alquilar</option>
                </select>
              </div>
            </form>
            <button
              className={styles.sendBtn}
              onClick={handleSubmit}
              disabled={
                !form.modelo ||
                !form.sucursal ||
                !form.concesionaria_comodato.trim() ||
                !String(form.nro_contrato_comodato).trim() ||
                Number(form.nro_contrato_comodato) <= 0
              }
            >
              Enviar
            </button>
          </>
        ) : (
          <>
            <form className={styles.form}>
          <div className={styles.inputContainer}>
            <span>Fecha factura y asientos</span>
            <input type="date" name='fecha_factura' value={form["fecha_factura"]}
              onChange={handleChange} />
          </div>
          <div></div>
          <div></div>
          <div className={styles.inputContainer}>
            <span>Tasa</span>
            <select name="tasa" value={tasa}
              onChange={(e) => setTasa(e.target.value)} id="">
              <option value={""} disabled >{"Seleccione una tasa"}</option>
              {
                tasas?.length && tasas?.map(e => {
                  return <option key={e.codigo} value={e.codigo}>{e.concepto}</option>
                })
              }
            </select>
          </div>
          <div className={styles.inputContainer}>
            <span>Importe neto</span>
            <input type="text" name='importe_neto' value={form["importe_neto"]}
              onChange={handleChange} />
          </div>
          {
            tasa == "1" &&
            <div className={styles.inputContainer}>
              <span>Importe IVA</span>
              <input type="text" name='importe_iva' value={form["importe_iva"]}
                onChange={handleChange} />
            </div>
          }
          {
            tasa == "2" &&
            <div className={styles.inputContainer}>
              <span>{"Importe IVA (10.5)"}</span>
              <input type="text" name='importe_iva_10_5' value={form["importe_iva_10_5"]}
                onChange={handleChange} />
            </div>
          }

          <div className={styles.inputContainer}>
            <span>Tasa perc. IVA</span>
            <input type="text" name='tasa_IVA' value={form["tasa_IVA"]}
              onChange={handleChange} />
          </div>
          <div className={styles.inputContainer}>
            <span>Tasa perc. IIBB</span>
            <input type="text" name='tasa_IIBB' value={form["tasa_IIBB"]}
              onChange={handleChange} />
          </div>
          <div className={styles.inputContainer}>
            <span>Tasa perc. IIBB CABA</span>
            <input type="text" name='tasa_IIBB_CABA' value={form["tasa_IIBB_CABA"]}
              onChange={handleChange} />
          </div>
          <div className={styles.inputContainer}>
            <span>Importe tasa perc. IVA</span>
            <input type="text" name='importe_tasa_IVA' value={form["importe_tasa_IVA"]}
              onChange={handleChange} />
          </div>
          <div className={styles.inputContainer}>
            <span>Importe tasa IIBB</span>
            <input type="text" name='importe_tasa_IIBB' value={form["importe_tasa_IIBB"]}
              onChange={handleChange} />
          </div>
          <div className={styles.inputContainer}>
            <span>Importe tasa IIBB CABA</span>
            <input type="text" name='importe_tasa_IIBB_CABA' value={form["importe_tasa_IIBB_CABA"]}
              onChange={handleChange} />
          </div>
          <div className={styles.inputContainer}>
            <span>Importe total</span>
            <input type="text" name='importe_total' value={form["importe_total"]} disabled
              onChange={handleChange} />
          </div>

        </form>
        {
          (!form.modelo || !form.cuenta_contable || !form.importe_neto || (!form.importe_iva && !form.importe_iva_10_5)) ?
            <button
              className={styles.sendBtn}
              disabled
            >
              Enviar
            </button>
            :
            <button
              className={styles.sendBtn}
              onClick={handleSubmit}
            >
              Enviar
            </button>
        }
          </>
        )}
        </div>
      </div>

      {modalConcesionarioOpen && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent} style={{ maxWidth: verEmpresasOpen ? "520px" : "420px" }}>
            <div className={styles.modalHeaderRow}>
              <h3>Agregar concesionario</h3>
              <button
                type="button"
                className={styles.verEmpresasBtn}
                onClick={() => setVerEmpresasOpen((prev) => !prev)}
              >
                {verEmpresasOpen ? "Volver" : "Ver todas las empresas"}
              </button>
            </div>

            {verEmpresasOpen ? (
              <>
                <div className={styles.empresasList}>
                  {concesionarios.length === 0 ? (
                    <p style={{ margin: 0, fontSize: "13px", color: "#64748b" }}>
                      No hay empresas cargadas todavía.
                    </p>
                  ) : (
                    concesionarios.map((c) => {
                      const estaActiva = Number(c.activo ?? 1) === 1;
                      return (
                        <div key={c.id} className={styles.empresaItem}>
                          <span
                            className={`${styles.empresaNombre} ${
                              !estaActiva ? styles.empresaBloqueada : ""
                            }`}
                          >
                            {c.nombre} {!estaActiva ? "(Bloqueada)" : ""}
                          </span>
                          <div className={styles.empresaActions}>
                            <button
                              type="button"
                              className={styles.blockBtn}
                              onClick={() => handleToggleBloqueoEmpresa(c)}
                            >
                              {estaActiva ? "Bloquear empresa" : "Desbloquear"}
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                className={styles.deleteBtn}
                                onClick={() => handleEliminarEmpresa(c)}
                              >
                                Eliminar empresa
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
                <div className={styles.modalActions}>
                  <button
                    type="button"
                    className={styles.modalCancelBtn}
                    onClick={() => {
                      setModalConcesionarioOpen(false);
                      setVerEmpresasOpen(false);
                      setNuevoConcesionario("");
                    }}
                  >
                    Cerrar
                  </button>
                </div>
              </>
            ) : (
              <form onSubmit={handleGuardarConcesionario}>
                <input
                  type="text"
                  className={styles.modalInput}
                  placeholder="Nombre del concesionario"
                  value={nuevoConcesionario}
                  onChange={(e) => setNuevoConcesionario(e.target.value)}
                  autoFocus
                />
                <div className={styles.modalActions}>
                  <button
                    type="button"
                    className={styles.modalCancelBtn}
                    onClick={() => {
                      setModalConcesionarioOpen(false);
                      setVerEmpresasOpen(false);
                      setNuevoConcesionario("");
                    }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className={styles.modalSaveBtn}
                    disabled={guardandoConcesionario || !nuevoConcesionario.trim()}
                  >
                    {guardandoConcesionario ? "Guardando..." : "Guardar"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

    </div>
  )
}

export default VehiculosForm