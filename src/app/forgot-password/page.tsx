import { Suspense } from "react";
import { AuthPage } from "../../components/login/auth-shared";
import ForgotPasswordForm from "../../components/login/forgot-password-form";

export const metadata = { title: "Forgot password · Lemmido" };

export default function ForgotPasswordPage() {
    return (
        <AuthPage>
            {/* ForgotPasswordForm reads ?portal=, ?email= and ?callbackURL=, which needs a Suspense boundary */}
            <Suspense>
                <ForgotPasswordForm/>
            </Suspense>
        </AuthPage>
    );
}
