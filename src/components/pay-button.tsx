"use client";

import { useEffect, useRef, useState } from "react";
import { authClient } from "../lib/auth-client";
import { payForBooking } from "../lib/payment";

type Props = {
    bookingId: string;
    label: string;
    className: string;
    errorClassName: string;
    // Open the checkout straight away; the button is then for trying again
    autoStart?: boolean;
    // The booking is confirmed
    onSettled: () => void;
    // Other things to do instead of paying; gone while a payment is under way
    children?: React.ReactNode;
};

// Opens Razorpay's checkout for a booking and waits until it's confirmed
export default function PayButton({ bookingId, label, className, errorClassName, autoStart = false, onSettled, children }: Props) {
    const { data: session } = authClient.useSession();
    const [state, setState] = useState<"ready" | "busy" | "processing">(autoStart ? "busy" : "ready");
    const [error, setError] = useState("");

    async function checkout() {
        try {
            const result = await payForBooking(bookingId, { name: session?.user.name, email: session?.user.email });
            if (result === "confirmed") onSettled();
            setState(result === "processing" ? "processing" : "ready");
        } catch (payError) {
            setError((payError as Error).message);
            setState("ready");
        }
    }

    function pay() {
        setError("");
        setState("busy");
        checkout();
    }

    // Once only: React runs effects twice in development
    const started = useRef(false);
    useEffect(() => {
        if (!autoStart || started.current) return;
        started.current = true;
        checkout();
    });

    // No button, so nobody pays twice while the first payment is being confirmed
    if (state === "processing") {
        return <p role="status">We&apos;re confirming your payment. It&apos;ll show in your dashboard in a few minutes.</p>;
    }
    return (
        <div>
            <div style={{ display: "inline-flex", flexWrap: "wrap", gap: 12 }}>
                <button type="button" className={className} onClick={pay} disabled={state === "busy"}>
                    {state === "busy" ? "Please wait…" : label}
                </button>
                {state === "ready" && children}
            </div>
            {error && <p role="alert" className={errorClassName}>{error}</p>}
        </div>
    );
}
