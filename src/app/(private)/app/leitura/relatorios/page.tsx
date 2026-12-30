import { redirect } from "next/navigation";
import { ROUTES } from "@/config/routes";

export default function RelatoriosPage() {
  redirect(ROUTES.leitura.relatoriosPainel);
}
