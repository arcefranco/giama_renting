import {
  getFunction,
  getObjectFunction,
  postArrayFunction,
  postFunction,
  postObjectFunction,
} from "../axios/axiosFunctions";
import axios from "axios";
import { ServiceErrorHandler } from "../../helpers/ServiceErrorHandler";
const getVehiculos = async () => {
  return getFunction("vehiculos/getVehiculos");
};
const getVehiculosById = async (form) => {
  return postArrayFunction("vehiculos/getVehiculosById", form);
};
const postVehiculo = async (form) => {
  return postFunction("vehiculos/postVehiculo", form);
};
const postVehiculosMasivos = async ({ file, usuario }) => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("usuario", usuario);

  return postFunction("vehiculos/postVehiculosMasivos", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};
const updateVehiculo = async (form) => {
  return postFunction("vehiculos/updateVehiculo", form);
};
const getImagenesVehiculos = async (form) => {
  return postArrayFunction("vehiculos/getImagenesVehiculos", form);
};
const eliminarImagenes = async (key) => {
  try {
    const response = await axios.post(
      import.meta.env.VITE_REACT_APP_HOST + "vehiculos/eliminarImagenes",
      key,
      {
        headers:
          key instanceof FormData ? {} : { "Content-Type": "application/json" },
        withCredentials: true,
      }
    );
    if (response.data.hasOwnProperty("status") && response.data.status) {
      return response.data;
    } else {
      console.log("response: ", response);
      throw response.data;
    }
  } catch (error) {
    return ServiceErrorHandler(error, "vehiculos/eliminarImagenes");
  }
};
const postImagenesVehiculo = async (data) => {
  return postFunction("vehiculos/postImagenesVehiculo", data);
};
const getCostosPeriodo = async (form) => {
  try {
    const response = await axios.post(
      import.meta.env.VITE_REACT_APP_HOST + "vehiculos/getCostosPeriodo",
      form,
      {
        withCredentials: true,
      }
    );
    const data = response.data;
    if (data?.status === false) {
      return data; // backend ya manda status:false,message
    } else if (
      typeof response.data === "object" &&
      !Array.isArray(response.data)
    ) {
      return { status: true, data };
    }

    return { status: false, message: "Formato inesperado en la respuesta." };
  } catch (error) {
    return ServiceErrorHandler(error, "vehiculos/getCostosPeriodo"); // devuelve {status:false,message}
  }
};
const getCostoNetoVehiculo = async (data) => {
  return postObjectFunction("vehiculos/getCostoNetoVehiculo", data);
};

const getSituacionFlota = async (data) => {
  return postObjectFunction("vehiculos/getSituacionFlota", data);
};

const getAlquileresPeriodo = async (data) => {
  return postArrayFunction("vehiculos/getAlquileresPeriodo", data);
};
/* const getAllCostosPeriodo = async (data) => {
  return postArrayFunction("vehiculos/getAllCostosPeriodo", data);
}; */
/* const getAllAlquileresPeriodo = async (data) => {
  return postArrayFunction("vehiculos/getAllAlquileresPeriodo", data);
}; */
/* const getAllAmortizaciones = async () => {
  return getFunction("vehiculos/getAllAmortizaciones");
}; */

const getAmortizacion = async (data) => {
  return postObjectFunction("vehiculos/getAmortizacion", data);
};

const getFichas = async (data) => {
  return postArrayFunction("vehiculos/getFichas", data);
};
const postActualizarKilometraje = async (file) => {
  const formData = new FormData();
  formData.append("file", file);

  return postFunction("vehiculos/postActualizarKilometraje", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

const getObservacionesVehiculo = async (data) => {
  return postFunction("vehiculos/getObservacionesVehiculo", data);
};

const postObservacionVehiculo = async (data) => {
  return postFunction("vehiculos/postObservacionVehiculo", data);
};

const getRemitos = async () => {
  return getFunction("vehiculos/remitos");
};

const getRemitoById = async (data) => {
  return postFunction("vehiculos/remito/id", data);
};

const postRemito = async (data) => {
  return postFunction("vehiculos/remito/nuevo", data);
};

const anularRemito = async (data) => {
  return postFunction("vehiculos/remito/anular", data);
};

export const getFacturaVentaVehiculo = async (id) => {
  return getObjectFunction(`vehiculos/factura-venta/${id}`);
};

export const anularFacturaVentaVehiculo = async (id, data) => {
  return postFunction(`vehiculos/anular-factura-venta/${id}`, data);
};

export const getProximoNroComodato = async (concesionaria = "") => {
  const query = concesionaria?.trim()
    ? `?concesionaria=${encodeURIComponent(concesionaria.trim())}`
    : "";
  return getObjectFunction(`vehiculos/proximo-nro-comodato${query}`);
};

export const getConcesionarios = async () => {
  return getFunction("vehiculos/concesionarios");
};

export const postConcesionario = async (data) => {
  return postFunction("vehiculos/concesionarios", data);
};

export const toggleBloqueoConcesionario = async (id) => {
  try {
    const response = await axios.patch(
      `${import.meta.env.VITE_REACT_APP_HOST}vehiculos/concesionarios/${id}/bloquear`,
      {},
      { withCredentials: true }
    );
    return response.data;
  } catch (error) {
    return ServiceErrorHandler(error, `vehiculos/concesionarios/${id}/bloquear`);
  }
};

export const deleteConcesionario = async (id) => {
  try {
    const response = await axios.delete(
      `${import.meta.env.VITE_REACT_APP_HOST}vehiculos/concesionarios/${id}`,
      { withCredentials: true }
    );
    return response.data;
  } catch (error) {
    return ServiceErrorHandler(error, `vehiculos/concesionarios/${id}`);
  }
};

const vehiculosService = {
  getVehiculos,
  getVehiculosById,
  postVehiculo,
  postVehiculosMasivos,
  updateVehiculo,
  getImagenesVehiculos,
  eliminarImagenes,
  postImagenesVehiculo,
  getCostosPeriodo,
  getCostoNetoVehiculo,
  getSituacionFlota,
  getAlquileresPeriodo,
  /*   getAllAlquileresPeriodo, */
  /*   getAllCostosPeriodo, */
  getAmortizacion,
  /*   getAllAmortizaciones, */
  getFichas,
  postActualizarKilometraje,
  getObservacionesVehiculo,
  postObservacionVehiculo,
  getRemitos,
  getRemitoById,
  postRemito,
  anularRemito,
  getFacturaVentaVehiculo,
  anularFacturaVentaVehiculo,
  getProximoNroComodato,
  getConcesionarios,
  postConcesionario,
  toggleBloqueoConcesionario,
  deleteConcesionario,
};
export default vehiculosService;

