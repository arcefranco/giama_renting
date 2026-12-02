import React, { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { anularEgresoProrrateado } from "../../../reducers/Costos/costosSlice";
import costosService from "../../../reducers/Costos/costosService";
import { ClipLoader } from "react-spinners";
import styles from "./AnularEgresoModal.module.css";

const AnularEgresoModal = ({ isOpen, onClose, costo, onSuccess }) => {
  const dispatch = useDispatch();
  const [detalle, setDetalle] = useState(null);
  const [loadingDetalle, setLoadingDetalle] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (isOpen && costo?.id) {
      setMotivo("");
      setErrorMessage("");
      setLoadingDetalle(true);
      costosService
        .getDetalleAnulacionEgreso(costo.id)
        .then((res) => {
          if (res?.status) {
            setDetalle(res);
          } else {
            setErrorMessage(res?.message || "No se pudo obtener el detalle del egreso.");
          }
        })
        .catch((err) => {
          setErrorMessage(err?.response?.data?.message || err?.message || "Error al cargar detalle");
        })
        .finally(() => {
          setLoadingDetalle(false);
        });
    } else {
      setDetalle(null);
    }
  }, [isOpen, costo]);

  if (!isOpen || !costo) return null;

  const handleConfirmar = async (e) => {
    e.preventDefault();
    if (!motivo.trim()) {
      setErrorMessage("Debe ingresar un motivo para la anulación.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");
    try {
      const res = await dispatch(
        anularEgresoProrrateado({
          id_costo_ingreso: costo.id,
          motivo: motivo.trim(),
        })
      ).unwrap();

      if (res?.status) {
        if (onSuccess) onSuccess(res);
        onClose();
      } else {
        setErrorMessage(res?.message || "Error al anular el egreso.");
      }
    } catch (err) {
      setErrorMessage(err?.message || err || "Error al anular el egreso.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatMoneda = (val) => {
    const num = Math.abs(parseFloat(val || 0));
    return `$ ${num.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  return (
    <div className={styles.overlay} onClick={(e) => e.target === e.currentTarget && !isSubmitting && onClose()}>
      <div className={styles.modal}>
        <div className={styles.header}>
          <h3 className={styles.headerTitle}>
            <span></span>
            {detalle?.es_prorrateado ? "Anular Egreso Prorrateado" : "Anular Egreso"}
          </h3>
          <button type="button" className={styles.closeButton} onClick={onClose} disabled={isSubmitting}>
            &times;
          </button>
        </div>

        <div className={styles.content}>
          {loadingDetalle ? (
            <div className={styles.loadingContainer}>
              <ClipLoader color="#800020" size={36} />
            </div>
          ) : (
            <>
              <div className={styles.infoGrid}>
                <div className={styles.infoItem}>
                  <span className={styles.infoLabel}>Comprobante</span>
                  <span className={styles.infoValue}>{costo.comprobante || "Sin Comprobante"}</span>
                </div>
                <div className={styles.infoItem}>
                  <span className={styles.infoLabel}>Fecha</span>
                  <span className={styles.infoValue}>{costo.fecha}</span>
                </div>
                <div className={styles.infoItem}>
                  <span className={styles.infoLabel}>Concepto</span>
                  <span className={styles.infoValue}>{detalle?.egreso?.concepto_nombre || `Concepto #${costo.id_concepto}`}</span>
                </div>
                <div className={styles.infoItem}>
                  <span className={styles.infoLabel}>Importe Total (Este vehículo)</span>
                  <span className={styles.infoValue}>{formatMoneda(costo.importe_total)}</span>
                </div>
              </div>

              {detalle?.es_prorrateado && (
                <div className={styles.warningBox}>
                  <div className={styles.warningTitle}>
                    <span></span> Atención: Egreso Prorrateado
                  </div>
                  <div>
                    Este comprobante fue prorrateado entre <strong>{detalle.cantidad_vehiculos} vehículos</strong>. Al anularlo,
                    se cancelará el costo para <strong>todos</strong> los vehículos asociados y se generará el contra-asiento contable en PA6.
                  </div>
                  <div className={styles.chipsContainer}>
                    {detalle.vehiculos?.map((v) => (
                      <span key={v.id_vehiculo} className={styles.chip}>
                        {v.dominio || v.dominio_provisorio || `Vehículo #${v.id_vehiculo}`}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {detalle?.tiene_opr && (
                <div className={styles.errorBox}>
                  <strong> Operación bloqueada:</strong> No se puede anular porque tiene una Orden de Pago (ODP{detalle.opr_info?.IdODP ? ` N° ${detalle.opr_info.IdODP}` : ""}) activa en PA6.
                  Debe anular primero la orden de pago en PA6 antes de poder anular este egreso.
                </div>
              )}

              {errorMessage && (
                <div className={styles.errorBox}>
                  <strong>Error:</strong> {errorMessage}
                </div>
              )}

              <div className={styles.inputGroup}>
                <label htmlFor="motivoAnulacion">Motivo de la anulación *</label>
                <textarea
                  id="motivoAnulacion"
                  className={styles.textarea}
                  placeholder="Ingrese el motivo de la anulación..."
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  disabled={isSubmitting || detalle?.tiene_opr}
                />
              </div>
            </>
          )}
        </div>

        <div className={styles.footer}>
          <button type="button" className={styles.btnCancel} onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </button>
          <button
            type="button"
            className={styles.btnConfirm}
            onClick={handleConfirmar}
            disabled={isSubmitting || loadingDetalle || !motivo.trim() || detalle?.tiene_opr}
          >
            {isSubmitting ? (
              <>
                <ClipLoader color="#ffffff" size={14} />
                <span>Anulando...</span>
              </>
            ) : (
              <span>Confirmar Anulación</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AnularEgresoModal;

