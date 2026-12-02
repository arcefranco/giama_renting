import { Link, useNavigate } from "react-router-dom";
import styles from "./StatusPage.module.css";

const NotFound = () => {
  const navigate = useNavigate();

  return (
    <div className={styles.container}>
      <div className={styles.content}>
        <span className={styles.badge}>Error 404</span>
        <h1 className={styles.code}>
          4<span className={styles.accent}>0</span>4
        </h1>
        <h2 className={styles.title}>Página no encontrada</h2>
        <p className={styles.description}>
          La dirección que ingresaste no existe o fue movida. Verificá la URL o volvé al panel principal.
        </p>
        <div className={styles.actions}>
          <Link to="/home" className={styles.primaryBtn}>
            Ir al inicio
          </Link>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => navigate(-1)}
          >
            Volver atrás
          </button>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
