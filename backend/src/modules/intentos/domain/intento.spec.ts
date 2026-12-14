import { calcularResultado, type PuntajeConfig } from "./intento";
import type { Pregunta } from "../../examenes/public";

function pregunta(id: string, moduloId: string, correctaId: string): Pregunta {
  return {
    id,
    moduloId,
    orden: 0,
    enunciado: `Pregunta ${id}`,
    imagenes: [],
    alternativas: [
      { id: correctaId, texto: "correcta", esCorrecta: true },
      { id: `${id}-x`, texto: "incorrecta", esCorrecta: false },
    ],
  };
}

describe("calcularResultado", () => {
  const preguntas: Pregunta[] = [
    pregunta("p1", "m1", "a1"),
    pregunta("p2", "m1", "a2"),
    pregunta("p3", "m2", "a3"),
  ];

  it("modalidad examen: correctas × constante", () => {
    const respuestas = new Map<string, string | null>([
      ["p1", "a1"],
      ["p2", "p2-x"],
      ["p3", null],
    ]);
    const config: PuntajeConfig = {
      modalidadPuntaje: "examen",
      constanteExamen: 2,
      constantesPorModulo: {},
    };

    expect(calcularResultado(preguntas, respuestas, config)).toEqual({
      correctas: 1,
      incorrectas: 1,
      noRespondidas: 1,
      puntaje: 2,
    });
  });

  it("modalidad módulo: suma con constantes diferenciadas", () => {
    const respuestas = new Map<string, string | null>([
      ["p1", "a1"],
      ["p2", "a2"],
      ["p3", "a3"],
    ]);
    const config: PuntajeConfig = {
      modalidadPuntaje: "modulo",
      constanteExamen: null,
      constantesPorModulo: { m1: 1.5, m2: 3 },
    };

    expect(calcularResultado(preguntas, respuestas, config)).toEqual({
      correctas: 3,
      incorrectas: 0,
      noRespondidas: 0,
      puntaje: 6,
    });
  });

  it("las incorrectas y en blanco no descuentan", () => {
    const respuestas = new Map<string, string | null>([
      ["p1", "p1-x"],
      ["p2", null],
      ["p3", null],
    ]);
    const config: PuntajeConfig = {
      modalidadPuntaje: "examen",
      constanteExamen: 5,
      constantesPorModulo: {},
    };

    expect(calcularResultado(preguntas, respuestas, config)).toEqual({
      correctas: 0,
      incorrectas: 1,
      noRespondidas: 2,
      puntaje: 0,
    });
  });
});
