import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { RenderSettings, EditSettings, AnalysisResult } from '../types';

// We use a singleton pattern for the AI client to ensure we always use the latest key
let aiClient: GoogleGenAI | null = null;

export const getAiClient = () => {
  // Use dynamic references that Vite will replace with runtime checks
  const apiKey = process.env.API_KEY || process.env.GEMINI_API_KEY;
  
  if (!apiKey) {
    console.warn("Gemini API Key not found. Please ensure you have selected a key via the AI Studio dialog.");
  }
  
  return new GoogleGenAI({ apiKey: apiKey || '' });
};

export const checkApiKey = async (): Promise<boolean> => {
  if (window.aistudio && window.aistudio.hasSelectedApiKey) {
    return await window.aistudio.hasSelectedApiKey();
  }
  return true;
};

export const promptApiKeySelection = async (): Promise<void> => {
  if (window.aistudio && window.aistudio.openSelectKey) {
    await window.aistudio.openSelectKey();
  }
};

/**
 * Generate a high-quality rendering of the architectural sketch.
 * Uses 'gemini-3.1-flash-image-preview' (Nano Banana 2).
 */
export const generateRender = async (
  base64Image: string,
  settings: RenderSettings
): Promise<string> => {
  const ai = getAiClient();
  const model = 'gemini-3.1-flash-image-preview';
  const cleanBase64 = base64Image.split(',')[1] || base64Image;

  let stylePrompt = "";
  switch (settings.style) {
    case 'blueprint':
      stylePrompt = "clean, professional architectural blueprint, white lines on blue background, or black lines on white paper, technical drawing, high contrast, precise lines";
      break;
    case 'watercolor':
      stylePrompt = "artistic watercolor architectural sketch, soft colors, artistic strokes, vibrant, dreamy atmosphere";
      break;
    case 'minimalist':
      stylePrompt = "minimalist line art architecture, clean white background, black ink, essential details only, modern and sleek";
      break;
    case 'sketch':
      stylePrompt = "refined pencil sketch, graphite on textured paper, shading, artistic hand-drawn look";
      break;
    case 'photorealistic':
    default:
      stylePrompt = "photorealistic architectural render, 8k resolution, realistic lighting, raytracing, highly detailed materials (concrete, glass, wood), cinematic composition, golden hour or daylight";
      break;
  }

  const prompt = `
    Act as a professional architectural visualization artist.
    Transform this input sketch into a ${settings.style} image.
    Style details: ${stylePrompt}.
    ${settings.prompt ? `Additional requirements: ${settings.prompt}` : ''}
  `;

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: {
        parts: [
          { inlineData: { mimeType: 'image/png', data: cleanBase64 } },
          { text: prompt }
        ]
      },
      config: {
        imageConfig: {
          imageSize: settings.resolution, // 1K, 2K, 4K
          aspectRatio: settings.aspectRatio
        }
      }
    });

    if (response.candidates && response.candidates[0].content && response.candidates[0].content.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData && part.inlineData.data) {
          return `data:image/png;base64,${part.inlineData.data}`;
        }
      }
    }
    throw new Error("No image data found in response");
  } catch (error: any) {
    console.error("Gemini Render Error:", error);
    if (error.message && error.message.includes("Requested entity was not found")) {
      throw new Error("API_KEY_INVALID");
    }
    throw error;
  }
};

/**
 * Edit an image based on a text prompt.
 * Uses 'gemini-2.5-flash-image'.
 */
export const editImage = async (
  base64Image: string,
  settings: EditSettings
): Promise<string> => {
  const ai = getAiClient();
  const model = 'gemini-2.5-flash-image';
  const cleanBase64 = base64Image.split(',')[1] || base64Image;

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: {
        parts: [
          { inlineData: { mimeType: 'image/png', data: cleanBase64 } },
          { text: settings.prompt }
        ]
      }
      // Note: gemini-2.5-flash-image does not support imageConfig or strict aspect ratio control in the same way 
      // as the pro image model, so we omit config to let it default.
    });

    if (response.candidates && response.candidates[0].content && response.candidates[0].content.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData && part.inlineData.data) {
          return `data:image/png;base64,${part.inlineData.data}`;
        }
      }
    }
    throw new Error("No image data found in response");
  } catch (error: any) {
    console.error("Gemini Edit Error:", error);
    if (error.message && error.message.includes("Requested entity was not found")) {
      throw new Error("API_KEY_INVALID");
    }
    throw error;
  }
};

/**
 * Analyze an image with Thinking Mode and Google Search.
 * Uses 'gemini-3.1-pro-preview'.
 */
export const analyzeImage = async (
  base64Image: string,
  promptText: string
): Promise<AnalysisResult> => {
  const ai = getAiClient();
  const model = 'gemini-3.1-pro-preview';
  const cleanBase64 = base64Image.split(',')[1] || base64Image;

  const prompt = `
    Analyze this architectural sketch/image. 
    Identify the architectural style, potential materials, and structural elements.
    Search for similar real-world examples or relevant architectural standards if needed.
    Provide constructive feedback on the design.
    ${promptText ? `User Question: ${promptText}` : ''}
  `;

  try {
    const response = await ai.models.generateContent({
      model: model,
      contents: {
        parts: [
          { inlineData: { mimeType: 'image/png', data: cleanBase64 } },
          { text: prompt }
        ]
      },
      config: {
        // Thinking mode configuration
        thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
        // Google Search Grounding
        tools: [{ googleSearch: {} }]
      }
    });

    return {
      text: response.text || "No analysis generated.",
      groundingMetadata: response.candidates?.[0]?.groundingMetadata
    };

  } catch (error: any) {
    console.error("Gemini Analysis Error:", error);
    if (error.message && error.message.includes("Requested entity was not found")) {
      throw new Error("API_KEY_INVALID");
    }
    throw error;
  }
};
