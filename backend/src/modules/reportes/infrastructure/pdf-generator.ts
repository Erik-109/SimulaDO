import PDFDocument from "pdfkit";
import type { Pregunta } from "../../examenes/public";
import type { ColumnaTabla, FilaTabla, GeneradorPdf } from "../application/ports";

export function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<li>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function recolectar(doc: PDFKit.PDFDocument, fn: (cb: () => void) => void): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    fn(() => doc.end());
  });
}

async function descargarImagen(url: string): Promise<Buffer | null> {
  try {
    const res = await fetch(url, { redirect: "follow" });
    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    const buf = Buffer.from(arr);
    return buf.length > 0 ? buf : null;
  } catch {
    return null;
  }
}

export function generarPdfTabla(titulo: string, columnas: ColumnaTabla[], filas: FilaTabla[]): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margin: 40 });
  return recolectar(doc, (end) => {
    doc.fontSize(16).text(titulo, { underline: true });
    doc.moveDown();
    doc.fontSize(9);
    const drawRow = (fila: FilaTabla, bold = false) => {
      let x = doc.page.margins.left;
      const y = doc.y;
      columnas.forEach((c) => {
        doc.font(bold ? "Helvetica-Bold" : "Helvetica");
        doc.text(String(fila[c.key] ?? ""), x, y, { width: c.width, continued: false });
        x += c.width;
      });
      doc.moveDown(0.5);
    };
    drawRow(Object.fromEntries(columnas.map((c) => [c.key, c.header])), true);
    doc.moveTo(doc.page.margins.left, doc.y).lineTo(555, doc.y).stroke();
    doc.moveDown(0.3);
    for (const fila of filas) drawRow(fila);
    if (filas.length === 0) doc.text("Sin datos.");
    end();
  });
}

