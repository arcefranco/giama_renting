import { createSlice } from "@reduxjs/toolkit";
import { createAsyncThunk } from "@reduxjs/toolkit";
import costosService from "./costosService.js";
import { handleAsyncThunk, responses } from "../../helpers/handleAsyncThunk.js";

const initialState = {
  cuentasContables: [],
  conceptos: [],
  concepto: [],
  costos_ingresos_vehiculo: [],
  nro_recibo_ingreso: null,
  isError: false,
  isSuccess: false,
  isLoading: false,
  message: "",
  errores_importacion: [],
  guardados_importacion: [],
  pagosCabify: [],
};

export const getCuentasContables = createAsyncThunk(
  "getCuentasContables",
  async (_, { rejectWithValue }) =>
    handleAsyncThunk(
      () => costosService.getCuentasContables(),
      responses.array,
      rejectWithValue
    )
);

export const postConceptoCostos = createAsyncThunk(
  "postConceptoCostos",
  async (data, { rejectWithValue }) =>
    handleAsyncThunk(
      () => costosService.postConceptoCostos(data),
      responses.successObject,
      rejectWithValue
    )
);
export const updateConcepto = createAsyncThunk(
  "updateConcepto",
  async (data, { rejectWithValue }) =>
    handleAsyncThunk(
      () => costosService.updateConcepto(data),
      responses.successObject,
      rejectWithValue
    )
);
export const deleteConcepto = createAsyncThunk(
  "deleteConcepto",
  async (data, { rejectWithValue }) =>
    handleAsyncThunk(
      () => costosService.deleteConceptosCostos(data),
      responses.successObject,
      rejectWithValue
    )
);
export const getConceptosCostos = createAsyncThunk(
  "getConceptosCostos",
  async (_, { rejectWithValue }) =>
    handleAsyncThunk(
      () => costosService.getConceptosCostos(),
      responses.array,
      rejectWithValue
    )
);

export const getConceptosCostosById = createAsyncThunk(
  "getConceptosCostosById",
  async (data, { rejectWithValue }) =>
    handleAsyncThunk(
      () => costosService.getConceptosCostosById(data),
      responses.array,
      rejectWithValue
    )
);


export const getCostosIngresosByIdVehiculo = createAsyncThunk(
  "getCostosIngresosByIdVehiculo",
  async (data, { rejectWithValue }) =>
    handleAsyncThunk(
      () => costosService.getCostosIngresosByIdVehiculo(data),
      responses.array,
      rejectWithValue
    )
);



export const prorrateo = createAsyncThunk(
  "prorrateo",
  async (data, { rejectWithValue }) =>
    handleAsyncThunk(
      () => costosService.prorrateo(data),
      responses.successObject,
      rejectWithValue
    )
);

export const anularEgresoProrrateado = createAsyncThunk(
  "costos/anularEgresoProrrateado",
  async (data, { rejectWithValue }) =>
    handleAsyncThunk(
      () => costosService.anularEgresoProrrateado(data),
      responses.successObject,
      rejectWithValue
    )
);

export const ingresos_seguros = createAsyncThunk(
  "ingresos_seguros",
  async (data, { rejectWithValue }) =>
    handleAsyncThunk(
      () => costosService.ingresos_seguros(data),
      responses.successObject,
      rejectWithValue
    )
);

export const postImportacionesMultas = createAsyncThunk(
  "postImportacionesMultas",
  async (data, { rejectWithValue }) =>
    handleAsyncThunk(
      () => costosService.postImportacionesMultas(data),
      responses.successObject,
      rejectWithValue
    )
);

export const preprocesarMultas = createAsyncThunk(
  "preprocesarMultas",
  async (data, { rejectWithValue }) =>
    handleAsyncThunk(
      () => costosService.preprocesarMultas(data),
      responses.successObject,
      rejectWithValue
    )
);

export const confirmarImportacionMultas = createAsyncThunk(
  "confirmarImportacionMultas",
  async (data, { rejectWithValue }) =>
    handleAsyncThunk(
      () => costosService.confirmarImportacionMultas(data),
      responses.successObject,
      rejectWithValue
    )
);

export const getUltimoLoteMultas = createAsyncThunk(
  "getUltimoLoteMultas",
  async (_, { rejectWithValue }) =>
    handleAsyncThunk(
      () => costosService.getUltimoLoteMultas(),
      responses.successObject,
      rejectWithValue
    )
);

export const anularMultasImportadas = createAsyncThunk(
  "anularMultasImportadas",
  async (data, { rejectWithValue }) =>
    handleAsyncThunk(
      () => costosService.anularMultasImportadas(data),
      responses.successObject,
      rejectWithValue
    )
);

