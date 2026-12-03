import styles from "./AuthLoader.module.css";

const AuthLoader = ({ message = "Verificando sesión" }) => {
  return (
    <div
      className={styles.overlay}
      role="status"
      aria-live="polite"
      aria-label={message}
    >
      <div className={styles.container}>
        <svg className={styles.spinner} viewBox="0 0 50 50" aria-hidden="true">
          <circle className={styles.track} cx="25" cy="25" r="20" />
          <circle className={styles.arc} cx="25" cy="25" r="20" />
        </svg>
        <p className={styles.label}>{message}</p>
      </div>
    </div>
  );
};

export default AuthLoader;
