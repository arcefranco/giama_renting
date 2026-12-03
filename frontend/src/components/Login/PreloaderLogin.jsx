import React, { useEffect, useRef, useState } from "react";
import styles from "./PreloaderLogin.module.css";

const ENTRADA_MS = 2100;
const SALIDA_MS = 560;
const REDUCIDO_MS = 300;

const PreloaderLoginBase = ({ onComplete, subtitle = "Sistema de gestión" }) => {
  const [exiting, setExiting] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (prefersReduced) {
      const tEnd = setTimeout(() => onCompleteRef.current?.(), REDUCIDO_MS);
      return () => clearTimeout(tEnd);
    }

    const tExit = setTimeout(() => setExiting(true), ENTRADA_MS);
    const tEnd = setTimeout(() => onCompleteRef.current?.(), ENTRADA_MS + SALIDA_MS);

    return () => {
      clearTimeout(tExit);
      clearTimeout(tEnd);
    };
  }, []);

  return (
    <div
      className={styles.preloader}
      role="status"
      aria-label="Cargando Giama Renting"
      data-exiting={exiting ? "true" : undefined}
    >
      <div className={styles.content}>
        <svg className={styles.logo} viewBox="0 0 430 148" aria-hidden="true">
          <defs>
            <mask id="giama-chevron-mask-1" maskUnits="userSpaceOnUse" x="0" y="0" width="430" height="148">
              <path
                className={`${styles.chevronMaskStroke} ${styles.chevronMask1}`}
                d="M174 16 L194 37 L174 58"
                pathLength={1}
              />
            </mask>
            <mask id="giama-chevron-mask-2" maskUnits="userSpaceOnUse" x="0" y="0" width="430" height="148">
              <path
                className={`${styles.chevronMaskStroke} ${styles.chevronMask2}`}
                d="M196 16 L216 37 L196 58"
                pathLength={1}
              />
            </mask>
            <mask id="giama-chevron-mask-3" maskUnits="userSpaceOnUse" x="0" y="0" width="430" height="148">
              <path
                className={`${styles.chevronMaskStroke} ${styles.chevronMask3}`}
                d="M218 16 L238 37 L218 58"
                pathLength={1}
              />
            </mask>
          </defs>

          <polygon
            className={styles.chevronFill}
            points="170,21 186,21 198,37 186,53 170,53 182,37"
            mask="url(#giama-chevron-mask-1)"
          />
          <polygon
            className={styles.chevronFill}
            points="192,21 208,21 220,37 208,53 192,53 204,37"
            mask="url(#giama-chevron-mask-2)"
          />
          <polygon
            className={styles.chevronFill}
            points="214,21 230,21 242,37 230,53 214,53 226,37"
            mask="url(#giama-chevron-mask-3)"
          />

          <text className={styles.wordRenting} x="248" y="51">
            Renting
          </text>

          <text className={styles.wordGiama} x="18" y="132">
            GIAMA
          </text>
        </svg>

        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
    </div>
  );
};

export const PreloaderLogin = React.memo(PreloaderLoginBase, () => true);

export default PreloaderLogin;

