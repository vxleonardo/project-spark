import { Link, createFileRoute } from "@tanstack/react-router";
import { Building2, Clock3, CreditCard, KeyRound, LifeBuoy, MapPin, Palette, Plug, Settings2, Star, Truck, UserRoundCog, Wallet } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useStorePermissions } from "@/store/permissions/store-permissions.queries";
import { useStoreScope } from "@/store-scope/StoreScopeProvider";

export const Route = createFileRoute("/app/loja/configuracoes/")({ component: SettingsHome });

const GROUPS = [
  {
    title: "Loja",
    description: "Informações que identificam seu negócio para clientes.",
    items: [
      { to: "/app/loja/configuracoes/dados", label: "Dados da loja", description: "Nome, contato, descrição e mensagens", icon: Building2 },
      { to: "/app/loja/configuracoes/endereco", label: "Endereço", description: "Local de retirada e origem das entregas", icon: MapPin },
      { to: "/app/loja/configuracoes/identidade", label: "Identidade", description: "Link público, logo, capa e cores", icon: Palette },
    ],
  },
  {
    title: "Operação",
    description: "Como e quando sua loja recebe pedidos.",
    items: [
      { to: "/app/loja/configuracoes/horarios", label: "Horários", description: "Dias e turnos de funcionamento", icon: Clock3 },
      { to: "/app/loja/configuracoes/atendimento", label: "Atendimento", description: "Pedido mínimo, preparo, abertura e alertas", icon: Settings2 },
    ],
  },
  {
    title: "Entrega e retirada",
    description: "Modalidades, cobertura, prazos e taxas da operação.",
    items: [
      { to: "/app/loja/configuracoes/atendimento", label: "Modalidades", description: "Ative entrega e retirada e ajuste o tempo de preparo", icon: Settings2 },
      { to: "/app/loja/configuracoes/bairros", label: "Cobertura e taxas", description: "Taxa fixa, por distância ou por bairro", icon: Truck },
      { to: "/app/loja/configuracoes/entregas", label: "Despacho e prova de entrega", description: "Despacho manual ou automático e código (PIN) na conclusão", icon: KeyRound },
    ],
  },
  {
    title: "Pagamentos",
    description: "Formas de pagamento aceitas nos pedidos da loja.",
    items: [
      { to: "/app/loja/configuracoes/pagamentos", label: "Pagamentos e recebimentos", description: "Pagamento online, Pix, dinheiro e maquininha", icon: CreditCard },
    ],
  },
  {
    title: "Integrações",
    description: "Canais externos que trazem pedidos para a sua loja.",
    items: [
      { to: "/app/loja/configuracoes/integracoes", label: "iFood", description: "Receba os pedidos do iFood na fila da loja", icon: Plug },
    ],
  },
  {
    title: "Conta e plano",
    description: "Assinatura, cobrança e administração da conta Comandiva.",
    items: [
      { to: "/app/loja/plano", label: "Conta e plano", description: "Plano atual, cobrança, renovação e histórico", icon: UserRoundCog },
    ],
  },
] as const;

/**
 * Centros do gestor (avaliações, financeiro e suporte) — as telas existem
 * e o servidor só autoriza proprietario/gerente; o hub é o ponto de
 * entrada delas (a navegação principal da loja é enxuta por decisão de
 * UX registrada no guardião check-merchant-ux).
 */
const MANAGER_GROUP = {
  title: "Relacionamento e suporte",
  description: "Avaliações dos clientes, dinheiro da loja e ajuda da plataforma.",
  items: [
    { to: "/app/loja/avaliacoes", label: "Avaliações", description: "Notas e comentários de quem comprou", icon: Star },
    { to: "/app/loja/financeiro", label: "Financeiro", description: "Recebíveis, taxas e repasses da loja", icon: Wallet },
    { to: "/app/loja/ajuda", label: "Ajuda e suporte", description: "Chamados e conversa com a plataforma", icon: LifeBuoy },
  ],
} as const;

function SettingsHome() {
  const { storeId } = useStoreScope();
  const permissions = useStorePermissions(storeId);
  const groups = permissions.data.isStoreManager ? [...GROUPS, MANAGER_GROUP] : GROUPS;
  return (
    <div className="space-y-7">
      {groups.map((group) => (
        <section key={group.title} className="space-y-3">
          <div>
            <h2 className="font-display text-xl font-black">{group.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{group.description}</p>
          </div>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={`${group.title}-${item.to}-${item.label}`} to={item.to as never} className="group block">
                  <Card className="h-full transition hover:border-brand/25 hover:bg-brand-soft/25">
                    <CardHeader className="pb-3">
                      <span className="mb-2 grid size-10 place-items-center rounded-xl bg-brand-soft text-brand"><Icon className="size-5" /></span>
                      <CardTitle className="text-base">{item.label}</CardTitle>
                      <CardDescription>{item.description}</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-0 text-sm font-semibold text-brand">Abrir →</CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
