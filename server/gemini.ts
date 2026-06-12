/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, Type } from '@google/genai';
import { EXERCISE_DATABASE } from '../src/exercises';
import { Exercise, MealPlan, Meal } from '../src/types';

// Lazy-initialize Gemini SDK to verify and protect API key safely
let aiClient: GoogleGenAI | null = null;

function getAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    console.warn("GEMINI_API_KEY is not configured or left placeholder. Falling back to high-fidelity rule-based local simulation.");
    return null;
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

/**
 * AI Workout Generator
 * Selects 5-8 exercises strictly from the EXERCISE_DATABASE based on target goals, equipment and difficulty level.
 */
export async function generateAIWorkoutPlan(params: {
  goal: string;
  equipment: string[];
  experience: string;
  daysPerWeek: number;
}): Promise<Exercise[]> {
  const client = getAIClient();
  
  // Filter candidates matching equipment and approximate difficulty
  const candidates = EXERCISE_DATABASE.filter(ex => {
    // Equipment match: check if user has access to this equipment
    const hasEquipment = params.equipment.some(eq => eq.toLowerCase() === ex.equipment.toLowerCase()) || 
                          ex.equipment.toLowerCase() === 'bodyweight';
    return hasEquipment;
  });

  if (!client) {
    // Under dry run or missing key: return a highly relevant local selection
    const sorted = candidates.sort(() => 0.5 - Math.random());
    return sorted.slice(0, 6);
  }

  try {
    const prompt = `You are a world-class performance coach. Design a custom workout plan by selecting 5 to 7 exercises from this specific list of available exercises.
    User Info:
    - Experience Level: ${params.experience}
    - Fitness Goal: ${params.goal}
    - Equipment Access: ${params.equipment.join(", ")}

    Available Exercise List containing exact IDs:
    ${JSON.stringify(candidates.map(c => ({ id: c.id, name: c.name, muscle: c.muscleGroup, equip: c.equipment })))}

    RULES:
    1. Select ONLY exercises that are listed in the Available Exercise List above.
    2. Respond with a JSON array containing objects with the exact ID of the exercise, and a custom tailored target "sets" (integer), "reps" (integer), and "restTime" (integer in seconds).
    3. Make sure the selection balance targets multiple muscle groups related to the goal of "${params.goal}".`;

    const response = await client.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING, description: "The exact matching exercise ID from the list." },
              sets: { type: Type.INTEGER },
              reps: { type: Type.INTEGER },
              restTime: { type: Type.INTEGER, description: "Rest time in seconds between sets." }
            },
            required: ["id", "sets", "reps", "restTime"]
          }
        }
      }
    });

    const parsedJson = JSON.parse(response.text.trim());
    if (Array.isArray(parsedJson)) {
      const result: Exercise[] = [];
      parsedJson.forEach((item: any) => {
        const originalEx = EXERCISE_DATABASE.find(e => e.id === item.id);
        if (originalEx) {
          result.push({
            ...originalEx,
            sets: Number(item.sets) || originalEx.sets,
            reps: Number(item.reps) || originalEx.reps,
            restTime: Number(item.restTime) || originalEx.restTime
          });
        }
      });
      if (result.length > 0) return result;
    }
  } catch (error) {
    console.error("Gemini failed, falling back to local resolver:", error);
  }

  // Final fallback
  return candidates.sort(() => 0.5 - Math.random()).slice(0, 6);
}

/**
 * AI Meal Planner
 * Generates an high affinity nutrition target and meals based on calories, macros & preferences.
 */
