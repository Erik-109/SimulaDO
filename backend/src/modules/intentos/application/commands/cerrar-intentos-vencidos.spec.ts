jest.mock("../../../../platform/logger", () => ({
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

import { CerrarIntentosVencidos } from "./cerrar-intentos-vencidos";
import type { IntentoProps } from "../../domain/intento";
import type { IntentoRepository } from "../../domain/intento-repository";
import type { ExamenRepository } from "../../../examenes/public";

function intento(
  id: string,
  estado: IntentoProps["estado"],
  minutosVsAhora: number,
  examenId = "EXA-1",
): IntentoProps {
  return {
    id,
    usuarioId: "DOC-1",
    examenId,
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
      toPrimitives: () => ({ modalidadPuntaje: "examen", constanteExamen: 2, modulos: [] }),
    }),
    listarPreguntas: jest.fn().mockResolvedValue([]),
  } as unknown as ExamenRepository;
}

function mockRepo(overrides: Partial<IntentoRepository> = {}): IntentoRepository {
  return {
    listarPorUsuario: jest.fn().mockResolvedValue([]),
    listarVencidos: jest.fn().mockResolvedValue([]),
    obtenerRespuestas: jest.fn().mockResolvedValue([]),
    finalizar: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  } as unknown as IntentoRepository;
}

describe("CerrarIntentosVencidos", () => {
  it("delUsuario: cierra solo los intentos vencidos en proceso", async () => {
    const repo = mockRepo({
      listarPorUsuario: jest.fn().mockResolvedValue([
        intento("INT-1", "enProceso", -5),
        intento("INT-2", "enProceso", 30),
        intento("INT-3", "finalizado", -5),
      ]),
    });
    const cmd = new CerrarIntentosVencidos(repo, mockExamenes());

    const res = await cmd.delUsuario("DOC-1");
    expect(res.cerrados).toBe(1);
    expect(repo.finalizar).toHaveBeenCalledTimes(1);
    expect(repo.finalizar).toHaveBeenCalledWith("INT-1", expect.anything(), "tiempo", "DOC-1");
  });

  it("delUsuario: retorna la lista con los cerrados actualizados (para precargar el panel)", async () => {
    const vencido = intento("INT-1", "enProceso", -5);
    const cerrado = { ...vencido, estado: "finalizado" as const, puntaje: 8, fechaFin: new Date() };
    const repo = mockRepo({
      listarPorUsuario: jest.fn().mockResolvedValue([vencido, intento("INT-2", "enProceso", 30)]),
      finalizar: jest.fn().mockResolvedValue(cerrado),
    });
    const cmd = new CerrarIntentosVencidos(repo, mockExamenes());

    const { intentos } = await cmd.delUsuario("DOC-1");
    expect(intentos.find((i) => i.id === "INT-1")).toMatchObject({ estado: "finalizado", puntaje: 8 });
    expect(intentos.find((i) => i.id === "INT-2")).toMatchObject({ estado: "enProceso" });
  });

  it("delUsuario: no cierra nada si no hay vencidos", async () => {
    const repo = mockRepo({
      listarPorUsuario: jest.fn().mockResolvedValue([intento("INT-2", "enProceso", 30)]),
    });
    const cmd = new CerrarIntentosVencidos(repo, mockExamenes());

    const res = await cmd.delUsuario("DOC-1");
    expect(res.cerrados).toBe(0);
    expect(repo.finalizar).not.toHaveBeenCalled();
  });

  it("delExamen: cierra solo los vencidos del examen indicado", async () => {
    const repo = mockRepo({
      listarVencidos: jest.fn().mockResolvedValue([
        intento("INT-1", "enProceso", -5, "EXA-1"),
        intento("INT-2", "enProceso", -5, "EXA-OTRO"),
      ]),
    });
    const cmd = new CerrarIntentosVencidos(repo, mockExamenes());

    expect(await cmd.delExamen("EXA-1")).toBe(1);
    expect(repo.finalizar).toHaveBeenCalledTimes(1);
    expect(repo.finalizar).toHaveBeenCalledWith("INT-1", expect.anything(), "tiempo", "DOC-1");
  });

  it("un cierre fallido no bloquea a los demás", async () => {
    const repo = mockRepo({
      listarPorUsuario: jest.fn().mockResolvedValue([
        intento("INT-1", "enProceso", -5),
        intento("INT-2", "enProceso", -5),
      ]),
      finalizar: jest
        .fn()
        .mockRejectedValueOnce(new Error("boom"))
        .mockResolvedValueOnce(undefined),
    });
    const cmd = new CerrarIntentosVencidos(repo, mockExamenes());

    const res = await cmd.delUsuario("DOC-1");
    expect(res.cerrados).toBe(1);
    expect(repo.finalizar).toHaveBeenCalledTimes(2);
  });
});
