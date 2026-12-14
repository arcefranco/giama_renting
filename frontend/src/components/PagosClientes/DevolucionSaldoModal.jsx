import React, { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import Select from "react-select";
import Swal from "sweetalert2";
import { postDevolucionSaldo } from "../../reducers/PagosClientes/pagosClientesSlice";

const getToday = () => new Date().toISOString().split("T")[0];

const DevolucionSaldoModal = ({
  isOpen,
  onClose,
  idCliente = "",
  showClienteSelect = false,
  clienteDisabled = false,
  clienteLabel = "",
  opcionesClientes = [],
  defaultImporte = "",
  username,
  onSubmitted,
}) => {
  const dispatch = useDispatch();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    id_cliente: idCliente || "",
    fecha: getToday(),
    importe: defaultImporte || "",
    nro_op_pa6: "",
    observacion: "",
  });

  useEffect(() => {
    if (isOpen) {
      setFormData({
        id_cliente: idCliente || "",
        fecha: getToday(),
        importe: defaultImporte || "",
        nro_op_pa6: "",
        observacion: "",
      });
    }
  }, [isOpen, idCliente, defaultImporte]);

  if (!isOpen) return null;

  const handleSubmit = () => {
    const clienteSeleccionado = showClienteSelect
      ? formData.id_cliente
      : idCliente || formData.id_cliente;

    if (!clienteSeleccionado) {
      Swal.fire({
        icon: "warning",
        title: "Cliente obligatorio",
        text: "Por favor seleccione un cliente.",
      });
      return;
    }

    if (!formData.fecha) {
      Swal.fire({
        icon: "warning",
        title: "Fecha obligatoria",
        text: "Por favor ingrese la fecha de devolución.",
      });
      return;
    }

    if (!formData.importe || Number(formData.importe) <= 0) {
      Swal.fire({
        icon: "warning",
        title: "Importe inválido",
        text: "Por favor ingrese un importe válido mayor a cero.",
      });
      return;
    }

    setIsSubmitting(true);
    dispatch(
      postDevolucionSaldo({
        id_cliente: clienteSeleccionado,
        fecha: formData.fecha,
        importe: formData.importe,
        nro_op_pa6: formData.nro_op_pa6,
        observacion: formData.observacion,
        usuario_alta_registro: username,
      })
    )
      .then((res) => {
        setIsSubmitting(false);
        if (!res.error) {
          onClose?.();
          onSubmitted?.();
        }
      })
      .catch(() => {
        setIsSubmitting(false);
      });
  };

  return (
    <div
      onClick={(e) => e.target === e.currentTarget && !isSubmitting && onClose?.()}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "rgba(0, 0, 0, 0.55)",
        backdropFilter: "blur(3px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
      }}
    >
      <div
        style={{
          backgroundColor: "#fff",
          borderRadius: "12px",
          boxShadow: "0 20px 60px rgba(0,0,0,0.25)",
          width: "520px",
          maxWidth: "95vw",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "20px 24px",
            borderBottom: "1px solid #f0f0f0",
            backgroundColor: "#800000",
            borderRadius: "12px 12px 0 0",
          }}
        >
          <h3 style={{ margin: 0, color: "#fff", fontSize: "17px", fontWeight: 600 }}>
            Devolución de Excedente
          </h3>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onClose?.()}
            style={{
              background: "rgba(255,255,255,0.2)",
              border: "none",
              borderRadius: "50%",
              width: "32px",
              height: "32px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: isSubmitting ? "not-allowed" : "pointer",
              fontSize: "18px",
              color: "#fff",
            }}
          >
            &times;
          </button>
        </div>

        <form style={{ display: "flex", flexDirection: "column", gap: "0", padding: "24px" }}>
          <div
            style={{
              backgroundColor: "#fff8e1",
              borderLeft: "4px solid #f59e0b",
              color: "#6b4f00",
              padding: "10px 12px",
              borderRadius: "6px",
              fontSize: "12px",
              marginBottom: "16px",
              lineHeight: 1.4,
            }}
          >
            Este movimiento impacta únicamente en la Cuenta Corriente del cliente en Renting. NO genera asiento ni Orden de Pago en PA6.
          </div>

          {showClienteSelect && (
            <div style={{ marginBottom: "16px" }}>
              <label
                style={{
                  display: "block",
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "#555",
                  marginBottom: "6px",
                  textTransform: "uppercase",
                }}
              >
                Cliente
              </label>
              <Select
                options={opcionesClientes}
                isDisabled={clienteDisabled}
                value={
                  opcionesClientes?.find(
                    (opt) => String(opt.value) === String(formData.id_cliente)
                  ) ||
                  (formData.id_cliente && clienteLabel
                    ? { value: formData.id_cliente, label: clienteLabel }
                    : null)
                }
                onChange={(option) =>
                  setFormData((prev) => ({ ...prev, id_cliente: option?.value || "" }))
                }
                placeholder="Seleccione un cliente..."
                filterOption={(option, inputValue) =>
                  option.data.searchKey.includes(inputValue.toLowerCase())
                }
                styles={{
                  control: (provided, state) => ({
                    ...provided,
                    fontSize: "13px",
                    backgroundColor: state.isDisabled ? "#f3f4f6" : provided.backgroundColor,
                  }),
                  menu: (provided) => ({ ...provided, zIndex: 1200 }),
                }}
              />
            </div>
          )}

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: "12px",
              marginBottom: "16px",
            }}
          >
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "#555",
                  marginBottom: "6px",
                  textTransform: "uppercase",
                }}
              >
                Fecha de Devolución
              </label>
              <input
                type="date"
                value={formData.fecha}
                onChange={(e) => setFormData({ ...formData, fecha: e.target.value })}
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "8px 12px",
                  borderRadius: "6px",
                  border: "1px solid #ddd",
                  fontSize: "14px",
                }}
              />
            </div>
            <div>
              <label
                style={{
                  display: "block",
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "#555",
                  marginBottom: "6px",
                  textTransform: "uppercase",
                }}
              >
                Importe
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={formData.importe}
                onChange={(e) => setFormData({ ...formData, importe: e.target.value })}
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "8px 12px",
                  borderRadius: "6px",
                  border: "1px solid #ddd",
                  fontSize: "14px",
                }}
              />
            </div>
          </div>

          <div style={{ marginBottom: "16px" }}>
            <label
              style={{
                display: "block",
                fontSize: "12px",
                fontWeight: 600,
                color: "#555",
                marginBottom: "6px",
                textTransform: "uppercase",
              }}
            >
              N° Orden de Pago PA6{" "}
              <span style={{ color: "#999", fontWeight: 400, textTransform: "none" }}>
                (opcional)
              </span>
            </label>
            <input
              type="text"
              value={formData.nro_op_pa6}
              onChange={(e) => setFormData({ ...formData, nro_op_pa6: e.target.value })}
              placeholder="Ej: 2567"
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "8px 12px",
                borderRadius: "6px",
                border: "1px solid #ddd",
                fontSize: "14px",
              }}
            />
          </div>

          <div style={{ marginBottom: "24px" }}>
            <label
              style={{
                display: "block",
                fontSize: "12px",
                fontWeight: 600,
                color: "#555",
                marginBottom: "6px",
                textTransform: "uppercase",
              }}
            >
              Observación{" "}
              <span style={{ color: "#999", fontWeight: 400, textTransform: "none" }}>
                (opcional)
              </span>
            </label>
            <textarea
              value={formData.observacion}
              onChange={(e) => setFormData({ ...formData, observacion: e.target.value })}
              rows={2}
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "8px 12px",
                borderRadius: "6px",
                border: "1px solid #ddd",
                fontSize: "14px",
                resize: "vertical",
              }}
            />
          </div>

          <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => onClose?.()}
              style={{
                padding: "10px 20px",
                borderRadius: "8px",
                border: "1px solid #ddd",
                background: "#fff",
                color: "#555",
                fontSize: "14px",
                fontWeight: 600,
                cursor: isSubmitting ? "not-allowed" : "pointer",
                opacity: isSubmitting ? 0.6 : 1,
              }}
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleSubmit}
              style={{
                padding: "10px 24px",
                borderRadius: "8px",
                border: "none",
                backgroundColor: "#800000",
                color: "#fff",
                fontSize: "14px",
                fontWeight: 600,
                cursor: isSubmitting ? "not-allowed" : "pointer",
                boxShadow: "0 4px 12px rgba(128,0,0,0.3)",
                opacity: isSubmitting ? 0.6 : 1,
              }}
              onMouseEnter={(e) => {
                if (!isSubmitting) e.currentTarget.style.backgroundColor = "#a00000";
              }}
              onMouseLeave={(e) => {
                if (!isSubmitting) e.currentTarget.style.backgroundColor = "#800000";
              }}
            >
              {isSubmitting ? "Procesando..." : "Confirmar Devolución"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default DevolucionSaldoModal;

