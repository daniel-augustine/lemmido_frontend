// Paying for a booking with Razorpay's checkout. The backend decides the amount and
// whether the booking is paid (lemmido_backend apps/api/src/routes/payments.ts).

const CHECKOUT_URL = "https://checkout.razorpay.com/v1/checkout.js";

type CheckoutResponse = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string };

type CheckoutOptions = {
    key: string;
    order_id: string;
    amount: number;
    currency: string;
    name: string;
    description: string;
    prefill: { name?: string; email?: string };
    theme: { color: string };
    handler: (response: CheckoutResponse) => void;
    modal: { ondismiss: () => void };
};

declare global {
    interface Window {
        Razorpay?: new (options: CheckoutOptions) => { open: () => void };
    }
}

function loadCheckout() {
    return new Promise<NonNullable<Window["Razorpay"]>>((resolve, reject) => {
        if (window.Razorpay) return resolve(window.Razorpay);
        const fail = () => reject(new Error("Couldn't open the payment page. Please check your connection and try again."));
        const script = document.createElement("script");
        script.src = CHECKOUT_URL;
        script.onload = () => (window.Razorpay ? resolve(window.Razorpay) : fail());
        script.onerror = fail;
        document.head.append(script);
    });
}

async function post(path: string, body: unknown) {
    // A fresh token each time: the customer may spend a while in the checkout
    const tokenRes = await fetch("/api/rt-token");
    if (!tokenRes.ok) throw new Error(tokenRes.status === 401 ? "Please sign in to pay." : "Couldn't check you're signed in. Please try again.");
    const { token }: { token: string } = await tokenRes.json();
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
    });
    return { res, data: await res.json().catch(() => ({})) };
}

// "processing": the customer has paid, but the booking isn't confirmed yet. The backend
// finishes it when Razorpay tells it about the payment.
export async function payForBooking(
    bookingId: string,
    customer: { name?: string; email?: string },
): Promise<"confirmed" | "processing" | "closed"> {
    const [Razorpay, { res, data: order }] = await Promise.all([loadCheckout(), post("/payments/orders", { bookingId })]);
    if (!res.ok) throw new Error(order.error ?? "Couldn't start the payment. Please try again.");

    const paid = await new Promise<CheckoutResponse | null>((resolve) => {
        new Razorpay({
            key: order.keyId,
            order_id: order.orderId,
            amount: order.amount,
            currency: order.currency,
            name: "Lemmido",
            description: `Booking ${bookingId.replace(/^bk_/, "").slice(0, 8).toUpperCase()}`,
            prefill: customer,
            theme: { color: "#872e7c" },
            handler: resolve,
            modal: { ondismiss: () => resolve(null) },
        }).open();
    });
    if (!paid) return "closed";

    const confirmation = await post("/payments/confirm", {
        bookingId,
        orderId: paid.razorpay_order_id,
        paymentId: paid.razorpay_payment_id,
        signature: paid.razorpay_signature,
    }).catch(() => null);
    if (confirmation?.data.confirmed) return "confirmed";
    if (confirmation?.res.status === 409) {
        throw new Error(`${confirmation.data.error} Any money taken will be refunded.`);
    }
    return "processing";
}
