import { ObtenerEnProcesoQuery } from "./obtener-en-proceso";
import type { IntentoProps } from "../../domain/intento";
import type { IntentoRepository } from "../../domain/intento-repository";
import type { ExamenRepository } from "../../../examenes/public";
import type { Actor } from "../../../../shared/kernel/domain/types";

const actor: Actor = { uid: "u1", usuarioId: "DOC-1", rol: "docente" };

function intento(estado: IntentoProps["estado"], minutosVsAhora: number): IntentoProps {
  return {
    id: "INT-1",
    usuarioId: "DOC-1",
    examenId: "EXA-1",
    asignacionId: "ASG-1",
    numeroIntento: 1,
    estado,
    fechaInicio: new Date(Date.now() - 3_600_000),
    tiempoLimite: new Date(Date.now() + minutosVsAhora * 60_000),
    fechaFin: null,
    motivoFin: null,
    puntaje: 0,
    correctas: 0,
    incorrectas: 0,
    noRespondidas: 0,
  };
}

function mockExamenes(): ExamenRepository {
  return {
    findById: jest.fn().mockResolvedValue({
      toPrimitives: () => ({
        modalidadPuntaje: "examen",
        constanteExamen: 2,
        modulos: [],
        id: "EXA-1",
        nombre: "n",
        descripcion: "d",
        duracionMinutos: 60,
        urlExamen: null,
        urlSolucionario: null,
      }),
    }),
    listarPreguntas: jest.fn().mockResolvedValue([]),
  } as unknown as ExamenRepository;
}

describe("ObtenerEnProcesoQuery", () => {
  it("cierra el intento y lanza precondition si el tiempo ya venció", async () => {
    const repo = {
      findById: jest.fn().mockResolvedValue(intento("enProceso", -5)),
      obtenerRespuestas: jest.fn().mockResolvedValue([]),
      finalizar: jest.fn().mockResolvedValue(undefined),
    } as unknown as IntentoRepository;
    const q = new ObtenerEnProcesoQuery(repo, mockExamenes());

    await expect(q.ejecutar(actor, "INT-1")).rejects.toThrow("finalizó por tiempo agotado");
    expect(repo.finalizar).toHaveBeenCalledWith("INT-1", expect.anything(), "tiempo", "DOC-1");
  });

  it("devuelve el intento con tiempo restante si sigue vigente", async () => {
    const repo = {
      findById: jest.fn().mockResolvedValue(intento("enProceso", 30)),
      obtenerRespuestas: jest.fn().mockResolvedValue([]),
    } as unknown as IntentoRepository;
    const q = new ObtenerEnProcesoQuery(repo, mockExamenes());

    const res = await q.ejecutar(actor, "INT-1");
    expect(res.intento.id).toBe("INT-1");
    expect(res.tiempoRestanteSegundos).toBeGreaterThan(25 * 60);
    expect(res.tiempoRestanteSegundos).toBeLessThanOrEqual(30 * 60);
  });
});
