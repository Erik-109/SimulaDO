import { PanelDocenteQuery } from "./panel-docente";
import type { IntentoProps } from "../../domain/intento";
import type { IntentoRepository } from "../../domain/intento-repository";
import type { ExamenRepository } from "../../../examenes/public";
import type { AsignacionReader } from "../../../asignacion/public";
import type { Actor } from "../../../../shared/kernel/domain/types";

const actor: Actor = { uid: "u1", usuarioId: "DOC-1", rol: "docente" };

function intento(id: string, examenId: string, numeroIntento: number): IntentoProps {
  return {
    id,
    usuarioId: "DOC-1",
    examenId,
    asignacionId: "ASG-1",
    numeroIntento,
    estado: "finalizado",
    fechaInicio: new Date(),
    tiempoLimite: new Date(),
    fechaFin: new Date(),
    motivoFin: "manual",
    puntaje: 10,
    correctas: 5,
    incorrectas: 1,
    noRespondidas: 0,
  };
}

function mockExamenes(): ExamenRepository {
  return {
    findById: jest.fn().mockResolvedValue({
      esAsignable: () => true,
      toPrimitives: () => ({
        id: "EXA-1",
        nombre: "Simulacro 1",
        duracionMinutos: 60,
        fechaApertura: new Date(),
      }),
    }),
  } as unknown as ExamenRepository;
}

function mockAsignaciones(): AsignacionReader {
  return {
    listarActivas: jest.fn().mockResolvedValue([{ id: "ASG-1", examenId: "EXA-1" }]),
    findActiva: jest.fn(),
  } as unknown as AsignacionReader;
}

describe("PanelDocenteQuery", () => {
  it("usa los intentos precargados del cierre perezoso sin repetir la consulta", async () => {
    const repo = { listarPorUsuario: jest.fn() } as unknown as IntentoRepository;
    const q = new PanelDocenteQuery(repo, mockExamenes(), mockAsignaciones());

    const panel = await q.ejecutar(actor, [intento("INT-1", "EXA-1", 1)]);

    expect(repo.listarPorUsuario).not.toHaveBeenCalled();
    expect(panel.finalizados).toHaveLength(1);
    expect(panel.finalizados[0]).toMatchObject({ id: "INT-1", nombre: "Simulacro 1" });
  });

  it("sin precarga, consulta los intentos del usuario (comportamiento original)", async () => {
    const repo = {
      listarPorUsuario: jest.fn().mockResolvedValue([intento("INT-1", "EXA-1", 1)]),
    } as unknown as IntentoRepository;
    const q = new PanelDocenteQuery(repo, mockExamenes(), mockAsignaciones());

    const panel = await q.ejecutar(actor);

    expect(repo.listarPorUsuario).toHaveBeenCalledWith("DOC-1");
    expect(panel.finalizados).toHaveLength(1);
  });

  it("sin intentos, la asignación publicada queda en pendientes", async () => {
    const repo = { listarPorUsuario: jest.fn().mockResolvedValue([]) } as unknown as IntentoRepository;
    const q = new PanelDocenteQuery(repo, mockExamenes(), mockAsignaciones());

    const panel = await q.ejecutar(actor);

    expect(panel.pendientes).toHaveLength(1);
    expect(panel.pendientes[0]).toMatchObject({ examenId: "EXA-1", asignacionId: "ASG-1" });
  });
});