export const preprocesarTelepases = createAsyncThunk(
  "preprocesarTelepases",
  async (data, { rejectWithValue }) =>
    handleAsyncThunk(
      () => costosService.preprocesarTelepases(data),
      responses.successObject,
      rejectWithValue
    )
);

export const confirmarImportacionTelepases = createAsyncThunk(
  "confirmarImportacionTelepases",
  async (data, { rejectWithValue }) =>
    handleAsyncThunk(
      () => costosService.confirmarImportacionTelepases(data),
      responses.successObject,
      rejectWithValue
    )
);

export const preprocesarCabify = createAsyncThunk(
  "preprocesarCabify",
  async (data, { rejectWithValue }) =>
    handleAsyncThunk(
      () => costosService.preprocesarCabify(data),
      responses.successObject,
      rejectWithValue
    )
);

export const confirmarImportacionCabify = createAsyncThunk(
  "confirmarImportacionCabify",
  async (data, { rejectWithValue }) =>
    handleAsyncThunk(
      () => costosService.confirmarImportacionCabify(data),
      responses.successObject,
      rejectWithValue
    )
);

export const getPagosCabify = createAsyncThunk(
  "getPagosCabify",
  async (_, { rejectWithValue }) =>
    handleAsyncThunk(
      () => costosService.getPagosCabify(),
      responses.array,
      rejectWithValue
    )
);

export const postImportacionesTelepases = createAsyncThunk(
  "postImportacionesTelepases",
  async (data, { rejectWithValue }) =>
    handleAsyncThunk(
      () => costosService.postImportacionesTelepases(data),
      responses.successObject,
      rejectWithValue
    )
);

