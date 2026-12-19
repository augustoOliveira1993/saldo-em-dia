import { connection } from "next/server";
import { OnboardingFlow } from "@/components/layout/onboarding-flow";

export default async function OnboardingPage() {
  // A página mostra o mês atual, que não pode ficar congelado na data do build.
  await connection();
  return <OnboardingFlow />;
}
