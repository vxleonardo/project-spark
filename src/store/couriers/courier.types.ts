/**
 * Fase 18 e 19 — contratos da gestão e operação de entregadores.
 */

export type CourierVehicle = "moto" | "carro" | "nao_informado";

export interface DeliveryRouteEstimate {
  distanceMeters: number;
  durationSeconds: number;
  estimatedMinutes: number;
  provider?: string | null;
  mode?: string | null;
  isApproximate: boolean;
  quality: "approximate" | "provider_route";
  estimatedAt: string | null;
}

export type CourierAccountFilter = "ativo" | "inativo";
export type CourierPresenceFilter = "online" | "offline";
export type CourierAvailabilityFilter = "disponivel" | "ocupado";
export type CourierPresence = "online" | "offline" | "sem_sinal";

export type CourierAllowedAction =
  | "update"
  | "activate"
  | "deactivate"
  | "reset_access"
  | "assign";

export interface CourierAssignmentSummary {
  deliveryId: string;
  orderNumber: number | null;
  deliveryStatus: string;
  assignedAt?: string | null;
  route?: DeliveryRouteEstimate | null;
}

/** Lote F4 — modelo de pagamento do entregador definido pela loja. */
export type CourierPaymentModel = "por_entrega" | "diaria" | "salario";

export interface CourierListItem {
  courierId: string;
  displayName: string;
  phoneMasked: string | null;
  vehicle: CourierVehicle;
  isActive: boolean;
  canAcceptDeliveries: boolean;
  presenceStatus: "online" | "offline";
  lastSeenAt: string | null;
  /** Lote F1 — entregador pode acumular várias entregas simultâneas. */
  activeDeliveriesCount?: number;
  /** Lote F4 — modelo de pagamento vigente (configuração da loja). */
  paymentModel?: CourierPaymentModel;
  paymentAmountCents?: number;
  currentAssignment: CourierAssignmentSummary | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  allowedActions: CourierAllowedAction[];
}

export interface CourierListPayload {
  storeId: string;
  serverNow: string;
  couriers: CourierListItem[];
}

export interface CourierCounts {
  active: number;
  inactive: number;
  online: number;
  busy: number;
  unassignedDeliveries: number;
}

export interface CourierHistoryEntry {
  occurredAt: string;
  action: string;
  fields: unknown;
  reasonCode: string | null;
}

export interface CourierDetail {
  courierId: string;
  displayName: string;
  phone: string | null;
  vehicle: CourierVehicle;
  loginIdentifier: string | null;
  loginEnabled: boolean;
  requiresPasswordChange: boolean;
  isActive: boolean;
  canAcceptDeliveries: boolean;
  presenceStatus: "online" | "offline";
  lastSeenAt: string | null;
  /** Lote F1 — quantidade de entregas ativas simultâneas. */
  activeDeliveriesCount?: number;
  /** Lote F4 — modelo de pagamento vigente (configuração da loja). */
  paymentModel?: CourierPaymentModel;
  paymentAmountCents?: number;
  currentAssignment: CourierAssignmentSummary | null;
  createdAt: string;
  updatedAt: string;
  version: number;
  history: CourierHistoryEntry[];
  allowedActions: CourierAllowedAction[];
}

export type CourierEligibility = "eligible" | "confirm" | "blocked";

export interface EligibleCourier {
  courierId: string;
  displayName: string;
  vehicle: CourierVehicle;
  presenceStatus: "online" | "offline";
  lastSeenAt: string | null;
  canAcceptDeliveries: boolean;
  hasActiveDelivery: boolean;
  /** Lote F1 — entregas ativas simultâneas (informação, não bloqueio). */
  activeDeliveriesCount?: number;
  eligibility: CourierEligibility;
  blockingReason: string | null;
  version: number;
}

export interface DeliveryAssignmentHistoryEntry {
  occurredAt: string;
  kind: string;
  reasonCode: string | null;
  note: string | null;
  courierName: string | null;
  previousCourierName: string | null;
  version: number | null;
}

export interface DeliveryAssignment {
  applicable: boolean;
  orderStatus?: string;
  orderVersion?: number;
  canAssign?: boolean;
  canCancel?: boolean;
  postReturnPending?: boolean;
  delivery?: {
    deliveryId: string;
    status: string;
    version: number;
    assignedAt: string | null;
    route?: DeliveryRouteEstimate | null;
    returnStartedAt?: string | null;
    returnedToStoreAt?: string | null;
    returnReasonCode?: string | null;
    returnNote?: string | null;
    /** Lote F2 — desfecho da prova de entrega (PIN ou escape registrado). */
    proof?: {
      mode: DeliveryProofMode;
      outcome: DeliveryProofOutcome | null;
      escapeReason: string | null;
      verifiedAt: string | null;
      escapeAt: string | null;
    };
    courier: {
      courierId: string;
      displayName: string;
      vehicle: CourierVehicle;
      presenceStatus: "online" | "offline";
      isActive: boolean;
    } | null;
    history: DeliveryAssignmentHistoryEntry[];
  } | null;
}

export interface StoreDeliveryOccurrence {
  occurrenceId: string;
  code: string;
  note: string | null;
  requiresStoreAttention: boolean;
  courierName: string | null;
  createdAt: string;
  resolvedAt: string | null;
  version: number;
}

export interface CourierCreationResult {
  courierId: string;
  created: boolean;
  /** true quando a resposta é a recuperação idempotente de uma criação já concluída (issue #2): a senha temporária retornada é uma nova credencial emitida na recuperação. */
  recovered?: boolean;
  loginIdentifier: string;
  temporaryPassword: string | null;
}

