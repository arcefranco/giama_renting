import React, { useEffect, useState, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import DataGrid, { Column, Scrolling, Summary, TotalItem } from "devextreme-react/data-grid"
import styles from "./PagosClientes.module.css"
import { ClipLoader } from "react-spinners";
import { ToastContainer, toast } from 'react-toastify';
import Select from "react-select"
import { getClientes, getClientesById } from '../../reducers/Clientes/clientesSlice'
import {
    ctacteCliente as getCtaCteCliente, reset, postPago, anulacionFactura,
    anulacionRecibo, getEstadoDeuda,
    anulacionDeuda, postDevolucionGarantia, anulacionDevolucionGarantia,
    anulacionDevolucionSaldo
} from '../../reducers/PagosClientes/pagosClientesSlice';
import DevolucionSaldoModal from './DevolucionSaldoModal';
import { useToastFeedback } from '../../customHooks/useToastFeedback';
import { getFormasDeCobro } from '../../reducers/Generales/generalesSlice.js'
import { getReciboByIdSlice, reset as resetRecibos } from '../../reducers/Recibos/recibosSlice.js'
import Swal from 'sweetalert2';
import { saveAs } from "file-saver-es";
import axios from 'axios';

export const PagosClientes = () => {
    const { id } = useParams();
    const [opcionesClientes, setOpcionesClientes] = useState([])
    const { username, roles } = useSelector((state) => state.loginReducer)
    const userRoles = roles ? roles.split(",") : [];
    const { formasDeCobro } = useSelector((state) => state.generalesReducer)
    const [form, setForm] = useState({
        id_cliente: id ? id : '',
        fecha: '',
        usuario: username,
        id_forma_cobro: '',
        id_forma_cobro_2: '',
        id_forma_cobro_3: '',
        importe_cobro: '',
        importe_cobro_2: '',
        importe_cobro_3: '',
        observacion: '',
    })
    const [saldoActual, setSaldoActual] = useState(0)
    const [isModalOpen, setIsModalOpen] = useState(false)
    const [isModalDevolucionOpen, setIsModalDevolucionOpen] = useState(false)
    const [isDevolviendo, setIsDevolviendo] = useState(false)
    const [formDevolucion, setFormDevolucion] = useState({
        fecha: new Date().toISOString().split('T')[0],
        importe: '',
        observacion: '',
        id_contrato: ''
    })
    const [isModalDevolucionSaldoOpen, setIsModalDevolucionSaldoOpen] = useState(false)
    const [verAnulados, setVerAnulados] = useState(false);
    const [errorsInputs, setErrorsInputs] = useState({})
    const dispatch = useDispatch()
    useEffect(() => {
        Promise.all([
            dispatch(getClientes()),
            dispatch(getFormasDeCobro()),
        ])
        return () => {
            dispatch(reset())
            dispatch(resetRecibos())
        }
    }, [])
    useEffect(() => {
        const clienteId = id || form.id_cliente;
        if (clienteId) {
            dispatch(getCtaCteCliente({ id_cliente: clienteId, ver_anulados: verAnulados }));
        }
    }, [id, form.id_cliente, verAnulados]);

    useEffect(() => {
        if (id) {
            dispatch(getClientesById({ id }));
        }
    }, [id]);


    const { clientes, cliente } = useSelector((state) => state.clientesReducer)
    const { isError, isSuccess, isLoading, message, ctacteCliente, nro_recibo,
        codigo, tipo_factura, cliente_factura, id_registro, id_factura, tipo_deuda
    } = useSelector((state) => state.pagosClientesReducer)
    const { html_recibo } = useSelector((state) => state.recibosReducer);
    useEffect(() => { /**OPCIONES DE CLIENTES PARA EL SELECT */
        if (clientes?.length) {
            setOpcionesClientes(clientes?.map(e => {
                let CUIT = e.nro_documento
                let nombre = e.nombre
                let apellido = e.apellido
                let razon_social = e.razon_social
                return {
                    value: e.id,
                    label: (
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', fontSize: "15px" }}>
                            {
                                nombre ? <span>{CUIT} {nombre} {apellido}</span> :
                                    razon_social ? <span>{CUIT} {razon_social}</span> :
                                        <span>{CUIT}</span>
                            }

                        </div>
                    ),
                    searchKey: `${CUIT} ${nombre ? nombre : razon_social} ${apellido ? apellido : razon_social} ${razon_social}`.toLowerCase(),
                };
            }))
        }
    }, [clientes])
    useEffect(() => {
        if (ctacteCliente?.length) {
            const lastRow = ctacteCliente[ctacteCliente.length - 1];
            setSaldoActual(Number(lastRow?.saldo) || 0);
        } else {
            setSaldoActual(0);
        }
    }, [ctacteCliente]);
    useEffect(() => {
        if (nro_recibo) {
            dispatch(getReciboByIdSlice({ id: nro_recibo }));
        }
    }, [nro_recibo]);
    useEffect(() => {
        if (html_recibo) {
            Swal.fire({
                title: '¿Desea imprimir el recibo?',
                showCancelButton: true,
                confirmButtonText: 'Sí',
                cancelButtonText: 'Cancelar',
                icon: 'warning',
                didOpen: () => {
                    document.body.classList.remove('swal2-height-auto');
                }
            }).then((result) => {
                if (result.isConfirmed) {
                    const win = window.open('', '_blank');
                    win.document.write(html_recibo);
                    win.document.close();

                    // Esperamos un poco para que cargue todo el HTML (incluida la imagen)
                    setTimeout(() => {
                        win.focus();
                        win.print();

                        // Opcional: cerrar automáticamente después de imprimir
                        win.onafterprint = () => {
                            win.close();
                        };
                    }, 500); // Ajustá el delay si fuera necesario
                }
            }).finally(() => {
                dispatch(resetRecibos())
            });
        }
    }, [html_recibo]);
    useEffect(() => {
        if (codigo && codigo !== 4) {
            Swal.fire({
                title: message,
                input: 'textarea',
                inputLabel: 'Motivo de la anulación',
                inputPlaceholder: 'Ingrese el motivo...',
                inputAttributes: { 'aria-label': 'Motivo de la anulación' },
                showCancelButton: true,
                confirmButtonText: 'Sí, anular',
                cancelButtonText: 'Cancelar',
                icon: 'warning',
                preConfirm: (motivo) => {
                    if (!motivo || !motivo.trim()) {
                        Swal.showValidationMessage('El motivo es obligatorio')
                    }
                    return motivo
                },
                didOpen: () => {
                    document.body.classList.remove('swal2-height-auto');
                }
            }).then((result) => {
                if (result.isConfirmed) {
                    dispatch(reset())
                    dispatch(anulacionFactura({
                        id_registro: id_registro, id_factura: id_factura,
                        tipo_factura: tipo_factura, cliente: cliente_factura, tipo: tipo_deuda,
                        motivo: result.value
                    }))
                }

                else if (result.isDismissed) {
                    dispatch(reset())
                }
            })
        }
        if (codigo == 4) {
            Swal.fire({
                title: message,
                input: 'textarea',
                inputLabel: 'Motivo de la anulación',
                inputPlaceholder: 'Ingrese el motivo...',
                inputAttributes: { 'aria-label': 'Motivo de la anulación' },
                showCancelButton: true,
                confirmButtonText: 'Sí, anular',
                cancelButtonText: 'Cancelar',
                icon: 'warning',
                preConfirm: (motivo) => {
                    if (!motivo || !motivo.trim()) {
                        Swal.showValidationMessage('El motivo es obligatorio')
                    }
                    return motivo
                },
                didOpen: () => {
                    document.body.classList.remove('swal2-height-auto');
                }
            }).then((result) => {
                if (result.isConfirmed) {
                    dispatch(reset())
                    dispatch(anulacionDeuda({
                        id_registro: id_registro, tipo: tipo_deuda, motivo: result.value
                    }))
                }

                else if (result.isDismissed) {
                    dispatch(reset())
                }
            })
        }

    }, [isError, isSuccess, codigo])
    const onSuccess = useCallback(() => {
        closeModal()

        if (id) {
            dispatch(getCtaCteCliente({ id_cliente: id, ver_anulados: verAnulados }))
        } else if (form.id_cliente) {
            dispatch(getCtaCteCliente({ id_cliente: form.id_cliente, ver_anulados: verAnulados }))
        }
    }, [id, form.id_cliente, verAnulados, dispatch])
    useEffect(() => {
        if (!codigo) {
            if (isError && message) {
                toast.error(message, {
                    position: "bottom-center",
                    autoClose: 5000,
                    hideProgressBar: false,
                    closeOnClick: true,
                    pauseOnHover: true,
                    draggable: true,
                    theme: "colored",
                });
                dispatch(reset());
            }

            if (isSuccess && message) {
                toast.success(message, {
                    position: "bottom-center",
                    autoClose: 5000,
                    hideProgressBar: false,
                    closeOnClick: true,
                    pauseOnHover: true,
                    draggable: true,
                    theme: "colored",
                });
                dispatch(reset());
                if (onSuccess) onSuccess();
            }

        }
    }, [isError, isSuccess, message, dispatch, reset, onSuccess]);
    const handleChange = (e) => {
        const { name, value } = e.target;
        setForm({
            ...form,
            [name]: value,
        });
    };
    const closeModal = () => {
        setIsModalOpen(false)
        setForm(prev => ({
            id_cliente: id ? id : prev.id_cliente ? prev.id_cliente : '',
            fecha: '',
            usuario: username,
            id_forma_cobro: '',
            id_forma_cobro_2: '',
            id_forma_cobro_3: '',
            importe_cobro: '',
            importe_cobro_2: '',
            importe_cobro_3: '',
            observacion: '',
        }))
        setErrorsInputs({})
    }
    const openModal = () => {
        setForm(prev => ({
            ...prev,
            fecha: '',
            id_forma_cobro: '',
            id_forma_cobro_2: '',
            id_forma_cobro_3: '',
            importe_cobro: '',
            importe_cobro_2: '',
            importe_cobro_3: '',
            observacion: '',
        }))
        setErrorsInputs({})
        setIsModalOpen(true)
    }
    const handleSubmit = () => {
        // Cliente: toast porque el select queda detrás del modal
        if (!id && !form.id_cliente) {
            toast.warning("Seleccioná un cliente antes de registrar el cobro", {
                position: "top-center",
                autoClose: 3000,
                theme: "colored",
            })
            return
        }
        const newErrors = validate()
        if (Object.keys(newErrors).length) {
            setErrorsInputs(newErrors)
            return
        }
        dispatch(postPago(form))
        // No cerramos el modal acá — onSuccess lo cierra cuando llega la respuesta
    }
    const handleEstadoDeuda = (id, tipo) => {
        dispatch(getEstadoDeuda({ id: id, tipo: tipo }))
    }
    const handleAnulacionRecibo = (nro_comprobante) => {
        Swal.fire({
            title: '¿Desea anular el recibo?',
            input: 'textarea',
            inputLabel: 'Motivo de la anulación',
            inputPlaceholder: 'Ingrese el motivo...',
            inputAttributes: { 'aria-label': 'Motivo de la anulación' },
            showCancelButton: true,
            confirmButtonText: 'Sí, anular',
            cancelButtonText: 'Cancelar',
            icon: 'warning',
            preConfirm: (motivo) => {
                if (!motivo || !motivo.trim()) {
                    Swal.showValidationMessage('El motivo es obligatorio')
                }
                return motivo
            },
            didOpen: () => {
                document.body.classList.remove('swal2-height-auto');
            }
        }).then((result) => {
            if (result.isConfirmed) {
                dispatch(reset())
                dispatch(anulacionRecibo({
                    nro_recibo: nro_comprobante, motivo: result.value
                }))
            }

            else if (result.isDismissed) {
                dispatch(reset())
            }
        })
    }
    const handleAnulacionDevolucionGarantia = (id_registro) => {
        Swal.fire({
            title: '¿Desea anular el registro de devolución de garantía?',
            text: 'Solo se anulará el registro informativo en Renting (no afecta asientos en PA6).',
            input: 'textarea',
            inputLabel: 'Motivo de la anulación',
            inputPlaceholder: 'Ingrese el motivo...',
            inputAttributes: { 'aria-label': 'Motivo de la anulación' },
            showCancelButton: true,
            confirmButtonText: 'Sí, anular',
            cancelButtonText: 'Cancelar',
            icon: 'warning',
            preConfirm: (motivo) => {
                if (!motivo || !motivo.trim()) {
                    Swal.showValidationMessage('El motivo es obligatorio')
                }
                return motivo
            },
            didOpen: () => {
                document.body.classList.remove('swal2-height-auto');
            }
        }).then((result) => {
            if (result.isConfirmed) {
                dispatch(reset())
                dispatch(anulacionDevolucionGarantia({
                    id_registro, motivo: result.value
                }))
            } else if (result.isDismissed) {
                dispatch(reset())
            }
        })
    }
    const handleAnulacionDevolucionSaldo = (id_registro) => {
        Swal.fire({
            title: '¿Desea anular la devolución de excedente?',
            text: 'Solo se anulará el movimiento en Renting (no afecta asientos en PA6).',
            input: 'textarea',
            inputLabel: 'Motivo de la anulación',
            inputPlaceholder: 'Ingrese el motivo...',
            inputAttributes: { 'aria-label': 'Motivo de la anulación' },
            showCancelButton: true,
            confirmButtonText: 'Sí, anular',
            cancelButtonText: 'Cancelar',
            icon: 'warning',
            preConfirm: (motivo) => {
                if (!motivo || !motivo.trim()) {
                    Swal.showValidationMessage('El motivo es obligatorio')
                }
                return motivo
            },
            didOpen: () => {
                document.body.classList.remove('swal2-height-auto');
            }
        }).then((result) => {
            if (result.isConfirmed) {
                dispatch(reset())
                dispatch(anulacionDevolucionSaldo({
                    id_registro, motivo: result.value
                }))
            } else if (result.isDismissed) {
                dispatch(reset())
            }
        })
    }
    const renderFecha = (data) => {
        if (data.value) {
            let fechaSplit = data.value.split("-")
            return `${fechaSplit[2]}/${fechaSplit[1]}/${fechaSplit[0]}`
        }

    }
    const tipoAnulacionMap = { 1: 'factura', 2: 'deuda', 3: 'factura', 4: 'recibo', 5: 'devolucion_garantia', 6: 'devolucion_saldo' }

    const handleVerMotivo = async (tipo_num, id_registro) => {
        const tipo = tipoAnulacionMap[tipo_num] || 'deuda'
        try {
            const res = await axios.post(
                import.meta.env.VITE_REACT_APP_HOST + 'ctacte/getMotivoAnulacion',
                { tipo, id_registro },
                { withCredentials: true }
            )
            if (res.data?.status) {
                const { motivo, usuario_nombre, usuario_email, fecha } = res.data.data
                const nombreMostrar = usuario_nombre || usuario_email || '-'
                const fechaFormateada = fecha ? new Date(fecha).toLocaleString('es-AR') : '-'
                Swal.fire({
                    title: 'Motivo de anulación',
                    html: `
                        <div style="text-align:left; font-size:14px; line-height:1.7">
                            <p><strong>Motivo:</strong></p>
                            <p style="background:#f5f5f5; padding:10px; border-radius:6px; border-left:4px solid #d32f2f">${motivo}</p>
                            <p><strong>Anulado por:</strong> ${nombreMostrar}</p>
                            <p><strong>Fecha:</strong> ${fechaFormateada}</p>
                        </div>`,
                    icon: 'info',
                    confirmButtonText: 'Cerrar',
                    didOpen: () => { document.body.classList.remove('swal2-height-auto') }
                })
            } else {
                Swal.fire({ icon: 'warning', title: 'Sin registro', text: res.data?.message || 'No se encontró el motivo de anulación.' })
            }
        } catch {
            Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo obtener el motivo de anulación.' })
        }
    }

    const renderAnulacion = (data) => {
        const row = data.data
        const isDeposito = row.concepto && (row.concepto.toLowerCase().includes("deposito") || row.concepto.toLowerCase().includes("depósito") || row.concepto.toLowerCase().includes("gtia") || row.concepto.toLowerCase().includes("garantía"));

        const saldoGarantia = (row.debe || 0) - (row.garantia_devuelta || 0);

        // Fila ya anulada → mostrar botón "Ver motivo"
        if (row.anulado) {
            return (
                <button
                    onClick={() => handleVerMotivo(row.tipo, row.id_registro)}
                    style={{
                        color: '#b71c1c', fontSize: "11px",
                        textDecoration: 'underline', background: 'none', border: 'none',
                        cursor: 'pointer', fontStyle: 'italic'
                    }}
                >
                    Ver motivo de anulación
                </button>
            )
        }

        if (isDeposito && row.debe > 0 && saldoGarantia > 0) {
            return (
                <button
                    onClick={() => {
                        setFormDevolucion(prev => ({
                            ...prev,
                            importe: saldoGarantia,
                            id_contrato: row.id_registro
                        }))
                        setIsModalDevolucionOpen(true)
                    }}
                    style={{
                        color: '#2e7d32', fontSize: "11px", fontWeight: "bold",
                        textDecoration: 'underline', background: 'none', border: 'none',
                        cursor: 'pointer'
                    }}
                >
                    Devolver
                </button>
            )
        }

        if (userRoles.includes("1") || userRoles.includes("2")) {
            if (row.tipo == 6) {
                return (
                    <button
                        onClick={() => handleAnulacionDevolucionSaldo(row.id_registro)}
                        style={{
                            color: '#1976d2', fontSize: "11px",
                            textDecoration: 'underline', background: 'none', border: 'none',
                            cursor: 'pointer'
                        }}
                    >
                        Anular
                    </button>
                );
            }
            if (row.tipo == 5) {
                return (
                    <button
                        onClick={() => handleAnulacionDevolucionGarantia(row.id_registro)}
                        style={{
                            color: '#1976d2', fontSize: "11px",
                            textDecoration: 'underline', background: 'none', border: 'none',
                            cursor: 'pointer'
                        }}
                    >
                        Anular
                    </button>
                );
            }
            if (row.tipo == 4) {
                return (
                    <button
                        onClick={() => handleAnulacionRecibo(row.nro_comprobante)}
                        style={{
                            color: '#1976d2', fontSize: "11px",
                            textDecoration: 'underline', background: 'none', border: 'none',
                            cursor: 'pointer'
                        }}
                    >
                        Anular
                    </button>
                );
            }
            else {
                return (
                    <button
                        onClick={() => handleEstadoDeuda(row.id_registro, row.tipo)}
                        style={{
                            color: '#1976d2', fontSize: "11px",
                            textDecoration: 'underline', background: 'none', border: 'none',
                            cursor: 'pointer'
                        }}
                    >
                        Anular
                    </button>
                );
            }
        }
        return null;
    }
    const handleProcesarDevolucion = async () => {
        if (!formDevolucion.importe || Number(formDevolucion.importe) <= 0) {
            Swal.fire({
                icon: "warning",
                title: "Importe inválido",
                text: "Por favor ingrese un importe válido mayor a cero."
            });
            return;
        }

        const data = {
            id_cliente: id || form.id_cliente || (cliente?.length > 0 ? cliente[0].id : null),
            fecha: formDevolucion.fecha,
            importe: formDevolucion.importe,
            observacion: formDevolucion.observacion,
            usuario_alta_registro: username,
            id_contrato: formDevolucion.id_contrato
        };

        setIsDevolviendo(true);
        dispatch(postDevolucionGarantia(data)).then((res) => {
            setIsDevolviendo(false);
            if (!res.error) {
                setFormDevolucion({
                    fecha: new Date().toISOString().split('T')[0],
                    importe: '',
                    observacion: '',
                    id_contrato: ''
                });
                setIsModalDevolucionOpen(false);
                dispatch(getCtaCteCliente({ id_cliente: id ? id : form.id_cliente, ver_anulados: verAnulados }));
                Swal.fire({
                    icon: "success",
                    title: "Devolución Registrada",
                    text: res.payload.message || "Se registró correctamente",
                    timer: 2500,
                    showConfirmButton: false
                });
            } else {
                Swal.fire({
                    icon: "error",
                    title: "Error al registrar la devolución",
                    text: res.payload?.message || res.payload || "No se pudo registrar la devolución."
                });
            }
        }).catch(() => {
            setIsDevolviendo(false);
        });
    }
    const openModalDevolucionSaldo = () => {
        setIsModalDevolucionSaldoOpen(true);
    };
    const renderImportes = (data) => {
        const value = Number(data.value) || 0;

        return value !== 0
            ? value.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
            : "";
    }
    const renderSaldo = (data) => {
        const value = Number(data.value) || 0;

        return value.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })

    }
    const customStyles = {
        container: (provided) => ({
            ...provided,
            width: '18rem',
            fontSize: "10px"
        })
    };

    const handleActualizar = () => {
        if (form.id_cliente) {
            dispatch(getCtaCteCliente({ id_cliente: form.id_cliente, ver_anulados: verAnulados }))
        }
        if (id) {
            dispatch(getCtaCteCliente({ id_cliente: id, ver_anulados: verAnulados }))
        }
    }
    const validate = () => {
        const newErrors = {}
        if (!form.fecha) newErrors.fecha = "La fecha es obligatoria"
        if (!form.id_forma_cobro) newErrors.id_forma_cobro = "Seleccioná una forma de cobro"
        if (!form.importe_cobro) newErrors.importe_cobro = "El importe es obligatorio"
        return newErrors
    }
    const handleExportarExcel = async () => {
        const clienteId = id || form.id_cliente;
        if (!clienteId) {
            toast.warning("Seleccioná un cliente antes de exportar", {
                position: "top-center",
                autoClose: 3000,
                theme: "colored",
            });
            return;
        }

        try {
            toast.info("Exportando...", { autoClose: 2000, position: "bottom-right", theme: "colored" });
            const response = await axios.post(
                import.meta.env.VITE_REACT_APP_HOST + "ctacte/exportarCtacteCliente",
                { id_cliente: clienteId },
                {
                    withCredentials: true,
                    responseType: 'blob'
                }
            );
            let fileName = `CtaCte_${clienteId}.xlsx`;
            const disposition = response.headers['content-disposition'];
            if (disposition && disposition.indexOf('attachment') !== -1) {
                const filenameRegex = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/;
                const matches = filenameRegex.exec(disposition);
                if (matches != null && matches[1]) {
                    fileName = matches[1].replace(/['"]/g, '');
                }
            }
            const blob = new Blob([response.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            saveAs(blob, fileName);
        } catch (error) {
            console.error(error);
            toast.error("Ocurrió un error al exportar la cuenta corriente", {
                position: "bottom-center",
                autoClose: 5000,
                theme: "colored",
            });
        }
    }

    return (

        <div className={styles.container}>
            <ToastContainer style={{ zIndex: 99999 }} />
            {isLoading && (
                <div className={styles.spinnerOverlay}>
                    <ClipLoader
                        size={60}
                        color="#800020" // bordó
                        loading={true}
                    />
                    <span className={styles.loadingText}>Cargando...</span>
                </div>
            )}
            <h2>Cobros clientes</h2>
            <div style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between"
            }}>
                {
                    !id &&

                    <div className={styles.inputWrapper} >
                        <span>Clientes</span>
                        <div className={styles.selectWithIcon} style={{
                            width: "20rem"
                        }}>

                            <Select
                                options={opcionesClientes}
                                value={
                                    opcionesClientes?.find(
                                        (opt) => String(opt.value) === String(form.id_cliente)
                                    ) || null
                                }
                                onChange={(option) => {
                                    setForm((prevForm) => ({
                                        ...prevForm,
                                        id_cliente: option?.value || "",
                                    }));
                                    setErrorsInputs(p => ({ ...p, id_cliente: undefined }))
                                }}
                                placeholder="Seleccione un cliente"
                                filterOption={(option, inputValue) =>
                                    option.data.searchKey.includes(inputValue.toLowerCase())
                                }
                                styles={customStyles}

                            />
                            {errorsInputs.id_cliente && (
                                <span style={{ color: "#d32f2f", fontSize: "11px", marginTop: "4px", display: "block" }}>
                                    {errorsInputs.id_cliente}
                                </span>
                            )}

                        </div>
                    </div>
                }
                {
                    id && cliente?.length && (
                        <h2>
                            {cliente[0]["nombre"] ? cliente[0]["nombre"] + " " + cliente[0]["apellido"] : cliente[0]["razon_social"]}
                        </h2>)
                }

                <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                    <button
                        onClick={handleActualizar}
                        className={styles.refreshButton}
                        style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: 0, height: "38px", boxSizing: "border-box" }}
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
                            <path d="M21 3v5h-5" />
                        </svg>
                        Actualizar
                    </button>
                    <button
                        onClick={openModal}
                        className={styles.refreshButton}
                        style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: 0, height: "38px", boxSizing: "border-box" }}
                    >
                        <span style={{ fontSize: "16px", lineHeight: 1, fontWeight: 400 }}>+</span>
                        Alta de cobro
                    </button>
                    {(userRoles.includes("1") || userRoles.includes("2")) && Boolean(id || form.id_cliente) && (
                        <button
                            onClick={openModalDevolucionSaldo}
                            className={styles.refreshButton}
                            style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: 0, height: "38px", boxSizing: "border-box" }}
                        >
                            <i className="fa-solid fa-rotate-left" aria-hidden="true" />
                            Devolución excedente
                        </button>
                    )}
                    <button
                        onClick={handleExportarExcel}
                        className={styles.refreshButton}
                        style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: 0, height: "38px", boxSizing: "border-box" }}
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                            <polyline points="14 2 14 8 20 8"></polyline>
                            <line x1="16" y1="13" x2="8" y2="13"></line>
                            <line x1="16" y1="17" x2="8" y2="17"></line>
                            <polyline points="10 9 9 9 8 9"></polyline>
                        </svg>
                        Exportar Excel
                    </button>
                </div>
            </div>

            <DataGrid
                className={styles.dataGrid}
                dataSource={ctacteCliente ? ctacteCliente : null}
                showBorders={true}
                style={{ fontFamily: "IBM" }}
                rowAlternationEnabled={true}
                allowColumnResizing={true}
                wordWrapEnabled={true}
                onRowPrepared={(e) => {
                    if (e.rowType === "data" && e.data) {
                        if (e.data.anulado) {
                            e.rowElement.style.backgroundColor = "#ededed";
                            e.rowElement.style.color = "#777777";
                        } else if (e.data.tipo === 5) {
                            e.rowElement.style.backgroundColor = "#f1f8e9";
                            e.rowElement.style.fontStyle = "italic";
                        } else if (e.data.tipo === 6) {
                            e.rowElement.style.backgroundColor = "#fff8e1";
                        }
                    }
                }}
                height={600}
                columnAutoWidth={true}>
                <Scrolling mode="standard" />
                <Column dataField="fecha" cellRender={renderFecha} caption="Fecha" width={110} />
                <Column dataField="concepto" caption="Concepto" width={580} />
                <Column dataField="nro_comprobante" caption="Nro. recibo/factura" />
                <Column dataField="debe" alignment="right" caption="Debe" cellRender={renderImportes} />
                <Column dataField="haber" alignment="right" caption="Haber" cellRender={renderImportes} />
                <Column
                    dataField="garantia_devuelta"
                    alignment="right"
                    caption="Garantía Dev."
                    cellRender={(data) => {
                        const val = Number(data.value);
                        if (!val || val <= 0) return "";
                        const formatted = val.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
                        const row = data.data;
                        if (row?.tipo === 2) {
                            const debe = Number(row.debe) || 0;
                            const isTotal = debe > 0 && val >= debe - 0.01;
                            return (
                                <span
                                    title={isTotal ? "Garantía devuelta totalmente" : "Garantía devuelta parcialmente"}
                                    style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: "4px",
                                        color: "#2e7d32",
                                        fontWeight: 600
                                    }}
                                >
                                    <span>✓</span>
                                    <span>{formatted}</span>
                                </span>
                            );
                        }
                        if (row?.tipo === 5) {
                            return (
                                <span style={{ color: "#2e7d32", fontWeight: 600 }}>
                                    {formatted}
                                </span>
                            );
                        }
                        return formatted;
                    }}
                />
                <Column dataField="saldo" alignment="right" caption="Saldo" cellRender={renderSaldo} />
                <Column caption="" cellRender={renderAnulacion} />

            </DataGrid>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%" }}>
                <div className={styles.saldoBox}>
                    Saldo actual:
                    <p style={{ color: saldoActual < 0 ? "red" : "black" }}>
                        {saldoActual < 0
                            ? `(${Math.abs(saldoActual).toLocaleString("es-AR", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2
                            })})`
                            : saldoActual.toLocaleString("es-AR", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2
                            })
                        }
                    </p>
                </div>
                <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "14px", fontWeight: 500, color: "#333333", userSelect: "none", marginTop: "10px" }}>
                    <input
                        type="checkbox"
                        checked={verAnulados}
                        onChange={(e) => setVerAnulados(e.target.checked)}
                        style={{ cursor: "pointer", width: "16px", height: "16px", accentColor: "#800020" }}
                    />
                    Ver comprobantes anulados
                </label>
            </div>

            {isModalOpen && (
                <div
                    onClick={e => e.target === e.currentTarget && closeModal()}
                    style={{
                        position: "fixed",
                        top: 0, left: 0, right: 0, bottom: 0,
                        backgroundColor: "rgba(0, 0, 0, 0.55)",
                        backdropFilter: "blur(3px)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        zIndex: 1000
                    }}
                >
                    <div style={{
                        backgroundColor: "#fff",
                        borderRadius: "12px",
                        boxShadow: "0 20px 60px rgba(0,0,0,0.25)",
                        width: "520px",
                        maxWidth: "95vw",
                        maxHeight: "90vh",
                        overflowY: "auto",
                        display: "flex",
                        flexDirection: "column"
                    }}>
                        {/* Header del modal */}
                        <div style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            padding: "20px 24px",
                            borderBottom: "1px solid #f0f0f0",
                            backgroundColor: "#800000",
                            borderRadius: "12px 12px 0 0"
                        }}>
                            <h3 style={{ margin: 0, color: "#fff", fontSize: "17px", fontWeight: 600 }}>
                                Alta de cobro
                            </h3>
                            <button
                                onClick={() => setIsModalOpen(false)}
                                style={{
                                    background: "rgba(255,255,255,0.2)",
                                    border: "none",
                                    borderRadius: "50%",
                                    width: "32px", height: "32px",
                                    display: "flex", alignItems: "center", justifyContent: "center",
                                    cursor: "pointer",
                                    fontSize: "18px",
                                    color: "#fff",
                                    lineHeight: 1,
                                    transition: "background 0.2s"
                                }}
                                onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.35)"}
                                onMouseLeave={e => e.currentTarget.style.background = "rgba(255,255,255,0.2)"}
                            >
                                &times;
                            </button>
                        </div>

                        {/* Cuerpo del modal */}
                        <form action="" encType="multipart/form-data" style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: "0",
                            padding: "24px"
                        }}>
                            {/* Fecha */}
                            <div style={{ marginBottom: "16px" }}>
                                <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#555", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                                    Fecha <span style={{ color: "#999", fontWeight: 400, textTransform: "none" }}>(asientos y recibo)</span>
                                </label>
                                <input
                                    type="date"
                                    value={form.fecha}
                                    onChange={(e) => { handleChange(e); setErrorsInputs(p => ({ ...p, fecha: undefined })) }}
                                    name='fecha'
                                    style={{ width: "100%", boxSizing: "border-box", padding: "8px 12px", borderRadius: "6px", border: `1px solid ${errorsInputs.fecha ? "#d32f2f" : "#ddd"}`, fontSize: "14px" }}
                                />
                                {errorsInputs.fecha && <span style={{ color: "#d32f2f", fontSize: "11px", marginTop: "4px", display: "block" }}>{errorsInputs.fecha}</span>}
                            </div>

                            {/* Separador de sección */}
                            <p style={{ margin: "8px 0 14px", fontSize: "12px", fontWeight: 700, color: "#800000", textTransform: "uppercase", letterSpacing: "0.8px", borderBottom: "2px solid #f0e0e0", paddingBottom: "6px" }}>
                                Medios de pago
                            </p>

                            {/* Fila 1 */}
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 140px", gap: "12px", marginBottom: "12px" }}>
                                <div>
                                    <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#555", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.5px" }}>Forma de cobro 1</label>
                                    <select name="id_forma_cobro"
                                        onChange={(e) => { handleChange(e); setErrorsInputs(p => ({ ...p, id_forma_cobro: undefined })) }}
                                        value={form.id_forma_cobro}
                                        style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: `1px solid ${errorsInputs.id_forma_cobro ? "#d32f2f" : "#ddd"}`, fontSize: "14px" }}>
                                        <option value="" disabled>Seleccione...</option>
                                        {formasDeCobro?.length && formasDeCobro.map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}
                                    </select>
                                    {errorsInputs.id_forma_cobro && <span style={{ color: "#d32f2f", fontSize: "11px", marginTop: "4px", display: "block" }}>{errorsInputs.id_forma_cobro}</span>}
                                </div>
                                <div>
                                    <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#555", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.5px" }}>Importe</label>
                                    <input type="number" value={form.importe_cobro} name='importe_cobro'
                                        onChange={(e) => { handleChange(e); setErrorsInputs(p => ({ ...p, importe_cobro: undefined })) }}
                                        style={{ width: "100%", boxSizing: "border-box", padding: "8px 12px", borderRadius: "6px", border: `1px solid ${errorsInputs.importe_cobro ? "#d32f2f" : "#ddd"}`, fontSize: "14px" }} />
                                    {errorsInputs.importe_cobro && <span style={{ color: "#d32f2f", fontSize: "11px", marginTop: "4px", display: "block" }}>{errorsInputs.importe_cobro}</span>}
                                </div>
                            </div>

                            {/* Fila 2 */}
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 140px", gap: "12px", marginBottom: "12px" }}>
                                <div>
                                    <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#555", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.5px" }}>Forma de cobro 2</label>
                                    <select name="id_forma_cobro_2" onChange={handleChange} value={form.id_forma_cobro_2}
                                        style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #ddd", fontSize: "14px" }}>
                                        <option value="" disabled>Seleccione...</option>
                                        {formasDeCobro?.length && formasDeCobro.map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#555", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.5px" }}>Importe</label>
                                    <input type="number" value={form.importe_cobro_2} name='importe_cobro_2' onChange={handleChange}
                                        style={{ width: "100%", boxSizing: "border-box", padding: "8px 12px", borderRadius: "6px", border: "1px solid #ddd", fontSize: "14px" }} />
                                </div>
                            </div>

                            {/* Fila 3 */}
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 140px", gap: "12px", marginBottom: "16px" }}>
                                <div>
                                    <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#555", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.5px" }}>Forma de cobro 3</label>
                                    <select name="id_forma_cobro_3" onChange={handleChange} value={form.id_forma_cobro_3}
                                        style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #ddd", fontSize: "14px" }}>
                                        <option value="" disabled>Seleccione...</option>
                                        {formasDeCobro?.length && formasDeCobro.map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#555", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.5px" }}>Importe</label>
                                    <input type="number" value={form.importe_cobro_3} name='importe_cobro_3' onChange={handleChange}
                                        style={{ width: "100%", boxSizing: "border-box", padding: "8px 12px", borderRadius: "6px", border: "1px solid #ddd", fontSize: "14px" }} />
                                </div>
                            </div>

                            {/* Observación */}
                            <div style={{ marginBottom: "24px" }}>
                                <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#555", marginBottom: "6px", textTransform: "uppercase", letterSpacing: "0.5px" }}>Observación</label>
                                <textarea
                                    value={form.observacion}
                                    name='observacion'
                                    onChange={handleChange}
                                    rows={3}
                                    style={{ width: "100%", boxSizing: "border-box", padding: "8px 12px", borderRadius: "6px", border: "1px solid #ddd", fontSize: "14px", resize: "vertical", fontFamily: "inherit" }}
                                />
                            </div>

                            {/* Footer del modal */}
                            <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
                                <button
                                    type="button"
                                    onClick={() => closeModal()}
                                    disabled={isLoading}
                                    style={{
                                        padding: "10px 20px", borderRadius: "8px",
                                        border: "1px solid #ddd", background: "#fff",
                                        color: isLoading ? "#bbb" : "#555", fontSize: "14px", fontWeight: 600,
                                        cursor: isLoading ? "not-allowed" : "pointer"
                                    }}
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="button"
                                    onClick={handleSubmit}
                                    disabled={isLoading}
                                    style={{
                                        display: "flex", alignItems: "center", justifyContent: "center", gap: "8px",
                                        padding: "10px 24px", borderRadius: "8px",
                                        border: "none",
                                        backgroundColor: isLoading ? "#b36060" : "#800000",
                                        color: "#fff", fontSize: "14px", fontWeight: 600,
                                        cursor: isLoading ? "not-allowed" : "pointer",
                                        boxShadow: "0 4px 12px rgba(128,0,0,0.3)",
                                        position: "relative"
                                    }}
                                    onMouseEnter={e => { if (!isLoading) e.currentTarget.style.backgroundColor = "#a00000" }}
                                    onMouseLeave={e => { if (!isLoading) e.currentTarget.style.backgroundColor = "#800000" }}
                                >
                                    <span style={{ visibility: isLoading ? "hidden" : "visible" }}>Confirmar cobro</span>
                                    {isLoading && (
                                        <span className={styles.spinner} style={{ position: "absolute" }}></span>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {isModalDevolucionOpen && (
                <div
                    onClick={e => e.target === e.currentTarget && closeModal()}
                    style={{
                        position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
                        backgroundColor: "rgba(0, 0, 0, 0.55)", backdropFilter: "blur(3px)",
                        display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000
                    }}
                >
                    <div style={{
                        backgroundColor: "#fff", borderRadius: "12px", boxShadow: "0 20px 60px rgba(0,0,0,0.25)",
                        width: "520px", maxWidth: "95vw", display: "flex", flexDirection: "column"
                    }}>
                        <div style={{
                            display: "flex", alignItems: "center", justifyContent: "space-between",
                            padding: "20px 24px", borderBottom: "1px solid #f0f0f0",
                            backgroundColor: "#800000", borderRadius: "12px 12px 0 0"
                        }}>
                            <h3 style={{ margin: 0, color: "#fff", fontSize: "17px", fontWeight: 600 }}>
                                Devolución de Garantía
                            </h3>
                            <button
                                onClick={() => setIsModalDevolucionOpen(false)}
                                style={{
                                    background: "rgba(255,255,255,0.2)", border: "none", borderRadius: "50%",
                                    width: "32px", height: "32px", display: "flex", alignItems: "center", justifyContent: "center",
                                    cursor: "pointer", fontSize: "18px", color: "#fff"
                                }}
                            >
                                &times;
                            </button>
                        </div>
                        <form style={{ display: "flex", flexDirection: "column", gap: "0", padding: "24px" }}>
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginBottom: "16px" }}>
                                <div>
                                    <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#555", marginBottom: "6px", textTransform: "uppercase" }}>
                                        Fecha de Devolución
                                    </label>
                                    <input
                                        type="date"
                                        value={formDevolucion.fecha}
                                        onChange={(e) => setFormDevolucion({ ...formDevolucion, fecha: e.target.value })}
                                        style={{ width: "100%", boxSizing: "border-box", padding: "8px 12px", borderRadius: "6px", border: "1px solid #ddd", fontSize: "14px" }}
                                    />
                                </div>
                                <div>
                                    <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#555", marginBottom: "6px", textTransform: "uppercase" }}>Importe Devuelto</label>
                                    <input
                                        type="number"
                                        value={formDevolucion.importe}
                                        onChange={(e) => setFormDevolucion({ ...formDevolucion, importe: e.target.value })}
                                        style={{ width: "100%", boxSizing: "border-box", padding: "8px 12px", borderRadius: "6px", border: "1px solid #ddd", fontSize: "14px" }}
                                    />
                                </div>
                            </div>

                            <div style={{ marginBottom: "24px" }}>
                                <label style={{ display: "block", fontSize: "12px", fontWeight: 600, color: "#555", marginBottom: "6px", textTransform: "uppercase" }}>Observación</label>
                                <textarea
                                    value={formDevolucion.observacion}
                                    onChange={(e) => setFormDevolucion({ ...formDevolucion, observacion: e.target.value })}
                                    rows={2}
                                    style={{ width: "100%", boxSizing: "border-box", padding: "8px 12px", borderRadius: "6px", border: "1px solid #ddd", fontSize: "14px", resize: "vertical" }}
                                />
                            </div>

                            <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
                                <button
                                    type="button"
                                    disabled={isDevolviendo}
                                    onClick={() => setIsModalDevolucionOpen(false)}
                                    style={{ padding: "10px 20px", borderRadius: "8px", border: "1px solid #ddd", background: "#fff", color: "#555", fontSize: "14px", fontWeight: 600, cursor: isDevolviendo ? "not-allowed" : "pointer", opacity: isDevolviendo ? 0.6 : 1 }}
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="button"
                                    disabled={isDevolviendo}
                                    onClick={() => handleProcesarDevolucion()}
                                    style={{ padding: "10px 24px", borderRadius: "8px", border: "none", backgroundColor: "#800000", color: "#fff", fontSize: "14px", fontWeight: 600, cursor: isDevolviendo ? "not-allowed" : "pointer", boxShadow: "0 4px 12px rgba(128,0,0,0.3)", opacity: isDevolviendo ? 0.6 : 1 }}
                                    onMouseEnter={e => { if (!isDevolviendo) e.currentTarget.style.backgroundColor = "#a00000" }}
                                    onMouseLeave={e => { if (!isDevolviendo) e.currentTarget.style.backgroundColor = "#800000" }}
                                >
                                    {isDevolviendo ? "Procesando..." : "Procesar Devolución"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <DevolucionSaldoModal
                isOpen={isModalDevolucionSaldoOpen}
                onClose={() => setIsModalDevolucionSaldoOpen(false)}
                idCliente={id || form.id_cliente || (cliente?.length > 0 ? cliente[0].id : null)}
                showClienteSelect={true}
                clienteDisabled={true}
                opcionesClientes={opcionesClientes}
                clienteLabel={
                    cliente?.length > 0
                        ? `${cliente[0].nro_documento || ''} ${cliente[0].nombre ? `${cliente[0].nombre} ${cliente[0].apellido || ''}` : cliente[0].razon_social || ''}`.trim()
                        : ''
                }
                username={username}
            />
        </div>
    )
}

export default PagosClientes