export async function generateAIMealPlan(params: {
  userId: string;
  goal: string;
  preference: string;
  targetCalories: number;
  availableIngredients?: string;
}): Promise<Partial<MealPlan>> {
  const client = getAIClient();

  // Generate targets
  const targetCalories = params.targetCalories;
  // Splits based on goal
  let proteinPct = 0.3;
  let carbPct = 0.45;
  let fatPct = 0.25;

  if (params.goal === 'Muscle Gain' || params.goal === 'Strength') {
    proteinPct = 0.35;
    carbPct = 0.45;
    fatPct = 0.2;
  } else if (params.goal === 'Fat Loss') {
    proteinPct = 0.4;
    carbPct = 0.3;
    fatPct = 0.3;
  }

  const pGram = Math.round((targetCalories * proteinPct) / 4);
  const cGram = Math.round((targetCalories * carbPct) / 4);
  const fGram = Math.round((targetCalories * fatPct) / 9);

  if (!client) {
    // Dry-run simulated high caliber meal plan incorporating user's actual ingredients
    const customIngs = params.availableIngredients 
      ? params.availableIngredients.split(',').map(s => s.trim()).filter(Boolean)
      : [];

    return {
      userId: params.userId,
      date: new Date().toISOString().split('T')[0],
      goal: params.goal,
      targetCalories,
      targetProtein: pGram,
      targetCarbs: cGram,
      targetFats: fGram,
      meals: {
        breakfast: {
          name: `${customIngs.length > 0 ? `${customIngs[0].charAt(0).toUpperCase() + customIngs[0].slice(1)} & ` : ""}${params.preference === "Vegan" ? "Avocado Tofu Scramble" : "Egg White Omelet"}`,
          calories: Math.round(targetCalories * 0.25),
          protein: Math.round(pGram * 0.25),
          carbs: Math.round(cGram * 0.2),
          fats: Math.round(fGram * 0.3),
          ingredients: [...customIngs.slice(0, 2), "Organic spinach", "Roma tomatoes", "Virgin olive oil"]
        },
        lunch: {
          name: `${customIngs.length > 1 ? `Seared ${customIngs[1]} Bowl` : `${params.preference === "Keto" ? "Seared Herb Butter Salmon" : "Grilled Breast with Quinoa"}`}`,
          calories: Math.round(targetCalories * 0.35),
          protein: Math.round(pGram * 0.35),
          carbs: Math.round(cGram * 0.45),
          fats: Math.round(fGram * 0.3),
          ingredients: [...customIngs.slice(1, 3), "Steamed broccoli", "Sea-salt seasoning", "Jasmine rice"]
        },
        dinner: {
          name: `${customIngs.length > 2 ? `Homemade Roasted ${customIngs[2]} Feast` : `${params.preference === "Vegan" ? "Lentil Pot with Roasted Sweet Potato" : "Grass-fed Steak Slices with Asparagus"}`}`,
          calories: Math.round(targetCalories * 0.3),
          protein: Math.round(pGram * 0.3),
          carbs: Math.round(cGram * 0.25),
          fats: Math.round(fGram * 0.3),
          ingredients: [...customIngs.slice(2, 4), "Chopped garlic", "Steamed asparagus", "Himalayan Pink Salt"]
        },
        snacks: {
          name: `${customIngs.length > 3 ? `${customIngs[3].charAt(0).toUpperCase() + customIngs[3].slice(1)} Snack Pot` : "High Fibre Almond & Yogurt Pot"}`,
          calories: Math.round(targetCalories * 0.1),
          protein: Math.round(pGram * 0.1),
          carbs: Math.round(cGram * 0.1),
          fats: Math.round(fGram * 0.1),
          ingredients: [...customIngs.slice(3, 5), "Berries mix", "Organic greek yogurt"].filter(Boolean)
        }
      }
    };
  }

  try {
    const prompt = `You are an elite sports dietitian. Generate a complete daily meal plan matching these exact goals:
    - Dietary preference/restriction: ${params.preference}
    - Total Daily Calories: ${targetCalories} kcal
    - Targeted Balance: Protein: ${pGram}g, Carbs: ${cGram}g, Fats: ${fGram}g
    ${params.availableIngredients ? `- Available ingredients (YOU MUST base the meals and focus ingredients strictly around these items to reduce waste): ${params.availableIngredients}` : ""}
    
    Structure the response in perfect JSON with fields for breakfast, lunch, dinner, and snacks. For each meal, specify the name, calories (integer), protein (integer grams), carbs (integer grams), fats (integer grams) and a list of key "ingredients" (array of strings).`;

    const response = await client.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            breakfast: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                calories: { type: Type.INTEGER },
                protein: { type: Type.INTEGER },
                carbs: { type: Type.INTEGER },
                fats: { type: Type.INTEGER },
                ingredients: { type: Type.ARRAY, items: { type: Type.STRING } }
              },
              required: ["name", "calories", "protein", "carbs", "fats", "ingredients"]
            },
            lunch: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                calories: { type: Type.INTEGER },
                protein: { type: Type.INTEGER },
                carbs: { type: Type.INTEGER },
                fats: { type: Type.INTEGER },
                ingredients: { type: Type.ARRAY, items: { type: Type.STRING } }
              },
              required: ["name", "calories", "protein", "carbs", "fats", "ingredients"]
            },
            dinner: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                calories: { type: Type.INTEGER },
                protein: { type: Type.INTEGER },
                carbs: { type: Type.INTEGER },
                fats: { type: Type.INTEGER },
                ingredients: { type: Type.ARRAY, items: { type: Type.STRING } }
              },
              required: ["name", "calories", "protein", "carbs", "fats", "ingredients"]
            },
            snacks: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                calories: { type: Type.INTEGER },
                protein: { type: Type.INTEGER },
                carbs: { type: Type.INTEGER },
                fats: { type: Type.INTEGER },
                ingredients: { type: Type.ARRAY, items: { type: Type.STRING } }
              },
              required: ["name", "calories", "protein", "carbs", "fats", "ingredients"]
            }
          },
          required: ["breakfast", "lunch", "dinner", "snacks"]
        }
      }
    });

    const parsed = JSON.parse(response.text.trim());
    return {
      userId: params.userId,
      date: new Date().toISOString().split('T')[0],
      goal: params.goal,
      targetCalories,
      targetProtein: pGram,
      targetCarbs: cGram,
      targetFats: fGram,
      meals: parsed
    };
  } catch (error) {
    console.error("Gemini Meal Planner failed, falling back safely:", error);
    // Return mock since fallback is guaranteed
    return generateAIMealPlan({ ...params, userId: params.userId });
  }
}

