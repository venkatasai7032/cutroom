/**
 * Razorpay Standard Checkout (client-side) for Cutroom Premium.
 *
 * Honest scope (static export, no server):
 * - The key id comes from NEXT_PUBLIC_RAZORPAY_KEY_ID (publishable by design).
 * - Standard one-time payments do not need a server-created order; the
 *   payment is authorized by Razorpay's hosted checkout page.
 * - Because there is no backend to verify signatures, the Premium unlock is
 *   applied locally on this device. It is a local entitlement, not a
 *   server-issued license — restore on another device with your payment id.
 */

export const RAZORPAY_KEY_ID = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? "";

export function razorpayConfigured(): boolean {
  return RAZORPAY_KEY_ID.trim().length > 0;
}

const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

type RazorpayInstance = {
  open: () => void;
};
type RazorpayOptions = {
  key: string;
  amount: number; // paise
  currency: "INR";
  name: string;
  description: string;
  handler: (response: { razorpay_payment_id: string }) => void;
  prefill?: { name?: string; email?: string };
  theme?: { color?: string };
  modal?: { ondismiss?: () => void };
};

let scriptPromise: Promise<void> | null = null;

function loadCheckout(): Promise<void> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Checkout is browser-only."));
  }
  const w = window as unknown as { Razorpay?: unknown };
  if (w.Razorpay) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = CHECKOUT_SRC;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("Could not load Razorpay checkout."));
      document.head.appendChild(s);
    });
  }
  return scriptPromise;
}

export async function openRazorpay(opts: {
  amountPaise: number;
  description: string;
  onSuccess: (paymentId: string) => void;
  onDismiss?: () => void;
}): Promise<void> {
  await loadCheckout();
  const Ctor = (
    window as unknown as {
      Razorpay: new (options: RazorpayOptions) => RazorpayInstance;
    }
  ).Razorpay;
  const rzp = new Ctor({
    key: RAZORPAY_KEY_ID,
    amount: opts.amountPaise,
    currency: "INR",
    name: "Cutroom Premium",
    description: opts.description,
    prefill: {},
    theme: { color: "#f59e0b" },
    handler: (response) => opts.onSuccess(response.razorpay_payment_id),
    modal: { ondismiss: opts.onDismiss },
  });
  rzp.open();
}
