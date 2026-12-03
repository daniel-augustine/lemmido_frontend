import { Suspense } from "react";
import { AuthPage } from "../../components/login/auth-shared";
import SignupForm from "../../components/login/signup-form";

export const metadata = { title: "Sign up · Lemmido" };

export default function SignupPage() {
    return (
        <AuthPage>
            {/* SignupForm reads ?callbackURL=, which needs a Suspense boundary */}
            <Suspense>
                <SignupForm/>
            </Suspense>
        </AuthPage>
    );
}
