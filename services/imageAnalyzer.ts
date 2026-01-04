
import { GoogleGenAI, Type } from "@google/genai";
import { ImageAnalysis } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function analyzeImage(base64Image: string): Promise<ImageAnalysis> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: "image/jpeg",
              data: base64Image.split(",")[1] || base64Image,
            },
          },
          {
            text: "你是一个专业的 Photoshop 和 Illustrator 转换专家。请像处理矢量分层那样分析这张图片并返回 JSON 格式数据：\n" +
                  "1. title/title_en: 中英标题。\n" +
                  "2. description/description_en: 中英详述。\n" +
                  "3. suggestedLayerName: 英文图层主名。\n" +
                  "4. dominantColor: 主色调 Hex。\n" +
                  "5. reversePrompt/reversePrompt_en: 1:1 视觉还原提示词。\n" +
                  "6. agentPrompt/agentPrompt_en: 用于创建 AI 绘图智能体的系统设定词。\n" +
                  "7. regions: 识别图中 3-8 个物理上应当独立的元素（例如：主体、装饰、次要元素）。返回 label (英文) 和 box_2d ([ymin, xmin, ymax, xmax])。**注意：要像 Illustrator 的‘释放到图层’功能一样，思考每一个视觉块的独立性**。\n" +
                  "8. textLayers: 提取所有可见文字。返回 text (内容), box_2d (位置), color (Hex), fontSize (px 字号)。",
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            title_en: { type: Type.STRING },
            description: { type: Type.STRING },
            description_en: { type: Type.STRING },
            suggestedLayerName: { type: Type.STRING },
            dominantColor: { type: Type.STRING },
            reversePrompt: { type: Type.STRING },
            reversePrompt_en: { type: Type.STRING },
            agentPrompt: { type: Type.STRING },
            agentPrompt_en: { type: Type.STRING },
            regions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  box_2d: { type: Type.ARRAY, items: { type: Type.NUMBER } }
                },
                required: ["label", "box_2d"]
              }
            },
            textLayers: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  text: { type: Type.STRING },
                  box_2d: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                  color: { type: Type.STRING },
                  fontSize: { type: Type.NUMBER }
                },
                required: ["text", "box_2d", "color", "fontSize"]
              }
            }
          },
          required: ["title", "title_en", "description", "description_en", "suggestedLayerName", "dominantColor", "reversePrompt", "reversePrompt_en", "agentPrompt", "agentPrompt_en", "regions", "textLayers"],
        },
      },
    });

    return JSON.parse(response.text);
  } catch (error) {
    console.error("AI 分析失败:", error);
    return {
      title: "分析失败",
      title_en: "Analysis Failed",
      description: "无法分析",
      description_en: "Failed",
      suggestedLayerName: "Base",
      dominantColor: "#ffffff",
      reversePrompt: "一张精美的图片",
      reversePrompt_en: "A beautiful image",
      agentPrompt: "系统设定",
      agentPrompt_en: "System Prompt",
      regions: [],
      textLayers: []
    };
  }
}
