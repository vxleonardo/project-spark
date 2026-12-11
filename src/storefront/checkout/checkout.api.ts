/**
 * Acesso do navegador ao checkout público.
 * As leituras e a criação do pedido usam diretamente o Edge do Supabase externo;
 * o Stripe já possui Edge próprio no mesmo projeto, chamado pelo cliente
 * Supabase configurado (`functions.invoke`) — nunca por URL montada à mão,
 * para o checkout acompanhar a configuração pública do restante do storefront.
 */
import { supabase } from "@/integrations/supabase/client";
import { clearCart } from "@/storefront/cart/cart.storage";
import { paymentMethodsForBrowser, submitOrderForBrowser } from "@/storefront/public-commerce";
import { rotateIdempotencyKey, saveReceipt } from "./checkout.storage";
import type { CheckoutSubmitResult, PublicOrderReceipt, PublicPaymentMethod } from "./checkout.types";

const TIMEOUT_MS = 20_000;
const STRIPE_ORDER_CHECKOUT_FUNCTION = "comandiva-stripe-order-checkout";

export class CheckoutError extends Error {
  constructor(public readonly code: string) {
    super(code);
  }
}

/**
 * O pedido JÁ foi criado no servidor, mas a abertura do pagamento online
 * falhou. Nunca é uma falha do pedido: a tela deve dizer que o pedido existe,
 * que o pagamento ficou pendente e oferecer tentar o pagamento de novo —
 * sem criar outro pedido.
 */
export class OrderCreatedPaymentPendingError extends CheckoutError {
  constructor(
    public readonly order: PublicOrderReceipt,
    public readonly paymentLabel: string,
  ) {
    super("payment_pending");
  }
}

async function withTimeout<T>(run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new CheckoutError("failed"));
    }, TIMEOUT_MS);
  });
  try {
    return await Promise.race([run(controller.signal), timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function normalizeCommerceError(error: unknown): CheckoutError {
  if (error instanceof CheckoutError) return error;
  if (error instanceof Error && error.message === "rate_limited") {
    return new CheckoutError("rate_limited");
  }
  return new CheckoutError("failed");
}

export async function fetchPaymentMethods(
  slug: string,
  fulfillmentType: "entrega" | "retirada",
): Promise<PublicPaymentMethod[]> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new CheckoutError("offline");
  }
  return withTimeout(async () => {
    try {
      return await paymentMethodsForBrowser({ slug, fulfillmentType });
    } catch (error) {
      throw normalizeCommerceError(error);
    }
  });
}

export type SubmitOrderBody = {
  idempotencyKey: string;
  customer: { firstName: string; phone: string };
  fulfillment: {
    type: "entrega" | "retirada";
    deliveryAreaId: string | null;
    configurationVersion: string | null;
  };
  address: {
    street: string;
    number: string | null;
    hasNoNumber: boolean;
    complement: string | null;
    reference: string | null;
    label: string | null;
    latitude?: number | null;
    longitude?: number | null;
    accuracyMeters?: number | null;
  } | null;
  payment: { methodId: string; changeFor: number | null };
  notes: string | null;
  lines: {
    lineId: string;
    product_id: string;
    variant_id: string | null;
    quantity: number;
    notes: string | null;
    selections: { option_group_id: string; option_item_id: string; quantity: number }[];
  }[];
};

export async function postOrder(slug: string, body: SubmitOrderBody): Promise<CheckoutSubmitResult> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new CheckoutError("offline");
  }

  return withTimeout(async () => {
    let payload: CheckoutSubmitResult;
    try {
      payload = await submitOrderForBrowser({ slug, body });
    } catch (error) {
      throw normalizeCommerceError(error);
    }

    if (!payload || typeof payload !== "object" || !("ok" in payload)) {
      throw new CheckoutError("failed");
    }

    if (payload.ok && typeof window !== "undefined") {
      const methods = await fetchPaymentMethods(slug, body.fulfillment.type).catch(() => []);
      const selected = methods.find((method) => method.id === body.payment.methodId);
      const online = selected?.kind === "stripe_online" || selected?.processingMode === "online";

      if (online && selected) {
        // O pedido já existe: recibo, idempotência e carrinho são resolvidos
        // ANTES de abrir o pagamento. Se o pagamento falhar, nada se perde.
        saveReceipt(slug, {
          schemaVersion: 1,
          slug,
          order: payload.order,
          fulfillmentType: body.fulfillment.type,
          paymentLabel: selected.displayName,
          paymentInstructions: selected.publicInstructions,
          paymentKind: selected.kind,
          paymentProcessingMode: selected.processingMode,
          createdAt: new Date().toISOString(),
        });
        rotateIdempotencyKey(slug);
        clearCart(slug);

        let stripe: { checkoutUrl: string };
        try {
          stripe = await createStripeOrderCheckout({
            slug,
            orderId: payload.order.id,
            trackingToken: payload.order.trackingToken,
          });
        } catch {
          throw new OrderCreatedPaymentPendingError(payload.order, selected.displayName);
        }
        window.location.assign(stripe.checkoutUrl);
        await new Promise<never>(() => undefined);
      }
    }

    return payload;
  });
}

type StripeEdgePayload = {
  ok?: boolean;
  checkoutUrl?: string;
  payment?: StripeOrderPaymentStatus;
  error?: string;
};

/** Chama a Edge do Stripe pelo cliente Supabase configurado (sem URL literal). */
async function invokeStripeOrderCheckout(
  payload: Record<string, unknown>,
  signal: AbortSignal,
  fallbackCode: string,
): Promise<StripeEdgePayload> {
  const { data, error } = await supabase.functions.invoke(STRIPE_ORDER_CHECKOUT_FUNCTION, {
    body: payload,
    signal,
  });
  if (error) {
    let code = fallbackCode;
    try {
      const context = (error as { context?: Response }).context;
      const body = context ? ((await context.clone().json().catch(() => null)) as { error?: string } | null) : null;
      if (body?.error) code = body.error;
    } catch {
      // Sem corpo legível: mantém o código genérico desta operação.
    }
    throw new CheckoutError(code);
  }
  const result = (data ?? null) as StripeEdgePayload | null;
  if (!result?.ok) throw new CheckoutError(result?.error ?? fallbackCode);
  return result;
}

export async function createStripeOrderCheckout(input: {
  slug: string;
  orderId: string;
  trackingToken: string;
}): Promise<{ checkoutUrl: string }> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new CheckoutError("offline");
  }
  return withTimeout(async (signal) => {
    const payload = await invokeStripeOrderCheckout(
      { action: "create_checkout", ...input },
      signal,
      "stripe_checkout_failed",
    );
    if (!payload.checkoutUrl) throw new CheckoutError("stripe_checkout_failed");
    return { checkoutUrl: payload.checkoutUrl };
  });
}

export type StripeOrderPaymentStatus = {
  configured: boolean;
  status: string;
  amount_cents?: number;
  currency?: string;
  updated_at?: string;
};

export async function fetchStripeOrderPaymentStatus(input: {
  orderId: string;
  trackingToken: string;
}): Promise<StripeOrderPaymentStatus> {
  return withTimeout(async (signal) => {
    const payload = await invokeStripeOrderCheckout(
      { action: "status", ...input },
      signal,
      "stripe_status_failed",
    );
    if (!payload.payment) throw new CheckoutError("stripe_status_failed");
    return payload.payment;
  });
}
