"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "../../lib/auth-client";
import type { Portal } from "../../lib/roles";
import { AuthCard, Field, postJson, safeCallback } from "./auth-shared";
import styles from "./auth.module.css";
import CodeInput from "./code-input";

// Forgot password, on our own pages instead of Cognito's hosted one: their email, then
// the code Cognito emails with a new password (twice), then straight in. With ?portal=
// (from the helper and admin log ins) only that staff role is logged in at the end, and
// the way back leads to that portal's log in.
export default function ForgotPasswordForm() {
    const router = useRouter();
    const params = useSearchParams();
    const asked = params.get("portal");
    const portal: Portal | undefined = asked === "admin" || asked === "helper" ? asked : undefined;
    const fallback = portal ? `/${portal}` : "/";
    const callbackParam = params.get("callbackURL");
    const callbackURL = portal && !callbackParam?.startsWith(fallback) ? fallback : safeCallback(callbackParam ?? fallback);
    const loginHref = portal ? `/${portal}/login` : `/login?callbackURL=${encodeURIComponent(callbackURL)}`;

    const [email, setEmail] = useState(params.get("email") ?? "");
    // Where the code went (masked), once it's been sent
    const [sentTo, setSentTo] = useState<string | null>(null);
    const [step, setStep] = useState<"email" | "code" | "done">("email");
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    async function sendCode(address: string) {
        const result = await postJson<{ sentTo: string | null }>("/api/password/forgot", { email: address });
        if (result.error) {
            setError(result.error);
            return false;
        }
        setSentTo(result.sentTo ?? address);
        return true;
    }

    async function handleEmail(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const typed = String(new FormData(event.currentTarget).get("email") ?? "").trim();
        setEmail(typed);
        setError(null);
        setBusy(true);
        if (await sendCode(typed)) setStep("code");
        setBusy(false);
    }

    async function handleReset(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const newPassword = String(data.get("newPassword") ?? "");
        if (newPassword !== String(data.get("confirmPassword") ?? "")) {
            setError("The two passwords don't match.");
            return;
        }
        setError(null);
        setNotice(null);
        setBusy(true);
        const result = await postJson<{ reset?: boolean; loggedIn?: boolean }>("/api/password/reset", {
            email,
            code: String(data.get("code") ?? ""),
            newPassword,
            portal,
        });
        if (result.error) {
            setError(result.error);
            setBusy(false);
            return;
        }
        // Changed, but they log in themselves
        if (result.loggedIn === false) {
            setStep("done");
            setBusy(false);
            return;
        }
        await authClient.getSession({ query: { disableCookieCache: true } });
        router.replace(callbackURL);
        router.refresh();
    }

    async function resend() {
        setError(null);
        setNotice(null);
        if (await sendCode(email)) setNotice("We've sent a new code. Use the newest one.");
    }

    if (step === "done") {
        return (
            <AuthCard title="Password Changed" lead="Your new password is saved. Log in with it to continue.">
                <Link href={loginHref} className={`${styles.submit} ${styles.submitLink}`}>
                    Go to Log In
                </Link>
            </AuthCard>
        );
    }

    if (step === "code") {
        return (
            <AuthCard
                title="Choose a New Password"
                lead={`If ${email} has a Lemmido account, we've emailed a code to ${sentTo ?? email}. Enter it with your new password.`}
            >
                <form className={styles.form} onSubmit={handleReset}>
                    {/* Lets password managers save the new password under their email */}
                    <input type="hidden" name="email" autoComplete="username" value={email}/>
                    <CodeInput label="Reset Code" name="code"/>
                    <Field label="New Password" name="newPassword" type="password" autoComplete="new-password" placeholder="Choose a password"/>
                    <Field label="Confirm New Password" name="confirmPassword" type="password" autoComplete="new-password" placeholder="Type it again"/>
                    {notice && <p role="status" className={styles.notice}>{notice}</p>}
                    {error && <p role="alert" className={styles.error}>{error}</p>}
                    <button type="submit" className={styles.submit} disabled={busy}>
                        {busy ? "Saving…" : "Set Password and Log In"}
                    </button>
                </form>
                <p className={styles.switch}>
                    Didn&apos;t get it?
                    <button type="button" className={styles.linkButton} onClick={resend}>Send a new code</button>
                </p>
                <p className={styles.switch}>
                    Wrong email?
                    <button type="button" className={styles.linkButton} onClick={() => { setStep("email"); setError(null); setNotice(null); }}>
                        Change it
                    </button>
                </p>
            </AuthCard>
        );
    }

    return (
        <AuthCard title="Forgot Your Password?" lead="Enter your email and we'll send you a code to choose a new one">
            <form className={styles.form} onSubmit={handleEmail}>
                <Field
                    label="Email Address"
                    name="email"
                    type="email"
                    autoComplete="username"
                    placeholder="name@example.com"
                    defaultValue={email}
                    autoFocus
                />
                {error && <p role="alert" className={styles.error}>{error}</p>}
                <button type="submit" className={styles.submit} disabled={busy}>
                    {busy ? "Sending…" : "Send Code"}
                </button>
            </form>
            <p className={styles.switch}>
                Remembered it?
                <Link href={loginHref}>Back to log in</Link>
            </p>
        </AuthCard>
    );
}
