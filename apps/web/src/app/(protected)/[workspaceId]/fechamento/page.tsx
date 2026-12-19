"use client";

import { MonthClosing } from "@/components/closing/month-closing";
import { useWorkspaceContext } from "@/providers/app-providers";

export default function MonthClosingPage() {
  const { month } = useWorkspaceContext();
  // A chave descarta confirmação, motivo e avisos ao trocar de competência.
  return <MonthClosing key={month} />;
}
