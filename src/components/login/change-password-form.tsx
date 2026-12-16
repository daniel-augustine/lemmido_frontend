"use client";

import { useState } from "react";
import Link from "next/link";
import { AuthCard, Field, postJson } from "./auth-shared";
import styles from "./auth.module.css";

// Change password for whoever is signed in (customer, helper or admin): the current
// one, then the new one twice. `backHref` is where "Back" goes, e.g. their dashboard.
export default function ChangePasswordForm({ email, backHref, backLabel }: { email: string; backHref: string; backLabel: string }) {
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(false);

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const newPassword = String(data.get("newPassword") ?? "");
        if (newPassword !== String(data.get("confirmPassword") ?? "")) {
            setError("The two new passwords don't match.");
            return;
        }
        setError(null);
        setBusy(true);
        const result = await postJson("/api/password/change", {
            currentPassword: String(data.get("currentPassword") ?? ""),
            newPassword,
        });
        setBusy(false);
        if (result.error) setError(result.error);
        else setDone(true);
    }

    if (done) {
        return (
            <AuthCard title="Password Changed" lead="Your new password is saved. Use it the next time you log in.">
                <Link href={backHref} className={`${styles.submit} ${styles.submitLink}`}>{backLabel}</Link>
            </AuthCard>
        );
    }

    return (
        <AuthCard title="Change Password" lead={`For ${email}`}>
            <form className={styles.form} onSubmit={handleSubmit}>
                {/* Lets password managers update the saved password for this email */}
                <input type="hidden" name="email" autoComplete="username" value={email}/>
                <Field label="Current Password" name="currentPassword" type="password" autoComplete="current-password" placeholder="Enter your current password" autoFocus/>
                <Field label="New Password" name="newPassword" type="password" autoComplete="new-password" placeholder="Choose a new password"/>
                <Field label="Confirm New Password" name="confirmPassword" type="password" autoComplete="new-password" placeholder="Type it again"/>
                {error && <p role="alert" className={styles.error}>{error}</p>}
                <button type="submit" className={styles.submit} disabled={busy}>
                    {busy ? "Saving…" : "Change Password"}
                </button>
            </form>
            <p className={styles.switch}>
                Forgot your current password?
                <Link href={`/forgot-password?${new URLSearchParams({ email })}`}>Reset it</Link>
            </p>
            <p className={styles.switch}>
                <Link href={backHref}>{backLabel}</Link>
            </p>
        </AuthCard>
    );
}
