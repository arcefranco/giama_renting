import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import DataGrid, {
  Column,
  FilterRow,
  HeaderFilter,
  Paging,
  Scrolling,
  SearchPanel,
  Summary,
  TotalItem,
} from "devextreme-react/data-grid";
import { ClipLoader } from "react-spinners";
import { ToastContainer, toast } from "react-toastify";
import axios from "axios";
import Swal from "sweetalert2";
import { getClientes } from "../../reducers/Clientes/clientesSlice";
import {
  anulacionDevolucionSaldo,
  getDevolucionesSaldo,
  reset,
} from "../../reducers/PagosClientes/pagosClientesSlice";
import ReportHeader from "../ReportHeader/ReportHeader";
import headerStyles from "../ReportHeader/ReportHeader.module.css";
import DevolucionSaldoModal from "./DevolucionSaldoModal";
import TableActionButton from "../TableActionButton/TableActionButton";
import styles from "./PagosClientes.module.css";

const Devoluciones = () => {
  const dispatch = useDispatch();
  const [verAnuladas, setVerAnuladas] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const { username } = useSelector((state) => state.loginReducer);
  const { clientes } = useSelector((state) => state.clientesReducer);
  const { devolucionesSaldo, isLoading, isError, isSuccess, message } =
    useSelector((state) => state.pagosClientesReducer);

  useEffect(() => {
    dispatch(getDevolucionesSaldo());
    dispatch(getClientes());
    return () => {
      dispatch(reset());
    };
  }, [dispatch]);

  useEffect(() => {
    if (isError && message) {
      toast.error(message, {
        position: "bottom-center",
        autoClose: 5000,
        theme: "colored",
      });
      dispatch(reset());
    }
    if (isSuccess && message) {
      toast.success(message, {
        position: "bottom-center",
        autoClose: 5000,
        theme: "colored",
      });
      dispatch(reset());
      dispatch(getDevolucionesSaldo());
    }
  }, [isError, isSuccess, message, dispatch]);

  const opcionesClientes = useMemo(() => {
    if (!clientes?.length) return [];
    return clientes.map((e) => {
      const cuit = e.nro_documento || "";
      const nombre = e.nombre || "";
      const apellido = e.apellido || "";
      const razonSocial = e.razon_social || "";
      return {
        value: e.id,
        label: (
          <div style={{ fontSize: "14px" }}>
            {nombre
              ? `${cuit} ${nombre} ${apellido}`.trim()
              : razonSocial
                ? `${cuit} ${razonSocial}`.trim()
                : `${cuit}`}
          </div>
        ),
        searchKey: `${cuit} ${nombre || razonSocial} ${apellido || razonSocial} ${razonSocial}`.toLowerCase(),
      };
    });
  }, [clientes]);

  const dataFiltrada = useMemo(() => {
    if (!Array.isArray(devolucionesSaldo)) return [];
    return verAnuladas
      ? devolucionesSaldo
      : devolucionesSaldo.filter((r) => Number(r.anulado) === 0);
  }, [devolucionesSaldo, verAnuladas]);

  const handleRefresh = () => {
    dispatch(getDevolucionesSaldo());
  };

  const handleAnular = (idRegistro) => {
    Swal.fire({
      title: "¿Desea anular la devolución de excedente?",
      text: "Solo se anulará el movimiento en Renting (no afecta asientos en PA6).",
      input: "textarea",
      inputLabel: "Motivo de la anulación",
      inputPlaceholder: "Ingrese el motivo...",
      inputAttributes: { "aria-label": "Motivo de la anulación" },
      showCancelButton: true,
      confirmButtonText: "Sí, anular",
      cancelButtonText: "Cancelar",
      icon: "warning",
      preConfirm: (motivo) => {
        if (!motivo || !motivo.trim()) {
          Swal.showValidationMessage("El motivo es obligatorio");
        }
        return motivo;
      },
      didOpen: () => {
        document.body.classList.remove("swal2-height-auto");
      },
    }).then((result) => {
      if (result.isConfirmed) {
        dispatch(reset());
        dispatch(
          anulacionDevolucionSaldo({
            id_registro: idRegistro,
            motivo: result.value,
          })
        );
      } else if (result.isDismissed) {
        dispatch(reset());
      }
    });
  };

  const handleVerMotivo = async (idRegistro) => {
    try {
      const res = await axios.post(
        import.meta.env.VITE_REACT_APP_HOST + "ctacte/getMotivoAnulacion",
        { tipo: "devolucion_saldo", id_registro: idRegistro },
        { withCredentials: true }
      );
      if (res.data?.status) {
        const { motivo, usuario_nombre, usuario_email, fecha } = res.data.data;
        const nombreMostrar = usuario_nombre || usuario_email || "-";
        const fechaFormateada = fecha
          ? new Date(fecha).toLocaleString("es-AR")
          : "-";
        Swal.fire({
          title: "Motivo de anulación",
          html: `
            <div style="text-align:left; font-size:14px; line-height:1.7">
              <p><strong>Motivo:</strong></p>
              <p style="background:#f5f5f5; padding:10px; border-radius:6px; border-left:4px solid #d32f2f">${motivo}</p>
              <p><strong>Anulado por:</strong> ${nombreMostrar}</p>
              <p><strong>Fecha:</strong> ${fechaFormateada}</p>
            </div>`,
          icon: "info",
          confirmButtonText: "Cerrar",
          didOpen: () => {
            document.body.classList.remove("swal2-height-auto");
          },
        });
      } else {
        Swal.fire({
          icon: "warning",
          title: "Sin registro",
          text: res.data?.message || "No se encontró el motivo de anulación.",
        });
      }
    } catch {
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "No se pudo obtener el motivo de anulación.",
      });
    }
  };

  const renderFecha = (data) => {
    if (!data.value) return "";
    const parts = String(data.value).split("T")[0].split("-");
    if (parts.length !== 3) return data.value;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  };

  const renderImporte = (data) => {
    const value = Number(data.value) || 0;
    return value.toLocaleString("es-AR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  return (
    <div className={styles.container}>
      <ToastContainer style={{ zIndex: 99999 }} />
      {isLoading && (
        <div className={styles.spinnerOverlay}>
          <ClipLoader size={60} color="#800020" loading={true} />
          <span className={styles.loadingText}>Cargando...</span>
        </div>
      )}

      <ReportHeader
        title="Devoluciones"
        onRefresh={handleRefresh}
        isLoading={isLoading}
      >
        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className={headerStyles.refreshButton}
        >
          <i className="fa-solid fa-plus" aria-hidden="true" />
          <span>Nueva devolución</span>
        </button>
      </ReportHeader>

      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: "10px",
        }}
      >
        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: "6px",
            cursor: "pointer",
            fontSize: "14px",
            fontWeight: 500,
            color: "#333333",
            userSelect: "none",
          }}
        >
          <input
            type="checkbox"
            checked={verAnuladas}
            onChange={(e) => setVerAnuladas(e.target.checked)}
            style={{
              cursor: "pointer",
              width: "16px",
              height: "16px",
              accentColor: "#800020",
            }}
          />
          Ver devoluciones anuladas
        </label>
      </div>

      <DataGrid
        className={styles.dataGrid}
        dataSource={dataFiltrada}
        keyExpr="id"
        showBorders={true}
        rowAlternationEnabled={true}
        allowColumnResizing={true}
        wordWrapEnabled={true}
        height={600}
        columnAutoWidth={true}
        onRowPrepared={(e) => {
          if (e.rowType === "data" && e.data && Number(e.data.anulado) === 1) {
            e.rowElement.style.backgroundColor = "#ededed";
            e.rowElement.style.color = "#777777";
          }
        }}
      >
        <SearchPanel visible={true} placeholder="Buscar..." />
        <FilterRow visible={true} />
        <HeaderFilter visible={true} />
        <Scrolling mode="standard" />
        <Paging defaultPageSize={20} />

        <Column
          dataField="fecha"
          caption="Fecha"
          width={110}
          alignment="center"
          cellRender={renderFecha}
        />
        <Column
          dataField="cuit_cliente"
          caption="CUIT / Doc."
          width={130}
          alignment="left"
        />
        <Column
          dataField="nombre_cliente"
          caption="Cliente"
          minWidth={200}
        />
        <Column
          caption="Concepto"
          minWidth={240}
          calculateCellValue={(rowData) => {
            const prefix = Number(rowData.anulado) === 1 ? "Anulación - " : "";
            const obs =
              rowData.observacion && rowData.observacion.trim()
                ? ` - ${rowData.observacion.trim()}`
                : "";
            return `${prefix}Devolución excedente${obs}`;
          }}
        />
        <Column
          dataField="nro_op_pa6"
          caption="N° Orden de Pago PA6"
          width={130}
          alignment="center"
          calculateCellValue={(rowData) =>
            rowData.nro_op_pa6 && String(rowData.nro_op_pa6).trim()
              ? `Orden de Pago ${String(rowData.nro_op_pa6).trim()}`
              : ""
          }
        />
        <Column
          dataField="importe"
          caption="Importe"
          width={140}
          alignment="right"
          dataType="number"
          cellRender={renderImporte}
        />
        <Column
          dataField="usuario_alta"
          caption="Usuario"
          width={180}
        />
        <Column
          caption="Acciones"
          minWidth={230}
          alignment="center"
          allowFiltering={false}
          allowSearch={false}
          allowHeaderFiltering={false}
          cellRender={(data) => {
            const row = data.data;
            const isAnulado = Number(row.anulado) === 1;
            return (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: "6px",
                }}
              >
                {row?.id_cliente && (
                  <TableActionButton
                    variant="primary"
                    onClick={() =>
                      window.open(
                        `${import.meta.env.VITE_BASENAME}pagosClientes/${row.id_cliente}`,
                        "_blank"
                      )
                    }
                  >
                    Ver Cta Cte
                  </TableActionButton>
                )}
                {isAnulado ? (
                  <TableActionButton
                    variant="danger"
                    onClick={() => handleVerMotivo(row.id)}
                  >
                    Ver motivo de anulación
                  </TableActionButton>
                ) : (
                  <TableActionButton
                    variant="danger"
                    onClick={() => handleAnular(row.id)}
                  >
                    Anular
                  </TableActionButton>
                )}
              </div>
            );
          }}
        />

        <Summary>
          <TotalItem
            column="importe"
            summaryType="sum"
            customizeText={(info) => {
              const val = Number(info.value) || 0;
              return `Total: $${val.toLocaleString("es-AR", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`;
            }}
          />
        </Summary>
      </DataGrid>

      <DevolucionSaldoModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        showClienteSelect={true}
        opcionesClientes={opcionesClientes}
        username={username}
      />
    </div>
  );
};

export default Devoluciones;

