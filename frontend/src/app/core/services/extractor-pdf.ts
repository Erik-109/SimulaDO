import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment';

export interface AlternativaExtraida {
  id: string;
  letra: string;
  texto: string;
  esCorrecta: boolean;
}

export interface PreguntaExtraida {
  numero: number;
  enunciado: string;
  tieneImagen: boolean;
  imagenes?: string[];
  alternativas: AlternativaExtraida[];
  pagina?: number;
}

export interface ResultadoExtraccion {
  status: string;
  filename: string;
  pages: number;
  totalPreguntas: number;
  preguntas: PreguntaExtraida[];
}

export interface ExamenDigitalizado {
  id: string;
  nombre: string;
  totalPreguntas: number;
  creadoEn: string;
  estado: string;
}

@Injectable({ providedIn: 'root' })
export class ExtractorPdfService {
  private readonly baseUrl = environment.functionsUrl || 'http://localhost:3000';

  async extraerPdf(file: File): Promise<ResultadoExtraccion> {
    const base64 = await this.fileToBase64(file);
    const res = await fetch(`${this.baseUrl}/extract-pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: {
          filename: file.name,
          fileBase64: base64,
        },
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || `Error al procesar el PDF (${res.status})`);
    }

    const json = await res.json();
    return json.data as ResultadoExtraccion;
  }

  async guardarPreguntas(
    nombreExamen: string,
    preguntas: PreguntaExtraida[],
    examenId?: string,
  ): Promise<{ guardadas: number; examenId: string }> {
    const res = await fetch(`${this.baseUrl}/guardar-preguntas-extraidas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: {
          nombreExamen,
          preguntas,
          examenId,
        },
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || `Error al guardar preguntas (${res.status})`);
    }

    const json = await res.json();
    return json.data;
  }

  async listarExamenes(): Promise<ExamenDigitalizado[]> {
    const res = await fetch(`${this.baseUrl}/examenes-digitalizados`);
    if (!res.ok) return [];
    const json = await res.json().catch(() => ({ data: [] }));
    return (json.data as ExamenDigitalizado[]) || [];
  }

  async obtenerPreguntasExamen(examenId: string): Promise<PreguntaExtraida[]> {
    const res = await fetch(`${this.baseUrl}/examenes-digitalizados/${examenId}/preguntas`);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || `Error al obtener preguntas del examen (${res.status})`);
    }
    const json = await res.json().catch(() => ({ data: [] }));
    return (json.data as PreguntaExtraida[]) || [];
  }

  private fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        // Quitar encabezado data:*/*;base64,
        const base64 = result.includes(',') ? result.split(',')[1] : result;
        resolve(base64);
      };
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  }
}
