import { createServerFn } from "@tanstack/react-start";
import { signupGuidanceSchema } from "./signup-guidance";

export const reviewSignupDetails = createServerFn({ method: "POST" })
  .inputValidator((input) => signupGuidanceSchema.parse(input))
  .handler(async ({ data }) => {
    const { streamResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
    let text = "";
    try {
      const stream = await streamResponse({
        model: "openai/gpt-6-astra",
        store: false,
        max_output_tokens: 1200,
        reasoning: { effort: "low" },
        instructions: "You help students complete Study Radar signup. You receive only boolean validation flags, never actual details. In under 100 words, give kind, specific corrections for flagged issues. Name is a display name: do not demand legal names or infer identity. Never invent an email, name, or password. Terms must be freely accepted only after reading them. If no issues, say the checked fields look ready, but this does not verify the email or create an account. Do not mention password strength; passwords are not reviewed. Plain English text only.",
        input: JSON.stringify(data),
      });
      let completed = false;
      for await (const event of stream) {
        if (event.type === "response.output_text.delta") text += event.delta;
        if (event.type === "response.completed") completed = true;
      }
      if (!completed || !text.trim()) return { text: "", error: "The AI check could not finish. You can still create your account normally." };
      return { text: text.trim(), error: null };
    } catch (error) {
      const blocked = error instanceof GatewayError && (error.code === "payment_required" || error.code === "permission_denied");
      return { text, error: blocked ? "AI checking is currently unavailable. Account creation is still available." : "The AI check could not finish. Your details have not been changed; you can continue without it." };
    }
  });