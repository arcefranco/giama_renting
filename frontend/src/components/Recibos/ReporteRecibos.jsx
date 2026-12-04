import React, { useEffect, useState } from 'react'
import { useDispatch, useSelector } from "react-redux"
import DataGrid, {
    Column, Scrolling, Paging, TotalItem, Summary, Lookup,
    SearchPanel, HeaderFilter, FilterRow, Export
} from "devextreme-react/data-grid"
import 'devextreme/dist/css/dx.carmine.css';
import { ClipLoader } from "react-spinners";
import { ToastContainer, toast } from 'react-toastify';
import { useToastFeedback } from '../../customHooks/useToastFeedback.jsx';
import { getRecibos, reset, getReciboByIdSlice } from '../../reducers/Recibos/recibosSlice.js'
import { anulacionRecibo } from '../../reducers/PagosClientes/pagosClientesSlice.js';
import { getClientes } from '../../reducers/Clientes/clientesSlice';
import { getVehiculos } from '../../reducers/Vehiculos/vehiculosSlice';
import { getFormasDeCobro } from '../../reducers/Generales/generalesSlice.js';
import styles from "./ReporteRecibos.module.css"
import { Workbook } from 'devextreme-exceljs-fork';
import { saveAs } from 'file-saver-es';
import { exportDataGrid } from 'devextreme/excel_exporter';
import Swal from 'sweetalert2';
import ReportHeader from '../ReportHeader/ReportHeader';

