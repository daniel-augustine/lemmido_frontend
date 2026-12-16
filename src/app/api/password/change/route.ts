import { auth } from "../../../../lib/auth";
import { cognitoCall, errorResponse, passwordSignIn, TOO_MANY } from "../../../../lib/cognito";

// POST /api/password/change  { currentPassword, newPassword }  (signed in)
// Changes the signed-in person's Cognito password. Cognito's ChangePassword needs an
// access token, which we don't keep, so the current password is checked by signing in
// with it (which also proves it's them) and the fresh token from that is used.
// → 200 {}, or 4xx { error } to show. Their session here stays as it is.

const WRONG_CURRENT = { status: 400, message: "Your current password isn't right." };

const SIGN_IN_ERRORS = {
    NotAuthorizedException: WRONG_CURRENT,
    UserNotFoundException: WRONG_CURRENT,
    PasswordResetRequiredException: { status: 403, message: "You need to reset your password instead. Log out and use “Forgot your password?”." },
    TooManyRequestsException: TOO_MANY,
    LimitExceededException: TOO_MANY,
};

const CHANGE_ERRORS = {
    // The password rules live in the user pool, so Cognito's own wording is shown
    InvalidPasswordException: { status: 400 },
    InvalidParameterException: { status: 400 },
    NotAuthorizedException: WRONG_CURRENT,
    TooManyRequestsException: TOO_MANY,
    LimitExceededException: TOO_MANY,
};

export async function POST(request: Request) {
    const session = await auth.api.getSession({ headers: request.headers }).catch(() => null);
    const email = session?.user.email;
    if (!email) return Response.json({ error: "You've been logged out. Please log in again." }, { status: 401 });

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";
    if (!currentPassword) return Response.json({ error: "Enter your current password." }, { status: 400 });
    if (!newPassword) return Response.json({ error: "Enter a new password." }, { status: 400 });
    if (newPassword === currentPassword) {
        return Response.json({ error: "Your new password must be different from the current one." }, { status: 400 });
    }

    // The pool has the email as a sign-in alias, as on the log in page
    const signIn = await passwordSignIn(email, currentPassword);
    if (signIn.error) return errorResponse("password-change", signIn.error, SIGN_IN_ERRORS);
    const accessToken = signIn.result.AuthenticationResult?.AccessToken;
    if (!accessToken) {
        console.error("[password-change] Cognito asked for a challenge instead:", signIn.result.ChallengeName);
        return Response.json({ error: "Your account needs an extra step before its password can be changed. Please contact us." }, { status: 403 });
    }

    const { error } = await cognitoCall("ChangePassword", {
        AccessToken: accessToken,
        PreviousPassword: currentPassword,
        ProposedPassword: newPassword,
    });
    if (error) return errorResponse("password-change", error, CHANGE_ERRORS);
    return Response.json({});
}
