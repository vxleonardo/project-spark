/**
 * Catálogo de permissões — espelho de `public.app_permission` (Fase 07).
 *
 * Este arquivo existe apenas para tipar a interface. A autorização real é
 * decidida no banco por `private.has_permission(acao, loja)`; nada aqui
 * concede acesso.
 */

export const APP_PERMISSIONS = [
  "store.view_basic",
  "store.update_profile",
  "store.manage_settings",
  "store.manage_hours",
  "store.manage_neighborhoods",
  "store.manage_payment_methods",

  "catalog.view",
  "catalog.create",
  "catalog.update",
  "catalog.archive",

  "orders.view_queue",
  "orders.view_customer_contact",
  "orders.accept",
  "orders.reject",
  "orders.start_preparation",
  "orders.mark_ready",
  "orders.cancel",

  "kitchen.view",
  "kitchen.start_preparation",
  "kitchen.mark_ready",

  "team.view",
  "team.invite",
  "team.change_role",
  "team.disable",

  "couriers.view",
  "couriers.create",
  "couriers.update",
  "couriers.assign",
  "couriers.reset_access",

  "courier.view_self",
  "courier.view_offered_deliveries",
  "courier.view_assigned_delivery",
  "courier.update_delivery_status",
  "courier.register_incident",

  "reports.view_operational",
  "subscription.view",

  "platform.stores.view",
  "platform.stores.create",
  "platform.stores.update",
  "platform.stores.suspend",
  "platform.stores.reactivate",
  "platform.plans.view",
  "platform.plans.manage",
  "platform.billing.view",
  "platform.billing.register_payment",
  "platform.audit.view",
  "platform.support.open_context",
] as const;

export type AppPermission = (typeof APP_PERMISSIONS)[number];

export const APP_ROLES = [
  "admin_plataforma",
  "proprietario",
  "gerente",
  "atendente",
  "cozinha",
  "entregador",
] as const;

export type AppRole = (typeof APP_ROLES)[number];

/**
 * Espelho de `private.permission_roles` (lotes 0008/0031) restrito às
 * permissões que orientam a interface da loja. A fonte de verdade em
 * tempo de execução é a RPC `get_my_store_permissions` (lote 0276);
 * este mapa é apenas o fallback de primeiro paint, derivado dos papéis
 * globais do contexto de autenticação, e é conferido contra o banco
 * pelo smoke do Lote D (melhoria/lote-d/smoke_lote_d.py).
 */
export const PERMISSION_ROLES: Partial<Record<AppPermission, readonly AppRole[]>> = {
  "store.view_basic": ["proprietario", "gerente", "atendente", "cozinha"],
  "store.update_profile": ["proprietario"],
  "store.manage_settings": ["proprietario", "gerente"],
  "store.manage_hours": ["proprietario", "gerente"],
  "store.manage_neighborhoods": ["proprietario", "gerente"],
  "store.manage_payment_methods": ["proprietario", "gerente"],
  "catalog.view": ["proprietario", "gerente", "atendente", "cozinha"],
  "orders.view_queue": ["proprietario", "gerente", "atendente"],
  "kitchen.view": ["proprietario", "gerente", "cozinha"],
  "couriers.view": ["proprietario", "gerente", "atendente"],
  "reports.view_operational": ["proprietario", "gerente"],
  "team.view": ["proprietario", "gerente"],
  "team.invite": ["proprietario"],
  "team.change_role": ["proprietario"],
  "team.disable": ["proprietario"],
  "subscription.view": ["proprietario"],
};

/** Permissões de loja derivadas de uma lista de papéis (fallback). */
export function permissionsForRoles(roles: readonly string[] | null | undefined): AppPermission[] {
  if (!roles?.length) return [];
  const roleSet = new Set(roles);
  return APP_PERMISSIONS.filter((permission) =>
    PERMISSION_ROLES[permission]?.some((role) => roleSet.has(role)),
  );
}

/** Gestor da loja = proprietario ou gerente (espelho de private.is_store_manager_user). */
export function isStoreManagerRole(roles: readonly string[] | null | undefined): boolean {
  return Boolean(roles?.some((role) => role === "proprietario" || role === "gerente"));
}

/** Uma permissão concedida ao próprio usuário. `store_id` nulo = ação global da plataforma. */
export interface GrantedPermission {
  permission: AppPermission;
  store_id: string | null;
}

/**
 * Verificação apenas para orientar a interface (esconder botão, ocultar menu).
 * Nunca use isto como barreira de segurança.
 */
export function uiCan(
  granted: readonly GrantedPermission[] | null | undefined,
  permission: AppPermission,
  storeId?: string | null,
): boolean {
  if (!granted) return false;
  return granted.some(
    (g) =>
      g.permission === permission &&
      (storeId === undefined || storeId === null
        ? g.store_id === null
        : g.store_id === storeId),
  );
}
