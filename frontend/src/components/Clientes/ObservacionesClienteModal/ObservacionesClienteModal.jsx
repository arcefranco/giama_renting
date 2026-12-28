import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  clearObservacionesCliente,
  getObservacionesCliente,
  postObservacionCliente,
  updateObservacionCliente,
} from '../../../reducers/Clientes/clientesSlice';
import { ClipLoader } from 'react-spinners';
import styles from './ObservacionesClienteModal.module.css';

const ObservacionesClienteModal = ({ isOpen, onClose, cliente, onObservacionSaved }) => {
  const dispatch = useDispatch();
  const [nuevaObservacion, setNuevaObservacion] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editingText, setEditingText] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  const { observacionesCliente, isLoadingObservaciones } = useSelector(
    (state) => state.clientesReducer
  );
  const { username } = useSelector((state) => state.loginReducer);

  useEffect(() => {
    if (isOpen && cliente?.id) {
      dispatch(clearObservacionesCliente());
      dispatch(getObservacionesCliente({ cliente_id: cliente.id }));
      setNuevaObservacion('');
      setEditingId(null);
      setEditingText('');
    } else {
      dispatch(clearObservacionesCliente());
      setNuevaObservacion('');
      setEditingId(null);
      setEditingText('');
    }

    return () => {
      dispatch(clearObservacionesCliente());
    };
  }, [isOpen, cliente?.id, dispatch]);

  const handleClose = () => {
    dispatch(clearObservacionesCliente());
    setNuevaObservacion('');
    setEditingId(null);
    setEditingText('');
    onClose();
  };

  if (!isOpen || !cliente) return null;

  const isEmpresa = Number(cliente.no_es_chofer) === 1;
  const displayName =
    (cliente.razon_social && cliente.razon_social.trim()) ||
    `${cliente.nombre || ''} ${cliente.apellido || ''}`.trim() ||
    `ID: ${cliente.id}`;

  const refreshObservaciones = async () => {
    const refreshed = await dispatch(
      getObservacionesCliente({ cliente_id: cliente.id })
    ).unwrap();
    if (Array.isArray(refreshed) && refreshed.length > 0) {
      onObservacionSaved?.(refreshed[0].observacion || '');
    }
  };

  const handleAgregar = async (e) => {
    e.preventDefault();
    const texto = nuevaObservacion.trim();
    if (!texto) return;

    setIsSubmitting(true);
    try {
      const res = await dispatch(
        postObservacionCliente({
          cliente_id: cliente.id,
          observacion: texto,
          usuario: username || 'Sistema',
        })
      ).unwrap();

      if (res?.status) {
        setNuevaObservacion('');
        await refreshObservaciones();
      }
    } catch (err) {
      console.error('Error al agregar observación:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartEdit = (obs) => {
    setEditingId(obs.id);
    setEditingText(obs.observacion || '');
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditingText('');
  };

  const handleGuardarEdicion = async (obsId) => {
    const texto = editingText.trim();
    if (!texto) return;

    setIsUpdating(true);
    try {
      const res = await dispatch(
        updateObservacionCliente({
          id: obsId,
          observacion: texto,
          usuario: username || 'Sistema',
        })
      ).unwrap();

      if (res?.status) {
        setEditingId(null);
        setEditingText('');
        await refreshObservaciones();
      }
    } catch (err) {
      console.error('Error al actualizar observación:', err);
    } finally {
      setIsUpdating(false);
    }
  };

  const formatFecha = (fechaRaw) => {
    if (!fechaRaw) return '';
    try {
      const d = new Date(fechaRaw);
      if (isNaN(d.getTime())) return String(fechaRaw);
      if (d.getFullYear() === 2000 && d.getMonth() === 0 && d.getDate() === 1) {
        return '';
      }
      return d.toLocaleString('es-AR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return String(fechaRaw);
    }
  };

  return (
    <div className={styles.overlay} onClick={handleClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <h3 className={styles.headerTitle}>
            <span>Observaciones</span>
            <span className={styles.badgeCliente}>{displayName}</span>
            {isEmpresa && <span className={styles.badgeTipo}>Empresa</span>}
          </h3>
          <button
            type="button"
            className={styles.closeButton}
            onClick={handleClose}
            title="Cerrar"
          >
            ✕
          </button>
        </div>

        <div className={styles.content}>
          <div className={styles.historySection}>
            <h4 className={styles.sectionTitle}>Historial de Notas</h4>
            {isLoadingObservaciones &&
            (!observacionesCliente || observacionesCliente.length === 0) ? (
              <div className={styles.loadingState}>
                <ClipLoader size={30} color="#800020" />
                <p className={styles.loadingLabel}>Cargando observaciones...</p>
              </div>
            ) : observacionesCliente && observacionesCliente.length > 0 ? (
              <div className={styles.historyList}>
                {observacionesCliente.map((obs) => {
                  const isEditing = editingId === obs.id;
                  return (
                    <div key={obs.id} className={styles.historyItem}>
                      <div className={styles.itemHeader}>
                        <span className={styles.userBadge}>
                          👤 {obs.usuario || 'Sistema'}
                        </span>
                        <div className={styles.itemMetaRight}>
                          <span className={styles.dateText}>
                            {formatFecha(obs.fecha)}
                          </span>
                          {!isEditing && (
                            <button
                              type="button"
                              className={styles.editButton}
                              onClick={() => handleStartEdit(obs)}
                              disabled={isUpdating || isSubmitting}
                            >
                              Editar
                            </button>
                          )}
                        </div>
                      </div>

                      {isEditing ? (
                        <div className={styles.editForm}>
                          <textarea
                            className={styles.textarea}
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            disabled={isUpdating}
                          />
                          <div className={styles.editActions}>
                            <button
                              type="button"
                              className={styles.cancelButton}
                              onClick={handleCancelEdit}
                              disabled={isUpdating}
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              className={styles.submitButton}
                              onClick={() => handleGuardarEdicion(obs.id)}
                              disabled={!editingText.trim() || isUpdating}
                            >
                              {isUpdating ? (
                                <>
                                  <ClipLoader size={12} color="#ffffff" /> Guardando...
                                </>
                              ) : (
                                'Guardar'
                              )}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <p className={styles.itemText}>{obs.observacion}</p>
                          {obs.usuario_edicion && (
                            <div className={styles.editedInfo}>
                              Editado por {obs.usuario_edicion}
                              {obs.fecha_edicion
                                ? ` · ${formatFecha(obs.fecha_edicion)}`
                                : ''}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className={styles.emptyState}>
                No hay observaciones registradas para este cliente.
              </div>
            )}
          </div>

          <form className={styles.formSection} onSubmit={handleAgregar}>
            <h4 className={styles.sectionTitle}>Agregar Nueva Observación</h4>
            <textarea
              className={styles.textarea}
              placeholder="Escribí una nueva observación aquí..."
              value={nuevaObservacion}
              onChange={(e) => setNuevaObservacion(e.target.value)}
              disabled={isSubmitting}
            />
            <div className={styles.actions}>
              <button
                type="submit"
                className={styles.submitButton}
                disabled={!nuevaObservacion.trim() || isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <ClipLoader size={14} color="#ffffff" /> Guardando...
                  </>
                ) : (
                  'Agregar Observación'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ObservacionesClienteModal;

