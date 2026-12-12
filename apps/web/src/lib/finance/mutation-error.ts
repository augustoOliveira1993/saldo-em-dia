import { ApiClientError } from "@saldo/api-client";

export function financeMutationErrorMessage(error: unknown): string {
  if (error instanceof ApiClientError) {
    if (error.status === 403) {
      return "Seu perfil não pode alterar este espaço. Peça acesso de proprietário ou editor.";
    }
    if (error.status === 409) {
      return "Este registro mudou ou não pode receber essa ação agora. Atualize a lista e confira os dados antes de tentar novamente.";
    }
    if (error.status === 404) return "Este registro não está mais disponível neste espaço.";
    return error.message;
  }
  return error instanceof Error
    ? error.message
    : "Não foi possível concluir a alteração. Confira os dados e tente novamente.";
}
