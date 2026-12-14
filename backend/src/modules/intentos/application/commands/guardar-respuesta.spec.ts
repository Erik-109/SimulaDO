import { GuardarRespuesta } from "./guardar-respuesta";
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

describe("GuardarRespuesta", () => {
  it("rechaza y cierra el intento si el tiempo ya venció", async () => {
    const repo = {
      findById: jest.fn().mockResolvedValue(intento("enProceso", -5)),
      obtenerRespuestas: jest.fn().mockResolvedValue([]),
      finalizar: jest.fn().mockResolvedValue(undefined),
      guardarRespuesta: jest.fn(),
    } as unknown as IntentoRepository;
    const examenes = {
      findById: jest.fn().mockResolvedValue({
        toPrimitives: () => ({ modalidadPuntaje: "examen", constanteExamen: 2, modulos: [] }),
      }),
      listarPreguntas: jest.fn().mockResolvedValue([]),
      obtenerPregunta: jest.fn(),
    } as unknown as ExamenRepository;
    const cmd = new GuardarRespuesta(repo, examenes);

    await expect(cmd.ejecutar(actor, "INT-1", "P-1", "A-1")).rejects.toThrow("El tiempo del examen finalizó");
    expect(repo.guardarRespuesta).not.toHaveBeenCalled();
    expect(repo.finalizar).toHaveBeenCalledWith("INT-1", expect.anything(), "tiempo", "DOC-1");
    expect(examenes.obtenerPregunta).not.toHaveBeenCalled();
  });

  it("rechaza si la pregunta no pertenece al examen (1 sola lectura, sin listar todas)", async () => {
    const repo = {
      findById: jest.fn().mockResolvedValue(intento("enProceso", 30)),
      guardarRespuesta: jest.fn(),
    } as unknown as IntentoRepository;
    const examenes = {
      obtenerPregunta: jest.fn().mockResolvedValue(null),
    } as unknown as ExamenRepository;
    const cmd = new GuardarRespuesta(repo, examenes);

    await expect(cmd.ejecutar(actor, "INT-1", "P-X", "A-1")).rejects.toThrow("Pregunta no pertenece al examen");
    expect(examenes.obtenerPregunta).toHaveBeenCalledWith("EXA-1", "P-X");
    expect(repo.guardarRespuesta).not.toHaveBeenCalled();
  });

  it("guarda la respuesta normalmente si el intento sigue vigente", async () => {
    const repo = {
      findById: jest.fn().mockResolvedValue(intento("enProceso", 30)),
      guardarRespuesta: jest.fn().mockResolvedValue(undefined),
    } as unknown as IntentoRepository;
    const examenes = {
      obtenerPregunta: jest.fn().mockResolvedValue({
        id: "P-1",
        moduloId: "M-1",
        orden: 1,
        enunciado: "e",
        imagenes: [],
        alternativas: [],
      }),
    } as unknown as ExamenRepository;
    const cmd = new GuardarRespuesta(repo, examenes);

    await cmd.ejecutar(actor, "INT-1", "P-1", "A-1");
    expect(examenes.obtenerPregunta).toHaveBeenCalledWith("EXA-1", "P-1");
    expect(repo.guardarRespuesta).toHaveBeenCalledWith(
      "INT-1",
      { preguntaId: "P-1", moduloId: "M-1", alternativaId: "A-1" },
      "DOC-1",
    );
  });
});