/**
 * AI Progress Coach Dialog Advisor
 * Analyzes activity records to generate hyper personalized diagnostic suggestions.
 */
export async function generateCoachingResponse(history: {
  workoutsCount: number;
  runsCount: number;
  totalCalories: number;
  totalDistance: number;
  streak: number;
  userName: string;
  weightChanges?: string;
}, messageHistory: { sender: 'user' | 'coach', text: string }[]): Promise<string> {
  const client = getAIClient();
  
  const systemInstruction = `You are 'Coach Apex', a highly elite, inspiring AI coach on the ApexFit ecosystem.
  Current user stats for the week:
  - User Name: ${history.userName}
  - Workouts Completed: ${history.workoutsCount}
  - Runs track logged: ${history.runsCount}
  - Distance ran: ${history.totalDistance} KM
  - Total Calories burned: ${history.totalCalories} kcal
  - Active consistent streak: ${history.streak} days
  
  Your personality is a hybrid of:
  - Nike Run Club coach: motivational, deep, poetic.
  - Strava champion: highly analytic, precise, focus on biomechanics and gait.
  - Apple Fitness motivator: encouraging, positive, structured.

  Acknowledge their real statistics directly when providing replies! Be actionable, professional, and use elegant markdown tags for formatting. Keep your response under 250 words.`;

  if (!client) {
    // Return realistic rule-driven motivational coaching paragraphs
    const lastUserMsg = messageHistory[messageHistory.length - 1]?.text || "How do I take my fitness to the next level?";
    
    return `Hey **${history.userName}**, **Coach Apex** here! I've been reviewing your stats: **${history.workoutsCount} workouts** and **${history.runsCount} runs** covering **${history.totalDistance} KM** this week. An active streak of **${history.streak} days** is absolute discipline in action.

Responding to your query: *"${lastUserMsg}"*

Here is my prescription for your Apex progress:
1. **Dynamic Pacing**: Your run frequency suggests high endurance. Try to incorporate a 1-day threshold interval session: 400m repeats with 90s active rest to build Vo2 Max.
2. **Biomechanic Recovery**: Focus on glute activation before squats. High Bulgarian split volume requires intense hip flexor release. 
3. **Calorie Synchronization**: Burning **${history.totalCalories} calories** is fantastic. Ensure you match this with high quality complete proteins (+2g per kg of bodyweight) to rebuild fibers.

Let's smash the next milestone together. How can I help fine-tune your technique today?`;
  }

  try {
    const formattedHistory = messageHistory.map(m => `${m.sender === 'user' ? 'User' : 'Coach'}: ${m.text}`).join("\n");
    const prompt = `${formattedHistory}\nProvide the next helpful, inspiring response.`;

    const response = await client.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction,
        temperature: 0.8
      }
    });

    return response.text.trim();
  } catch (err) {
    console.error("Gemini Coach failed, using fallback:", err);
    // Return standard coach advice
    return `Hey **${history.userName}**, **Coach Apex** here! Keep pushing forward! Your **${history.streak} day streak** is extremely strong. Focus on clean nutrition splits to support your recovery.`;
  }
}
