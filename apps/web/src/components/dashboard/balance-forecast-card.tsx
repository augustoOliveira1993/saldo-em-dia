"use client";

import type { MonthForecast } from "@saldo/contracts";
import { BalanceStepChart, shortDate } from "@/components/charts/balance-step-chart";
import { Card } from "@/components/ui/card";
import { competenceEnd, formatMoney } from "@/lib/utils";

export function BalanceForecastCard({ forecast }: { forecast: MonthForecast }) {
  const { balance, lowestBalance, today, overdue } = forecast;
  const last = balance.at(-1);
  if (!lowestBalance || !last) return null;
  const endDate = competenceEnd(forecast.competence);
  const negative = lowestBalance.balance.startsWith("-");
  const when = lowestBalance.date === today ? "hoje" : `em ${shortDate(lowestBalance.date)}`;

  return (
    <Card className="overflow-hidden">
      <div className="p-4 sm:px-5">
        <h2 className="text-base font-semibold">Saldo até o fim do mês</h2>
        <p className="mt-0.5 text-sm leading-6 text-muted-foreground">
          {balance.length === 1 ? (
            <>Sem valores em aberto, o saldo deve continuar em {formatMoney(last.balance)}.</>
          ) : (
            <>
              {negative ? "O saldo fica negativo: " : "O ponto mais baixo é "}
              <strong className={negative ? "text-destructive" : "text-foreground"}>
                {formatMoney(lowestBalance.balance)} {when}
              </strong>
              .{overdue.count > 0 ? " A conta supõe que os atrasados sejam resolvidos já." : ""}
            </>
          )}
        </p>
      </div>
      {balance.length > 1 ? (
        <>
          <BalanceStepChart
            projected={balance}
            endDate={endDate}
            today={today}
            highlight={lowestBalance}
            label={`Saldo previsto de ${shortDate(balance[0]!.date)} a ${shortDate(endDate)}. Menor valor: ${formatMoney(lowestBalance.balance)} em ${shortDate(lowestBalance.date)}. Valor final: ${formatMoney(last.balance)}.`}
            className="mx-3 mb-3 sm:mx-4"
          />
          <details className="border-t px-4 sm:px-5">
            <summary className="flex min-h-11 cursor-pointer items-center rounded-md text-sm font-medium text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              Ver valores por data
            </summary>
            <table className="mb-4 w-full text-sm">
              <thead className="sr-only">
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Saldo previsto</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {balance.map((point, index) => (
                  <tr key={index}>
                    <th scope="row" className="py-2 text-left font-normal text-muted-foreground">
                      {index === 0
                        ? `Disponível em ${shortDate(point.date)}`
                        : shortDate(point.date)}
                    </th>
                    <td className="py-2 text-right font-medium">{formatMoney(point.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      ) : null}
    </Card>
  );
}
