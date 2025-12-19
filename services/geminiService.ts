
import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function suggestPlaylistName(fileNames: string[]) {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Sugiere 3 nombres creativos y profesionales para un mix musical basado en estos nombres de archivos: ${fileNames.slice(0, 10).join(', ')}. Devuelve solo los nombres separados por comas.`,
    });
    return response.text || "Mi Mix USB";
  } catch (error) {
    console.error("Error calling Gemini:", error);
    return "Mix Personalizado";
  }
}

export async function getMarketingTip(adCount: number, songCount: number) {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Actúa como un experto en marketing radial. Tengo un mix de ${songCount} canciones y ${adCount} pautas publicitarias. ¿Es una buena proporción? Dame un consejo corto de 2 frases sobre la frecuencia ideal para no cansar al oyente.`,
    });
    return response.text || "Mantén un equilibrio entre música y anuncios para una mejor experiencia.";
  } catch (error) {
    return "Un buen estándar es una pauta cada 3 o 4 canciones.";
  }
}
