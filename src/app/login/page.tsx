import { Suspense } from "react";
import { AuthPage } from "../../components/login/auth-shared";
import LoginForm from "../../components/login/login-form";

export const metadata = { title: "Log in · Lemmido" };

export default function LoginPage() {
    return (
        <AuthPage>
            {/* LoginForm reads ?callbackURL=, which needs a Suspense boundary */}
            <Suspense>
                <LoginForm/>
            </Suspense>
        </AuthPage>
    );
}