const ReporteRecibos = () => {
    const dispatch = useDispatch()
    useEffect(() => {
        dispatch(getRecibos())
        dispatch(getClientes())
        dispatch(getVehiculos())
        dispatch(getFormasDeCobro())
        return () => {
            dispatch(reset())
        }
    }, [dispatch])
    const {
        recibos,
        isLoading,
        message,
        isError,
        isSuccess,
        html_recibo
    } = useSelector((state) => state.recibosReducer)
    const { roles } = useSelector((state) => state.loginReducer);
    const userRoles = roles ? roles.split(",") : [];
    const {
        clientes
    } = useSelector((state) => state.clientesReducer)
    const {
        vehiculos
    } = useSelector((state) => state.vehiculosReducer)
    const { formasDeCobro } = useSelector((state) => state.generalesReducer)
    useToastFeedback({
        isError,
        isSuccess,
        message,
        resetAction: reset,
    })
    useEffect(() => {
        if (html_recibo) {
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
            }, 500)
        }
    }, [html_recibo]);

    const renderFecha = (data) => {
        if (data.value) {
            let fechaSplit = data?.value?.split("-")
            return `${fechaSplit[2]}/${fechaSplit[1]}/${fechaSplit[0]}`
        }
    }
    const calculateFechaFilter = (filterValue, operation) => {
        if (!filterValue) {
            return null;
        }

        // Expresión regular que valida el formato DD/MM/YYYY (o DD-MM-YYYY)
        const dateRegex = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/;
        const match = filterValue.match(dateRegex);

        if (match) {
            // match[1]=Día, match[2]=Mes, match[3]=Año
            const [full, day, month, year] = match;

            // Aseguramos que Mes y Día tengan dos dígitos
            const normalizedDay = day.padStart(2, '0');
            const normalizedMonth = month.padStart(2, '0');

            // Transformar a formato YYYY-MM-DD
            const formattedDate = `${year}-${normalizedMonth}-${normalizedDay}`;

            // Devolver la expresión de filtro
            // [dataField, 'operacion', valor_formateado_a_YMD]
            return ["fecha", operation, formattedDate];

        }

        // Si no es un formato DD/MM/YYYY válido, se busca el valor tal cual
        return ["fecha", operation, filterValue];
    };
    const renderNombreCliente = (data) => {
        if (data.value) {
            const cliente = clientes?.find(e => e.id == data.value)
            return cliente ? <div>
                <span>{cliente?.nombre} {" "} {cliente?.apellido}</span>
            </div> : <div></div>
        }
    }
    const getIdClientePorNombre = (texto) => {
        if (!texto || !clientes?.length) return null;
        const normalizar = (str) => str.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const textoNorm = normalizar(texto);
        const clienteEncontrado = clientes.find(c => {
            const nombreCompleto = normalizar(`${c.nombre} ${c.apellido}`);
            return nombreCompleto.includes(textoNorm);
        });
        return clienteEncontrado?.id || null;
    };

    const handleActualizar = () => {
        dispatch(getRecibos())
    }
    const renderImprimirRecibo = (data) => {
        const row = data.value
        return (
            <button
                style={{
                    color: "#175fbb", fontSize: "11px",
                    textDecoration: 'underline', background: 'none', border: 'none',
                    cursor: "pointer"
                }}
                onClick={() => {
                    dispatch(getReciboByIdSlice({ id: row }))
                }}
            >
                Imprimir
            </button>
        )

    }
    const renderAnularRecibo = (data) => {
        const row = data.value
        const recibo = recibos?.find(e => e.id == data.value)

        return (
            recibo?.anulado == 1 ?
                <button
                    style={{
                        color: "#888888ff", fontSize: "11px",
                        textDecoration: 'underline', background: 'none', border: 'none',

                    }}
                >
                    Anular
                </button>
                :
                <button
                    style={{
                        color: "#175fbb", fontSize: "11px",
                        textDecoration: 'underline', background: 'none', border: 'none',
                        cursor: "pointer"
                    }}
                    onClick={() => swalAnulacion(row)}
                >
                    Anular
                </button>
        )

    }

    const getVehiculoExportValue = (id_vehiculo) => {
        if (!id_vehiculo) return '';
        const vehiculo = vehiculos?.find(e => e.id == id_vehiculo);
        if (!vehiculo) return "SIN DATOS";

        // Obtener dominio
        const dominio = vehiculo.dominio || vehiculo.dominio_provisorio || "SIN DOMINIO";

        // Obtener modelo
        const modeloNombre = modelos?.find(e => e.id == vehiculo.modelo)?.nombre || "";

        return `${dominio} ${modeloNombre}`;
    };

    // Cliente: Nombre y Apellido
    const getClienteExportValue = (id_cliente) => {
        if (!id_cliente) return '';
        const cliente = clientes?.find(e => e.id == id_cliente);
        return cliente ? `${cliente.nombre} ${cliente.apellido}` : '';
    };

    // Fechas: YYYY-MM-DD a DD/MM/YYYY
    const getFechaExportValue = (fecha_iso) => {
        if (!fecha_iso) return '';
        const fechaSplit = fecha_iso.split("-");
        // Formato DD/MM/YYYY
        return `${fechaSplit[2]}/${fechaSplit[1]}/${fechaSplit[0]}`;
    };
    const onExporting = (e) => {
        const workbook = new Workbook();
        const worksheet = workbook.addWorksheet('Contratos');

        exportDataGrid({
            component: e.component,
            worksheet: worksheet,
            autoFilterEnabled: true,

            // ******* Lógica para sobrescribir los valores en el Excel *******
            customizeCell: ({ gridCell, excelCell }) => {
                if (gridCell.rowType === 'data') {
                    const dataField = gridCell.column.dataField;
                    const rawValue = gridCell.data[dataField]; // Valor original del array 'contratos'

                    // Columna Vehículo (id_vehiculo)
                    if (dataField === 'id_vehiculo') {
                        excelCell.value = getVehiculoExportValue(rawValue);
                    }
                    // Columna Cliente (id_cliente)
                    else if (dataField === 'id_cliente') {
                        excelCell.value = getClienteExportValue(rawValue);
                    }
                    // Columnas de Fecha (fecha_desde, fecha_hasta)
                    else if (dataField === 'fecha') {
                        excelCell.value = getFechaExportValue(rawValue);
                    }
                }
            },
            // ***************************************************************
        }).then(() => {
            workbook.xlsx.writeBuffer().then((buffer) => {
                saveAs(new Blob([buffer], { type: 'application/octet-stream' }), 'Listado_Recibos.xlsx');
            });
        });
    };

    const swalAnulacion = (id) => {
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
                dispatch(anulacionRecibo({ nro_recibo: id, motivo: result.value }))
            }
        })
    }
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
                    <span className={styles.loadingText}>Cargando recibos...</span>
                </div>
            )}
            <ReportHeader
                title="Listado de recibos"
                onRefresh={handleActualizar}
                isLoading={isLoading}
            />
            {/*<div className={styles.filter}>
    <div style={{display: "grid",
    gridTemplateColumns: "1fr 1fr",
    columnGap: "4rem"}}>
      <div className={styles.inputContainer}>
      <span>Fecha desde: </span>
      <input name='fecha_desde' value={form["fecha_desde"]} onChange={handleChange} type="date" />
      </div>
      <div className={styles.inputContainer}>
      <span>Fecha hasta: </span>
      <input name='fecha_hasta' value={form["fecha_hasta"]} onChange={handleChange} type="date" />
      </div>
    </div>
      <button className={styles.searchButton} onClick={handleSubmit}>Buscar</button>
            </div> */}
            <DataGrid
                className={styles.dataGrid}
                dataSource={recibos || []}
                showBorders={true}
                style={{ fontFamily: "IBM" }}
                rowAlternationEnabled={true}
                allowColumnResizing={true}
                columnAutoWidth={true}
                height={650}
                onExporting={onExporting}
            >
                <Export enabled={true} fileName="Listado_Recibos" />
                <FilterRow visible={true} showAllText={""} />
                <SearchPanel visible={true} highlightCaseSensitive={true} />
                <HeaderFilter visible={true} />
                <Scrolling mode="standard" />
                <Paging defaultPageSize={15} />
                <Column dataField="id" caption="Nro. Recibo" width={100} dataType="string" alignment="left" />
                <Column
                    dataField="fecha"
                    caption="Fecha"
                    cellRender={renderFecha}
                    alignment="center"
                    dataType="string" // Forzar editor de texto
                    allowSearch={true}
                    allowHeaderFiltering={false} // Eliminar el desplegable del encabezado
                    calculateFilterExpression={calculateFechaFilter}
                >
                </Column>
                {/* COLUMNA CLIENTE (Nombre) */}
                <Column
                    dataField="id_cliente"
                    caption="Cliente"
                    dataType="string"
                    alignment="center"
                    cellRender={renderNombreCliente}
                    allowHeaderFiltering={false}
                    calculateFilterExpression={(filterValue, selectedFilterOperation, target) => {
                        if (!filterValue) return;
                        // Creamos una expresión personalizada: buscamos coincidencias en nombre o apellido
                        return [
                            ["id_cliente", "=", getIdClientePorNombre(filterValue)]
                        ];
                    }}
                />

                {/* COLUMNA CUIL/CUIT */}
                <Column
                    caption="CUIL/CUIT"
                    alignment="center"
                    allowFiltering={true}
                    allowHeaderFiltering={false}
                    calculateCellValue={(rowData) => {
                        if (!clientes?.length) return "";
                        const cliente = clientes.find(c => c.id === rowData.id_cliente);
                        return cliente?.nro_documento || "";
                    }}
                    cellRender={({ value }) => <span>{value}</span>}
                />

                <Column
                    caption="Dominio"
                    alignment="center"
                    allowFiltering={true}
                    allowHeaderFiltering={false}
                    dataType="string" // 🔹 importante
                    calculateCellValue={(rowData) => {
                        const vehiculo = vehiculos?.find(e => e.id == rowData.id_vehiculo);
                        return vehiculo?.dominio || vehiculo?.dominio_provisorio || "SIN DOMINIO";
                    }}
                    cellRender={({ value }) => <span>{value}</span>}
                />
                <Column
                    dataField="id_forma_cobro"
                    caption="Forma de pago"
                    alignment="right"
                >
                    <Lookup
                        dataSource={formasDeCobro}
                        valueExpr="id"
                        displayExpr="nombre"
                    />
                </Column>
                <Column dataField="importe_total_1" caption="Importe" dataType="string" alignment="right" allowFiltering={false} allowHeaderFiltering={true} />
                <Column
                    dataField="id_forma_cobro_2"
                    caption="Forma de pago 2"
                    alignment="right"
                >
                    <Lookup
                        dataSource={formasDeCobro}
                        valueExpr="id"
                        displayExpr="nombre"
                    />
                </Column>
                <Column dataField="importe_total_2" caption="Importe 2" dataType="string" alignment="right" allowFiltering={false} allowHeaderFiltering={true} />
                <Column
                    dataField="id_forma_cobro_3"
                    caption="Forma de pago 3"
                    alignment="right"
                >
                    <Lookup
                        dataSource={formasDeCobro}
                        valueExpr="id"
                        displayExpr="nombre"
                    />
                </Column>
                <Column dataField="importe_total_3" caption="Importe 3" dataType="string" alignment="right" allowFiltering={false} allowHeaderFiltering={true} />
                <Column dataField="importe_total" caption="Importe total" dataType="string" alignment="right" allowFiltering={false} allowHeaderFiltering={true} />
                <Column dataField="AsientoAnulacion" caption="Asiento anulación" dataType="string" alignment="right" allowFiltering={false} allowHeaderFiltering={true} />

                <Column dataField="id" name="imprimir_recibo" allowSearch={false} allowExporting={false} allowFiltering={false} allowHeaderFiltering={false} alignment="center" caption=""
                    cellRender={renderImprimirRecibo} />
                {(userRoles.includes("1") || userRoles.includes("2")) && (
                    <Column dataField="id" name="anular_recibo" allowSearch={false} allowExporting={false} allowFiltering={false} allowHeaderFiltering={false} alignment="center" caption=""
                        cellRender={renderAnularRecibo} />
                )}
            </DataGrid>
        </div>
    )
}

export default ReporteRecibos