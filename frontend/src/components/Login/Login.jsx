import { useState, useEffect, useRef } from 'react';
import styles from './Login.module.css';
import tick from '../../assets/tick.png';
import cross from '../../assets/cross.png';
import Eye from '../../assets/Eye.svg';
import EyeHidden from '../../assets/Eye-Hidden.svg';
import Car from "../../assets/Vector.png"
import { logIn , reset} from '../../reducers/Login/loginSlice';
import { useDispatch, useSelector } from 'react-redux';
import { ToastContainer, toast } from 'react-toastify';
import { useNavigate } from 'react-router-dom';
import { getContratosAVencer } from '../../reducers/Alquileres/alquileresSlice';
import PreloaderLogin from './PreloaderLogin';
const Login = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { status, message, isSuccess, isError, roles, isLoading } = useSelector(state => state.loginReducer)
  const [email, setEmail] = useState("");
  const [isAutofilled, setIsAutofilled] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showPreloader, setShowPreloader] = useState(true);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const canSubmit = isValidEmail || isAutofilled;
  useEffect(() => {

    if (isError && message) {
      let mensajeParaUsuario = "Ocurrio un error inesperado. Por favor, intenta nuevamente."
      const errorString = typeof message === 'string' ? message : JSON.stringify(message)
      if (errorString.includes("SequelizeConnectionError") || errorString.includes("ETIMEDOUT")) {
        mensajeParaUsuario = "No se pudo conectar con el servidor. Intentá más tarde.";
      } else if (errorString.toLowerCase().includes("credentials") || errorString.toLowerCase().includes("incorrect")) {
        // ACÁ poné la palabra clave que usa tu backend cuando la contraseña está mal
        mensajeParaUsuario = "Usuario o contraseña incorrectos.";
      } else {
        // Si es un string normal y limpio, lo mostramos (ej: "El usuario no existe")
        mensajeParaUsuario = message;
      }

      toast.error(mensajeParaUsuario, {
        position: "bottom-center",
        autoClose: 5000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
        progress: undefined,
        theme: "colored",
      })
    }

    dispatch(reset())

  }, [isError,message,dispatch])

  useEffect(() => {

    if (isSuccess && status) {
      if (roles.includes("1") || roles.includes("2")) {
        dispatch(getContratosAVencer())
      }
      navigate("/home");
    }
  }, [isSuccess, status, navigate]);

  const handleEmailChange = (value) => {
    setEmail(value);
    if (!value) {
      setIsAutofilled(false);
    }
  };

  const handleAutoFill = (e) => {
    if (e.animationName.includes("onAutoFillStart")) {
      setIsAutofilled(true);
    }
  };

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };
  const handleSubmit = (e) => {
    e.preventDefault();
    const currentEmail = (email || emailRef.current?.value || "").trim();
    const currentPassword = password || passwordRef.current?.value || "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(currentEmail)) {
      return;
    }
    dispatch(logIn({
      email: currentEmail,
      password: currentPassword
    }));
  };
  return (
    <div className={styles.container}>
      {showPreloader && <PreloaderLogin onComplete={() => setShowPreloader(false)} />}
      <ToastContainer />
      <div className={`${styles.elipse} ${styles.elipseSuperiorIzquierda}`}></div>
      <div className={`${styles.elipse} ${styles.elipseInferiorDerecha}`}></div>
      <h1 className={styles.title}></h1>
      <form className={styles.loginForm} onSubmit={handleSubmit}>
        <div className={styles.formHeader}>Iniciar sesión</div>
        <div className={styles.formContent}>
          <div className={styles.inputWrapper}>
            <input
              ref={emailRef}
              className={styles.input}
              type="email"
              name="email"
              autoComplete="username"
              placeholder="Correo electrónico"
              value={email}
              onChange={(e) => handleEmailChange(e.target.value)}
              onAnimationStart={handleAutoFill}
            />
            {email && (
              <img
                src={isValidEmail ? tick : cross}
                alt={isValidEmail ? "Válido" : "Inválido"}
                className={styles.inputIcon}
              />
            )}
          </div>
          <div className={styles.inputWrapper}>
            <input
              ref={passwordRef}
              className={styles.input}
              type={showPassword ? "text" : "password"}
              name="password"
              autoComplete="current-password"
              placeholder="Contraseña"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <img
              src={showPassword ? EyeHidden : Eye}
              alt="Mostrar/Ocultar contraseña"
              className={styles.inputIcon}
              onClick={togglePasswordVisibility}
            />
          </div>
          <a className={styles.a} href="/recovery">¿Olvidaste tu contraseña?</a>
          {
            isLoading ? (
              <button type="submit" className={styles.buttonLoading} disabled><div className={styles.loading}><div className={styles.spinner}></div></div></button>
            ) : canSubmit ? (
              <button type="submit" className={styles.button}>Ingresar</button>
            ) : (
              <button type="button" className={styles.buttonDisabled} disabled>Ingresar</button>
            )
          }

        </div>
      </form>
      <div className={styles.svg}><img src={Car} style={{ width: "17rem" }} alt="" /></div>
    </div>
  )
}

export default Login