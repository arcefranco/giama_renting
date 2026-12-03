import {
  getFunction,
  getObjectFunction,
  postArrayFunction,
  postFunction,
} from "../axios/axiosFunctions";

const getCuentasContables = async () => {
  return getFunction("costos/cuentasContables");
};
const postConceptoCostos = async (form) => {
  return postFunction("costos/concepto", form);
};
const updateConcepto = async (form) => {
  return postFunction("costos/updateConcepto", form);
};
const getConceptosCostosById = async (form) => {
  return postArrayFunction("costos/getConceptosCostosById", form);
};
const deleteConceptosCostos = async (form) => {
  return postFunction("costos/deleteConcepto", form);
};
const getConceptosCostos = async () => {
  return getFunction("costos/concepto");
};
const postCostos_Ingresos = async (form) => {
  return postFunction("costos/costos_ingresos", form);
};
const getCostosIngresosByIdVehiculo = async (id, header = {}) => {
  return postArrayFunction("costos/costos_ingresos_id_vehiculo", id);
};

const ingresos_seguros = async (data) => {
  return postFunction("costos/ingresos_seguros", data)
}

const prorrateo = async (form) => {
  return postFunction("costos/prorrateo", form);
};

const postImportacionesMultas = async (form) => {
  return postFunction("costos/importacionMultas", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

const preprocesarMultas = async (form) => {
  return postFunction("costos/preprocesarMultas", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

const confirmarImportacionMultas = async (data) => {
  return postFunction("costos/confirmarImportacionMultas", data);
};

const getUltimoLoteMultas = async () => {
  return postFunction("costos/ultimoLoteMultas", {});
};

const anularMultasImportadas = async (data) => {
  return postFunction("costos/anularMultas", data);
};

const preprocesarTelepases = async (form) => {
  return postFunction("costos/preprocesarTelepases", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

const confirmarImportacionTelepases = async (data) => {
  return postFunction("costos/confirmarImportacionTelepases", data);
};

const postImportacionesTelepases = async (form) => {
  return postFunction("costos/importacionTelepases", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

const preprocesarCabify = async (form) => {
  return postFunction("costos/preprocesarCabify", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

const confirmarImportacionCabify = async (data) => {
  return postFunction("costos/confirmarImportacionCabify", data);
};

const getPagosCabify = async () => {
  return getFunction("costos/pagosCabify");
};

const getDetalleAnulacionEgreso = async (id) => {
  const res = await getObjectFunction(`costos/detalleAnulacionEgreso/${id}`);
  if (res?.status && res?.data) {
    return res.data;
  }
  return res;
};

const anularEgresoProrrateado = async (data) => {
  return postFunction("costos/anularEgresoProrrateado", data);
};

const costosService = {
  getCuentasContables,
  postConceptoCostos,
  updateConcepto,
  getConceptosCostos,
  getConceptosCostosById,
  deleteConceptosCostos,
  postCostos_Ingresos,
  getCostosIngresosByIdVehiculo,
  prorrateo,
  ingresos_seguros,
  getDetalleAnulacionEgreso,
  anularEgresoProrrateado,
  postImportacionesMultas,
  preprocesarMultas,
  confirmarImportacionMultas,
  getUltimoLoteMultas,
  anularMultasImportadas,
  preprocesarTelepases,
  confirmarImportacionTelepases,
  postImportacionesTelepases,
  preprocesarCabify,
  confirmarImportacionCabify,
  getPagosCabify
};
export default costosService;
