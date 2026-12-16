import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthPage } from "../../components/login/auth-shared";
import ChangePasswordForm from "../../components/login/change-password-form";
import { homeFor } from "../../lib/roles";
import { currentUser } from "../../lib/staff";

export const metadata = { title: "Change password · Lemmido" };

const BACK_LABEL: Record<string, string> = {
    "/admin": "Back to the admin portal",
    "/helper": "Back to the helper dashboard",
    "/dashboard": "Back to my dashboard",
};

export default function ChangePasswordPage() {
    return (
        <AuthPage>
            {/* Reading the session needs a Suspense boundary */}
            <Suspense>
                <SignedInForm/>
            </Suspense>
        </AuthPage>
    );
}

// Signed out: to the log in, coming back here after
async function SignedInForm() {
    const user = await currentUser();
    if (!user) redirect(`/login?callbackURL=${encodeURIComponent("/change-password")}`);
    const home = homeFor(user.role);
    return <ChangePasswordForm email={user.email} backHref={home} backLabel={BACK_LABEL[home] ?? "Back"}/>;
}
