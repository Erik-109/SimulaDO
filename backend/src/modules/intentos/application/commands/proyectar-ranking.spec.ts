import { debeProyectarRanking } from "./proyectar-ranking";

describe("debeProyectarRanking", () => {
  it("ignora la creación de un intento en proceso (no afecta el ranking)", () => {
    expect(debeProyectarRanking(undefined, { estado: "enProceso" })).toBe(false);
  });

  it("proyecta cuando el intento pasa a finalizado", () => {
    expect(debeProyectarRanking({ estado: "enProceso" }, { estado: "finalizado" })).toBe(true);
  });

  it("proyecta cuando se reabre un finalizado (pierde su fila)", () => {
    expect(debeProyectarRanking({ estado: "finalizado" }, { estado: "enProceso" })).toBe(true);
  });

  it("proyecta cuando se borra un finalizado", () => {
    expect(debeProyectarRanking({ estado: "finalizado" }, undefined)).toBe(true);
  });

  it("ignora el borrado de un intento en proceso", () => {
    expect(debeProyectarRanking({ estado: "enProceso" }, undefined)).toBe(false);
  });
});