export interface CourierCreateInput {
  storeId: string | null;
  fullName: string;
  phone: string;
  loginIdentifier: string;
  vehicle: Exclude<CourierVehicle, "nao_informado">;
  canAcceptDeliveries: boolean;
  isActive: boolean;
  idempotencyKey: string;
}

export type DeliveryStatus =
  | "atribuida"
  | "aceita"
  | "coletada"
  | "em_rota"
  | "retornando_loja"
  | "devolvida_loja"
  | "concluida"
  | "cancelada"
  | "pendente";

export type CourierOperationalAllowedAction =
  | "accept"
  | "decline"
  | "confirm_arrival"
  | "confirm_pickup"
  | "start_delivery"
  | "complete_delivery"
  | "start_return_to_store"
  | "complete_return_to_store"
  | "report_occurrence";

export type DeliveryReturnReason =
  | "customer_not_found"
  | "incorrect_address"
  | "customer_refused"
  | "payment_problem"
  | "unsafe_location"
  | "other";

export interface DeliveryOccurrence {
  occurrenceId: string;
  code: string;
  note: string | null;
  requiresStoreAttention: boolean;
  resolvedAt: string | null;
  createdAt: string;
  version: number;
}

export interface DeliveryPickupInfo {
  storeName: string;
  address: string;
  phone: string;
}

export interface DeliveryCustomerInfo {
  firstName: string;
  phone: string;
  neighborhood: string | null;
  street: string | null;
  number: string | null;
  complement: string | null;
  reference: string | null;
  notes: string | null;
}

export interface DeliveryPaymentInfo {
  method: string;
  kind: string;
  needsChange: boolean;
  changeFor: number | null;
  orderAmount: number;
  instructions: string | null;
}

/** Lote F2 — prova de entrega por PIN (a loja decide se exige). */
export type DeliveryProofMode = "none" | "pin";
export type DeliveryProofOutcome = "pin" | "escape";
export type DeliveryProofEscapeReason =
  | "cliente_sem_codigo"
  | "cliente_ausente"
  | "sem_sinal"
  | "outro";

export interface DeliveryProjection {
  deliveryId: string;
  reduced: boolean;
  status: DeliveryStatus;
  version: number;
  /** Lote F2 — modo de prova congelado no início da rota e desfecho. */
  proofMode?: DeliveryProofMode;
  proofOutcome?: DeliveryProofOutcome | null;
  proofEscapeReason?: string | null;
  assignedAt: string | null;
  orderNumber: number;
  storeName?: string;
  neighborhood?: string | null;
  vehicle?: CourierVehicle;
  route?: DeliveryRouteEstimate | null;
  allowedActions: CourierOperationalAllowedAction[];
  orderId?: string;
  orderStatus?: string;
  orderVersion?: number;
  acceptanceRequired?: boolean;
  acceptedAt?: string | null;
  arrivedAtStoreAt?: string | null;
  pickedUpAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  returnStartedAt?: string | null;
  returnedToStoreAt?: string | null;
  returnReasonCode?: DeliveryReturnReason | null;
  returnNote?: string | null;
  pickup?: DeliveryPickupInfo;
  customer?: DeliveryCustomerInfo;
  payment?: DeliveryPaymentInfo;
  occurrences?: DeliveryOccurrence[];
  requiresStoreAttention?: boolean;
}

export interface CourierOperationalContext {
  courierId: string;
  displayName: string;
  vehicle: CourierVehicle;
  storeName: string;
  storePublicAddress: string;
  storePhone: string;
  accountStatus: "ativo" | "inativo";
  canAcceptDeliveries: boolean;
  acceptanceRequired: boolean;
  onlineIntent: boolean;
  presenceStatus: CourierPresence;
  lastSeenAt: string | null;
  pendingAssignment: DeliveryProjection | null;
  activeDelivery: DeliveryProjection | null;
  /** Lote F1 — listas completas (os campos singulares são o 1º de cada). */
  pendingAssignments?: DeliveryProjection[];
  activeDeliveries?: DeliveryProjection[];
  serverNow: string;
  version: number;
}

/** Lote F2 — configurações de entrega da loja (prova por PIN). */
export interface StoreDeliveryProofSettings {
  storeId: string;
  deliveryProofMode: DeliveryProofMode;
  canManage: boolean;
}

/** Lote F3 — configurações de despacho da loja (manual × automático). */
export interface StoreDispatchSettings {
  storeId: string;
  dispatchMode: "manual" | "automatico";
  smartReady: boolean;
  provider: string | null;
  storeGeocoded: boolean;
  canManage: boolean;
}

/** Lote F2 — resultado da tentativa de conclusão com PIN. */
export interface DeliveryProofResult {
  ok: boolean;
  error?: string;
  attemptsRemaining?: number;
  retryAfterSeconds?: number;
  deliveryId?: string;
  status?: string;
  version?: number;
}

/** Lote F4 — ganhos do entregador no período, conforme o modelo da loja. */
export interface CourierEarnings {
  storeId: string;
  courierId: string;
  storeName: string;
  model: CourierPaymentModel;
  amountCents: number;
  period: { from: string; to: string };
  deliveriesCompleted: number;
  activeDays: number;
  totalCents: number;
  days: { date: string; deliveries: number }[];
  months: { month: string; daysInMonth: number; coveredDays: number; amountCents: number }[];
}

export interface CourierPresenceResult {
  courierId: string;
  onlineIntent: boolean;
  presenceStatus: CourierPresence;
  lastSeenAt: string;
  hasActiveDelivery: boolean;
  version: number;
}

export interface DeliveryActionResult {
  ok: boolean;
  deliveryId: string;
  status?: string;
  version: number;
  occurrenceId?: string;
  released?: boolean;
}
