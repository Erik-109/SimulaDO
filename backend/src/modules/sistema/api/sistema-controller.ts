import { onCall } from "firebase-functions/v2/https";
import { getActor, ok, toHttpsError } from "../../../platform/http";
import { SistemaService } from "../application/sistema-service";

const OPTS = {};
const service = new SistemaService();

export const sistemaResetear = onCall(OPTS, async (req) => {
  try {
    const actor = getActor(req);
    const resultado = await service.resetear(actor);
    return ok(resultado);
  } catch (e) {
    throw toHttpsError(e);
  }
});
