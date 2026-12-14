import styles from "./TableActionButton.module.css";

const TableActionButton = ({
  children,
  onClick,
  variant = "primary",
  title,
  disabled = false,
  className = "",
}) => {
  const variantClass = styles[variant] || styles.primary;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`${styles.button} ${variantClass} ${className}`.trim()}
    >
      {children}
    </button>
  );
};

export default TableActionButton;

