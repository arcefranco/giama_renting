import {
  getFunction,
  postFunction,
  postArrayFunction,
  postObjectFunction
} from "../axios/axiosFunctions";
import axios from "axios";
import { ServiceErrorHandler } from "../../helpers/ServiceErrorHandler";

const postPago = async (data) => {
  return postFunction("ctacte/pago", data);
};

const ctacteCliente = async (data) => {
  return postArrayFunction("ctacte/ctacteCliente", data);
};

const fichaCtaCte = async (data) => {
  return postObjectFunction("ctacte/fichaCtaCte", data)
}

const getEstadoDeuda = async (form, header = {}) => {
  try {
    const response = await axios.post(
      import.meta.env.VITE_REACT_APP_HOST + "ctacte/getEstadoDeuda",
      form,
      {
        ...header,
        withCredentials: true,
      }
    );
    const data = response.data;
    console.log(response.data)
    if (data?.codigo) {
      return data;
    }
    return data?.status === false
      ? data
      : { status: false, message: "Formato inesperado en la respuesta." };
  } catch (error) {
    return ServiceErrorHandler(error, "ctacte/getEstadoDeuda");
  }
}

const anulacionFactura = async (data) => {
  return postFunction("ctacte/anulacionFactura", data);
};

const anulacionRecibo = async (data) => {
  return postFunction("ctacte/anulacionRecibo", data);
};

const anulacionDeuda = async (data) => {
  return postFunction("ctacte/anulacionDeuda", data);
};
const postDevolucionGarantia = async (data) => {
  return postFunction("ctacte/devolucionGarantia", data);
};

const anulacionDevolucionGarantia = async (data) => {
  return postFunction("ctacte/anulacionDevolucionGarantia", data);
};

const getDevolucionesSaldo = async () => {
  return getFunction("ctacte/devolucionesSaldo");
};

const postDevolucionSaldo = async (data) => {
  return postFunction("ctacte/devolucionSaldo", data);
};

const anulacionDevolucionSaldo = async (data) => {
  return postFunction("ctacte/anulacionDevolucionSaldo", data);
};

const pagosClientesService = {
    postPago,
    ctacteCliente,
    fichaCtaCte,
    getEstadoDeuda,
    anulacionFactura,
    anulacionRecibo,
    anulacionDeuda,
    postDevolucionGarantia,
    anulacionDevolucionGarantia,
    getDevolucionesSaldo,
    postDevolucionSaldo,
    anulacionDevolucionSaldo
}

export default pagosClientesService;