export const costosSlice = createSlice({
  name: "costos",
  initialState,
  reducers: {
    reset: (state) => {
      state.isLoading = false;
      state.isSuccess = false;
      state.isError = false;
      state.message = "";
      state.errores_importacion = [];
      state.guardados_importacion = [];
    },
    resetCostosVehiculo: (state) => {
      state.costos_ingresos_vehiculo = [];
    },
    reset_nro_recibo_ingreso: (state) => {
      state.nro_recibo_ingreso = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(getCuentasContables.pending, (state) => {
      state.isLoading = true;
    });
    builder.addCase(getCuentasContables.fulfilled, (state, action) => {
      state.isLoading = false;
      state.isSuccess = true;
      state.isError = false;
      state.message = "";
      state.cuentasContables = action.payload;
    });
    builder.addCase(getCuentasContables.rejected, (state, action) => {
      state.isLoading = false;
      state.isError = true;
      state.isSuccess = false;
      state.message = action.payload.message;
    });
    builder.addCase(postConceptoCostos.pending, (state) => {
      state.isLoading = true;
    });
    builder.addCase(postConceptoCostos.fulfilled, (state, action) => {
      state.isLoading = false;
      state.isSuccess = true;
      state.isError = false;
      state.message = action.payload.message;
    });
    builder.addCase(postConceptoCostos.rejected, (state, action) => {
      state.isLoading = false;
      state.isError = true;
      state.isSuccess = false;
      state.message = action.payload.message;
    });
    builder.addCase(updateConcepto.pending, (state) => {
      state.isLoading = true;
    });
    builder.addCase(updateConcepto.fulfilled, (state, action) => {
      state.isLoading = false;
      state.isError = false;
      state.isSuccess = true;
      state.message = action.payload.message;
    });
    builder.addCase(updateConcepto.rejected, (state, action) => {
      state.isLoading = false;
      state.isError = true;
      state.isSuccess = false;
      state.message = action.payload.message;
    });
    builder.addCase(deleteConcepto.pending, (state) => {
      state.isLoading = true;
    });
    builder.addCase(deleteConcepto.fulfilled, (state, action) => {
      state.isLoading = false;
      state.isError = false;
      state.isSuccess = true;
      state.message = action.payload.message;
    });
    builder.addCase(deleteConcepto.rejected, (state, action) => {
      state.isLoading = false;
      state.isError = true;
      state.isSuccess = false;
      state.message = action.payload.message;
    });
    builder.addCase(getConceptosCostos.pending, (state) => {
      state.isLoading = true;
    });
    builder.addCase(getConceptosCostos.fulfilled, (state, action) => {
      state.isLoading = false;
      state.isSuccess = true;
      state.isError = false;
      state.message = "";
      state.conceptos = action.payload;
    });
    builder.addCase(getConceptosCostos.rejected, (state, action) => {
      state.isLoading = false;
      state.isError = true;
      state.isSuccess = false;
      state.message = action.payload.message;
    });
    builder.addCase(getConceptosCostosById.pending, (state) => {
      state.isLoading = true;
    });
    builder.addCase(getConceptosCostosById.fulfilled, (state, action) => {
      state.isLoading = false;
      state.isSuccess = true;
      state.isError = false;
      state.message = "";
      state.concepto = action.payload;
    });
    builder.addCase(getConceptosCostosById.rejected, (state, action) => {
      state.isLoading = false;
      state.isError = true;
      state.isSuccess = false;
      state.message = action.payload.message;
    });
    builder.addCase(getCostosIngresosByIdVehiculo.pending, (state) => {
      state.isLoading = true;
    });
    builder.addCase(
      getCostosIngresosByIdVehiculo.fulfilled,
      (state, action) => {
        state.isLoading = false;
        state.isSuccess = true;
        state.isError = false;
        state.message = "";
        state.costos_ingresos_vehiculo = action.payload;
      }
    );
    builder.addCase(getCostosIngresosByIdVehiculo.rejected, (state, action) => {
      state.isLoading = false;
      state.isError = true;
      state.isSuccess = false;
      state.message = action.payload.message;
    });
    builder.addCase(prorrateo.pending, (state) => {
      state.isLoading = true;
    });
    builder.addCase(prorrateo.fulfilled, (state, action) => {
      state.isLoading = false;
      state.isSuccess = true;
      state.isError = false;
      state.message = action.payload.message;
    });
    builder.addCase(prorrateo.rejected, (state, action) => {
      state.isLoading = false;
      state.isError = true;
      state.isSuccess = false;
      state.message = action.payload.message;
    });
    builder.addCase(anularEgresoProrrateado.pending, (state) => {
      state.isLoading = true;
      state.isSuccess = false;
      state.isError = false;
    });
    builder.addCase(anularEgresoProrrateado.fulfilled, (state, action) => {
      state.isLoading = false;
      state.isSuccess = true;
      state.isError = false;
      state.message = action.payload.message;
    });
    builder.addCase(anularEgresoProrrateado.rejected, (state, action) => {
      state.isLoading = false;
      state.isError = true;
      state.isSuccess = false;
      state.message = action.payload.message;
    });
    builder.addCase(ingresos_seguros.pending, (state) => {
      state.isLoading = true;
      state.isSuccess = false;
      state.isError = false;
    });
    builder.addCase(ingresos_seguros.fulfilled, (state, action) => {
      state.isLoading = false;
      state.isSuccess = true;
      state.isError = false;
      state.message = action.payload.message;
    });
    builder.addCase(ingresos_seguros.rejected, (state, action) => {
      state.isLoading = false;
      state.isError = true;
      state.isSuccess = false;
      state.message = action.payload.message;
    });
    builder.addCase(postImportacionesMultas.pending, (state) => {
      state.isLoading = true;
      state.isSuccess = false;
      state.isError = false;
    });
    builder.addCase(postImportacionesMultas.fulfilled, (state, action) => {
      state.isLoading = false;
      state.isSuccess = true;
      state.isError = false;
      state.message = action.payload.message;
      state.errores_importacion = action.payload.errores || [];
    });
    builder.addCase(postImportacionesMultas.rejected, (state, action) => {
      state.isLoading = false;
      state.isError = true;
      state.isSuccess = false;
      state.message = action.payload.message;
      state.errores_importacion = action.payload.errores || [];
    });
    builder.addCase(postImportacionesTelepases.pending, (state) => {
      state.isLoading = true;
      state.isSuccess = false;
      state.isError = false;
    });
    builder.addCase(postImportacionesTelepases.fulfilled, (state, action) => {
      state.isLoading = false;
      state.isSuccess = true;
      state.isError = false;
      state.message = action.payload.message;
      state.errores_importacion = action.payload.errores || [];
      state.guardados_importacion = action.payload.guardados || [];
    });
    builder.addCase(postImportacionesTelepases.rejected, (state, action) => {
      state.isLoading = false;
      state.isError = true;
      state.isSuccess = false;
      state.message = action.payload.message;
      state.errores_importacion = action.payload.errores || [];
    });
    builder.addCase(getPagosCabify.pending, (state) => {
      state.isLoading = true;
    });
    builder.addCase(getPagosCabify.fulfilled, (state, action) => {
      state.isLoading = false;
      state.pagosCabify = action.payload || [];
    });
    builder.addCase(getPagosCabify.rejected, (state, action) => {
      state.isLoading = false;
      state.isError = true;
      state.message = action.payload?.message || "Error al obtener historial de pagos Cabify";
    });
  },
});
export const { reset, resetCostosVehiculo, reset_nro_recibo_ingreso } =
  costosSlice.actions;
export default costosSlice.reducer;
