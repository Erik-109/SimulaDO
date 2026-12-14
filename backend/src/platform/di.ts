import { UsuarioFirestoreRepository } from "../modules/usuarios/infrastructure/usuario-firestore-repository";
import { FirebaseIdentityProvider } from "../modules/usuarios/infrastructure/firebase-identity-provider";
import { UsuarioService } from "../modules/usuarios/application/usuario-service";
import { ExamenFirestoreRepository } from "../modules/examenes/infrastructure/examen-firestore-repository";
import { ExamenService } from "../modules/examenes/application/examen-service";
import { AsignacionFirestoreRepository } from "../modules/asignacion/infrastructure/asignacion-firestore-repository";
import { AsignacionService } from "../modules/asignacion/application/asignacion-service";
import { IntentoFirestoreRepository } from "../modules/intentos/infrastructure/intento-firestore-repository";
import { RankingFirestoreReadModel } from "../modules/intentos/infrastructure/read/ranking-firestore-read-model";
import { RankingReadModelRead } from "../modules/intentos/infrastructure/read/ranking-read-model-read";
import { ProyectarRanking } from "../modules/intentos/application/commands/proyectar-ranking";
import { IniciarIntento } from "../modules/intentos/application/commands/iniciar-intento";
import { GuardarRespuesta } from "../modules/intentos/application/commands/guardar-respuesta";
import { FinalizarIntento } from "../modules/intentos/application/commands/finalizar-intento";
import { CerrarIntentosVencidos } from "../modules/intentos/application/commands/cerrar-intentos-vencidos";
import { RehabilitarIntento } from "../modules/intentos/application/commands/rehabilitar-intento";
import { PanelDocenteQuery } from "../modules/intentos/application/queries/panel-docente";
import { ObtenerEnProcesoQuery } from "../modules/intentos/application/queries/obtener-en-proceso";
import { RevisarQuery } from "../modules/intentos/application/queries/revisar";
import { ReporteDocentesQuery } from "../modules/reportes/application/queries/reporte-docentes";
import { ReporteRankingQuery } from "../modules/reportes/application/queries/reporte-ranking";
import { ReporteExamenPdfQuery } from "../modules/reportes/application/queries/reporte-examen-pdf";
import { generadorPdf } from "../modules/reportes/infrastructure/pdf-generator";
import { generadorExcel } from "../modules/reportes/infrastructure/excel-generator";

/**
 * Composition root: único lugar donde se acoplan puertos (dominio) con adaptadores
 * (infraestructura). El resto del código no instancia infraestructura directamente.
 */
const usuarioRepo = new UsuarioFirestoreRepository();
const identity = new FirebaseIdentityProvider();
const examenRepo = new ExamenFirestoreRepository();
const asignacionRepo = new AsignacionFirestoreRepository();
const intentoRepo = new IntentoFirestoreRepository();
const rankingReadModel = new RankingFirestoreReadModel();
const intentoRead = new RankingReadModelRead(intentoRepo, rankingReadModel);

export const contenedor = {
  // usuarios
  usuarioService: new UsuarioService(usuarioRepo, identity),
  // examenes
  examenService: new ExamenService(examenRepo),
  // asignacion
  asignacionService: new AsignacionService(asignacionRepo, examenRepo, usuarioRepo, intentoRepo),
  // intentos — commands
  iniciarIntento: new IniciarIntento(intentoRepo, examenRepo, asignacionRepo),
  guardarRespuesta: new GuardarRespuesta(intentoRepo, examenRepo),
  finalizarIntento: new FinalizarIntento(intentoRepo, examenRepo),
  cerrarIntentosVencidos: new CerrarIntentosVencidos(intentoRepo, examenRepo),
  rehabilitarIntento: new RehabilitarIntento(intentoRepo, examenRepo, asignacionRepo),
  proyectarRanking: new ProyectarRanking(intentoRepo, rankingReadModel),
  // intentos — queries
  panelDocente: new PanelDocenteQuery(intentoRepo, examenRepo, asignacionRepo),
  obtenerEnProceso: new ObtenerEnProcesoQuery(intentoRepo, examenRepo),
  revisar: new RevisarQuery(intentoRepo, examenRepo),
  // reportes — queries
  reporteDocentes: new ReporteDocentesQuery(usuarioRepo, examenRepo, intentoRead, asignacionRepo, generadorPdf, generadorExcel),
  reporteRanking: new ReporteRankingQuery(usuarioRepo, examenRepo, intentoRead, asignacionRepo, generadorPdf, generadorExcel),
  reporteExamenPdf: new ReporteExamenPdfQuery(usuarioRepo, examenRepo, intentoRead, asignacionRepo, generadorPdf, generadorExcel),
};
