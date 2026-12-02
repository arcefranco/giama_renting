import React from "react";
import styles from "./StatusPage.module.css";

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    componentDidCatch(error, errorInfo) {
        console.error("ErrorBoundary capturó un error:", error, errorInfo);
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className={styles.container}>
                    <div className={styles.content}>
                        <span className={styles.badge}>Error inesperado</span>
                        <h1 className={styles.code}>
                            Ups<span className={styles.accent}>.</span>
                        </h1>
                        <h2 className={styles.title}>Algo salió mal en esta pantalla</h2>
                        <p className={styles.description}>
                            Ocurrió un problema al cargar el contenido. Podés recargar la página o volver al inicio.
                        </p>
                        <div className={styles.actions}>
                            <button
                                type="button"
                                className={styles.primaryBtn}
                                onClick={() => window.location.reload()}
                            >
                                Recargar página
                            </button>
                            <button
                                type="button"
                                className={styles.secondaryBtn}
                                onClick={() => (window.location.href = "/home")}
                            >
                                Ir al inicio
                            </button>
                        </div>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;