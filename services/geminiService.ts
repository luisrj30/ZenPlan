
import { GoogleGenAI, Type } from "@google/genai";
import { Task, Habit } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export async function optimizeRoutine(tasks: Task[], habits: Habit[]) {
  const prompt = `
    Como um coach de produtividade especialista, analise minha lista atual de tarefas e hábitos.
    Sugira uma ordem ideal para o meu dia, considerando prioridades e equilíbrio.
    
    Tarefas: ${JSON.stringify(tasks.filter(t => !t.completed))}
    Hábitos: ${JSON.stringify(habits)}

    Retorne uma resposta motivadora em Markdown com uma estrutura de agenda sugerida.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingBudget: 0 }
      }
    });
    return response.text;
  } catch (error) {
    console.error("Erro ao gerar rotina:", error);
    return "Desculpe, tive um problema ao analisar sua rotina. Tente novamente mais tarde.";
  }
}

export async function getHabitInsight(habit: Habit) {
  const prompt = `Analise o hábito "${habit.name}" que tem uma sequência atual de ${habit.streak} dias. Dê uma dica rápida e motivacional de uma frase para continuar.`;
  
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingBudget: 0 }
      }
    });
    return response.text;
  } catch (error) {
    return "Continue firme! Cada passo conta.";
  }
}