export function limpiarTexto(texto: string): string {
  if (!texto) return "";
  return texto
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/li>/gi, "\n")
    .replace(/<li>/gi, "• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&aacute;/g, "á")
    .replace(/&eacute;/g, "é")
    .replace(/&iacute;/g, "í")
    .replace(/&oacute;/g, "ó")
    .replace(/&uacute;/g, "ú")
    .replace(/&Aacute;/g, "Á")
    .replace(/&Eacute;/g, "É")
    .replace(/&Iacute;/g, "Í")
    .replace(/&Oacute;/g, "Ó")
    .replace(/&Uacute;/g, "Ú")
    .replace(/&ntilde;/g, "ñ")
    .replace(/&Ntilde;/g, "Ñ")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function generarPdfExamen(
  titulo: string,
  modulos: { id: string; nombre: string }[],
  preguntas: Pregunta[],
  opciones?: { esSolucionario?: boolean; subtitulo?: string; especialidad?: string; ano?: string; descripcion?: string }
): Promise<Buffer> {
  const esSolucionario = opciones?.esSolucionario ?? true;
  const descripcion = opciones?.descripcion?.trim() || "";

  // 1. Recolectar URLs de imágenes
  const urls = new Set<string>();
  const imgTagRegex = /<img[^>]+src=["']([^"']+)["']/gi;
  for (const p of preguntas) {
    if (Array.isArray(p.imagenes)) {
      for (const u of p.imagenes) if (u) urls.add(u);
    }
    let match: RegExpExecArray | null;
    while ((match = imgTagRegex.exec(p.enunciado)) !== null) {
      if (match[1] && !match[1].startsWith("data:")) {
        urls.add(match[1]);
      }
    }
  }

  const cache = new Map<string, Buffer | null>();
  await Promise.all(
    Array.from(urls).map(async (u) => {
      cache.set(u, await descargarImagen(u));
    }),
  );

  // 2. Cargar assets del Solucionario original
  const fs = await import("node:fs");
  const path = await import("node:path");
  const assetsDir = path.resolve(__dirname, "../../../assets");
  const portadaPath = path.join(assetsDir, "portada_master.png");
  const headerLogoPath = path.join(assetsDir, "header_logo.png");
  const modLecturaPath = path.join(assetsDir, "modulo_lectura.png");
  const modLogicoPath = path.join(assetsDir, "modulo_logico.png");
  const modPedagPath = path.join(assetsDir, "modulo_pedagogico.png");

  const doc = new PDFDocument({ size: "A4", margin: 0, autoFirstPage: false });

  return recolectar(doc, (end) => {
    let pageNum = 0;
    const contentLeft = 85.1;
    const contentWidth = 426; // 511.5 - 85.1
    const maxY = 770;

    // Título limpio para encabezado
    let headerExamTitle = titulo.trim();
    if (headerExamTitle.endsWith("- PRIMARIA")) {
      headerExamTitle = headerExamTitle.replace(/\s*-\s*PRIMARIA$/i, "").trim();
    }
    const headerTitleFull = `${headerExamTitle} – EBR PRIMARIA`;

    // Helper página de preguntas
    const addExamPage = () => {
      pageNum++;
      doc.addPage({ size: "A4", margin: 0 });

      // Franja lateral violeta
      doc.rect(13.35, 0, 35.5, 842).fill("#805ad5");

      // Encabezado superior
      doc.font("Helvetica-Bold").fontSize(9.5).fillColor("#1e293b").text(headerTitleFull, 92.5, 40);
      doc.font("Helvetica-Oblique").fontSize(9.5).fillColor("#1e293b").text("GRUPO EDUCA INC.", 380, 42, { width: 120, align: "right" });

      if (fs.existsSync(headerLogoPath)) {
        try {
          doc.image(headerLogoPath, 508, 22, { width: 38, height: 38 });
        } catch (_) {}
      }

      // Línea divisoria púrpura del encabezado
      doc.moveTo(84.0, 60.0).lineTo(511.5, 60.0).strokeColor("#7030a0").lineWidth(1).stroke();

      // Pie de página: recuadro en la esquina inferior derecha
      doc.rect(474.85, 784.9, 34.4, 34.4).strokeColor("#7e7e7e").lineWidth(0.75).stroke();
      doc.fillColor("#1e293b").font("Helvetica-Bold").fontSize(11)
         .text(String(pageNum), 474.85, 796.5, { width: 34.4, align: "center" });

      doc.y = 75;
    };

    const ensureSpace = (neededHeight: number) => {
      if (doc.y + neededHeight > maxY) {
        addExamPage();
      }
    };

    // --- 1. PORTADA INSTITUCIONAL (PÁGINA 1) ---
    pageNum++;
    doc.addPage({ size: "A4", margin: 0 });

    if (fs.existsSync(portadaPath)) {
      doc.image(portadaPath, 0, 0, { width: 595.28, height: 841.89 });

      // Parche blanco limpio ubicado debajo de la línea cian (y = 658)
      doc.rect(35, 658, 320, 56).fill("#ffffff");
      doc.font("Helvetica-Bold").fontSize(14).fillColor("#5b21b6")
         .text(titulo.toUpperCase(), 40, 663, { width: 310 });

      if (esSolucionario) {
        doc.roundedRect(40, doc.y + 4, 110, 19, 4).fill("#fef08a");
        doc.font("Helvetica-Bold").fontSize(8.5).fillColor("#854d0e")
           .text("SOLUCIONARIO", 40, doc.y + 7.5, { width: 110, align: "center" });
      }
    } else {
      // Fallback si no está el archivo
      doc.rect(0, 0, 595.28, 841.89).fill("#ffffff");
      doc.font("Helvetica-Bold").fontSize(24).fillColor("#3b0764").text(titulo, 75, 200);
    }

    // --- 2. PÁGINA DE INDICACIONES (PÁGINA 2) SI EXISTEN ---
    if (descripcion) {
      addExamPage();
      doc.roundedRect(contentLeft, 85, contentWidth, 230, 12).fill("#f8fafc").strokeColor("#cbd5e1").lineWidth(1).stroke();
      doc.font("Helvetica-Bold").fontSize(12).fillColor("#5b21b6").text("INDICACIONES GENERALES", contentLeft + 20, 105);
      doc.moveDown(0.6);
      doc.font("Helvetica").fontSize(10).fillColor("#334155").text(limpiarTexto(descripcion), contentLeft + 20, doc.y, { width: contentWidth - 40, lineGap: 3 });
    }

    // --- 3. CONTENIDO POR MÓDULOS ---
    let globalIndex = 0;

    for (const modulo of modulos) {
      const delModulo = preguntas
        .filter((p) => p.moduloId === modulo.id)
        .sort((a, b) => a.orden - b.orden);

      if (delModulo.length === 0) continue;

      // Seleccionar plantilla según el módulo
      const modNameUpper = modulo.nombre.toUpperCase();
      let modImg = modPedagPath;
      if (modNameUpper.includes("LECTURA") || modNameUpper.includes("COMUNICACI")) {
        modImg = modLecturaPath;
      } else if (modNameUpper.includes("LÓGICO") || modNameUpper.includes("LOGICO") || modNameUpper.includes("MATEMÁT")) {
        modImg = modLogicoPath;
      }

      // Portadilla de Módulo
      pageNum++;
      doc.addPage({ size: "A4", margin: 0 });

      if (fs.existsSync(modImg)) {
        doc.image(modImg, 0, 0, { width: 595.28, height: 841.89 });

        // Parche blanco sobre el título del módulo para mostrar el nombre real del módulo
        doc.rect(175, 135, 360, 115).fill("#ffffff");
        doc.font("Helvetica-Bold").fontSize(23).fillColor("#1e293b")
           .text(modulo.nombre.toUpperCase(), 180, 150, { width: 350 });

        // Pie de página de portadilla
        doc.rect(474.85, 784.9, 34.4, 34.4).strokeColor("#7e7e7e").lineWidth(0.75).stroke();
        doc.fillColor("#1e293b").font("Helvetica-Bold").fontSize(11)
           .text(String(pageNum), 474.85, 796.5, { width: 34.4, align: "center" });
      }

      // Iniciar preguntas en la siguiente página
      addExamPage();

      // Recorrer preguntas
      for (const p of delModulo) {
        globalIndex++;
        const numPregunta = p.orden > 0 ? p.orden : globalIndex;
        const textoEnunciado = limpiarTexto(p.enunciado);

        const esLectura = /^(TEXTO\s*N[°º]?\s*\d+|LEA\s+LA\s+SIGUIENTE\s+SITUACI[ÓO]N)/i.test(textoEnunciado.trim());

        const estHeight = doc.heightOfString(textoEnunciado, { width: contentWidth - 25 }) + 40;
        ensureSpace(Math.min(estHeight, 200));

        if (esLectura) {
          doc.moveDown(0.4);
          doc.font("Helvetica-Bold").fontSize(10).fillColor("#0f172a").text(textoEnunciado, contentLeft, doc.y, { width: contentWidth, lineGap: 1.5 });
          doc.moveDown(0.8);
          continue;
        }

        // Enunciado de la Pregunta
        doc.font("Helvetica-Bold").fontSize(10).fillColor("#000000");
        const qPrefix = `${numPregunta}.  `;
        doc.text(qPrefix, contentLeft, doc.y, { continued: true });
        doc.font("Helvetica").text(textoEnunciado, { width: contentWidth, lineGap: 1.5 });
        doc.moveDown(0.45);

        // Dibujar imágenes asociadas
        const imgUrls = [...(p.imagenes || [])];
        let matchImg: RegExpExecArray | null;
        const localImgRegex = /<img[^>]+src=["']([^"']+)["']/gi;
        while ((matchImg = localImgRegex.exec(p.enunciado)) !== null) {
          if (matchImg[1] && !imgUrls.includes(matchImg[1])) imgUrls.push(matchImg[1]);
        }

        for (const url of imgUrls) {
          const buf = cache.get(url);
          if (buf) {
            ensureSpace(160);
            try {
              doc.moveDown(0.3);
              const imgFitW = 340;
              const imgFitH = 150;
              const posX = contentLeft + (contentWidth - imgFitW) / 2;
              doc.image(buf, posX, doc.y, { fit: [imgFitW, imgFitH], align: "center" });
              doc.moveDown(0.4);
            } catch (_) {}
          }
        }

        // Alternativas
        const letras = ["a", "b", "c", "d", "e"];
        const altLeft = contentLeft + 25;
        const altWidth = contentWidth - 30;

        for (let j = 0; j < p.alternativas.length; j++) {
          const alt = p.alternativas[j];
          const letra = letras[j] || String.fromCharCode(97 + j);
          const altText = `${letra}.  ${limpiarTexto(alt.texto)}`;
          const altHeight = doc.heightOfString(altText, { width: altWidth, lineGap: 1.5 });

          ensureSpace(altHeight + 6);

          // Si es Solucionario y esta alternativa es correcta: Resaltado amarillo exactamente como en SOLUCIONARIO.pdf
          if (esSolucionario && alt.esCorrecta) {
            const singleLineW = doc.widthOfString(altText) + 8;
            const highlightW = altHeight > 16 ? altWidth : Math.min(singleLineW, altWidth);
            doc.rect(altLeft - 3, doc.y - 1.5, highlightW, altHeight + 3).fill("#ffff00");
            doc.font("Helvetica").fontSize(9.5).fillColor("#000000")
               .text(altText, altLeft, doc.y, { width: altWidth, lineGap: 1.5 });
          } else {
            doc.font("Helvetica").fontSize(9.5).fillColor("#000000")
               .text(altText, altLeft, doc.y, { width: altWidth, lineGap: 1.5 });
          }

          doc.moveDown(0.3);
        }

        doc.moveDown(0.8);
      }
    }

    end();
  });
}

export const generadorPdf: GeneradorPdf = {
  tabla: generarPdfTabla,
  examen: generarPdfExamen,
};
