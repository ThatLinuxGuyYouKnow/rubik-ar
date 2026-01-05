import { GoogleGenAI } from "@google/genai";

// We use the Thinking model for complex reasoning about the cube state
const MODEL_NAME = "gemini-3-flash-preview"; 

export const getSolvingTip = async (moveIndex: number, moveNotation: string): Promise<string> => {
  try {
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
      console.warn("No API Key available for Gemini.");
      return "Focus on rotating the layer smoothly.";
    }

    const ai = new GoogleGenAI({ apiKey });
    
    // We don't want to wait too long for a UI tip, so we use a small thinking budget or just standard generation
    // For a simple tip, standard generation is fine.
    
    const prompt = `
      I am solving a Rubik's cube. I am on move #${moveIndex + 1}.
      The notation for this move is "${moveNotation}".
      Give me a very short, encouraging, 1-sentence tip about this move or generally about patience in puzzle solving.
      Do not explain the notation. Just be a coach.
    `;

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        maxOutputTokens: 50,
        temperature: 0.7,
        // Disable thinking for low latency simple tips, ensuring maxOutputTokens is respected
        thinkingConfig: { thinkingBudget: 0 }
      }
    });

    return response.text || "Keep going, you're doing great!";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Precision is key.";
  }
};