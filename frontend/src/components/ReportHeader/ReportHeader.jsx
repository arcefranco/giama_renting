import styles from "./ReportHeader.module.css";

const ReportHeader = ({
  title,
  onRefresh,
  isLoading = false,
  refreshLabel = "Actualizar reporte",
  loadingLabel = "Actualizando...",
  refreshDisabled = false,
  children,
}) => {
  return (
    <div className={styles.header}>
      <h2 className={styles.title}>{title}</h2>
      <div className={styles.actions}>
        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading || refreshDisabled}
            className={styles.refreshButton}
            aria-busy={isLoading}
          >
            <i
              className={`fa-solid fa-rotate ${styles.icon} ${isLoading ? styles.spinning : ""}`}
              aria-hidden="true"
            />
            <span>{isLoading ? loadingLabel : refreshLabel}</span>
          </button>
        )}
        {children}
      </div>
    </div>
  );
};

export default ReportHeader;

