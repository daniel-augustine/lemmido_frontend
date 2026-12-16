import { clientFields, cognitoCall, errorResponse, passwordSignIn, portalOnly, sessionResponse, TOO_MANY } from "../../../../lib/cognito";
import type { Portal } from "../../../../lib/roles";

// POST /api/password/reset  { email, code, newPassword, portal? }
// Sets a new password with the code from POST /api/password/forgot, then logs them in
// with it, exactly as /api/login does (and with `portal`, only that staff role gets in).
// → 200 with the session cookie, 200 { reset: true, loggedIn: false } when the password
//   changed but the log in didn't work (they log in by hand), or 4xx { error } to show.

const KNOWN_ERRORS = {
    CodeMismatchException: { status: 400, message: "That code isn't right. Please check the email and try again." },
    ExpiredCodeException: { status: 400, message: "That code has expired. Please ask for a new one." },
    // The password rules live in the user pool, so Cognito's own wording is shown
    InvalidPasswordException: { status: 400 },
    InvalidParameterException: { status: 400 },
    UserNotFoundException: { status: 400, message: "That code isn't right. Please check the email and try again." },
    NotAuthorizedException: { status: 409, message: "This password can't be reset right now. Please ask for a new code." },
    TooManyFailedAttemptsException: TOO_MANY,
    TooManyRequestsException: TOO_MANY,
    LimitExceededException: TOO_MANY,
};

export async function POST(request: Request) {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    const code = typeof body?.code === "string" ? body.code.replace(/\s/g, "") : "";
    const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";
    const portal = body?.portal === "admin" || body?.portal === "helper" ? (body.portal as Portal) : null;
    if (!email) return Response.json({ error: "Enter your email." }, { status: 400 });
    if (!code) return Response.json({ error: "Enter the code from the email." }, { status: 400 });
    if (!newPassword) return Response.json({ error: "Enter a new password." }, { status: 400 });

    const { error } = await cognitoCall("ConfirmForgotPassword", {
        ...clientFields(email),
        Username: email,
        ConfirmationCode: code,
        Password: newPassword,
    });
    if (error) return errorResponse("password-reset", error, KNOWN_ERRORS);

    // The password is changed; logging in is a convenience, so a failure here just
    // sends them to the log in page
    const signIn = await passwordSignIn(email, newPassword);
    const tokens = signIn.result?.AuthenticationResult;
    if (!tokens) {
        if (signIn.error) console.error("[password-reset] Log in after the reset failed:", signIn.error.__type, signIn.error.message);
        return Response.json({ reset: true, loggedIn: false });
    }
    const res = await sessionResponse(request, tokens);
    if (!res.ok) return Response.json({ reset: true, loggedIn: false });
    if (!portal) return res;
    const allowed = await portalOnly(res, portal);
    return allowed.ok ? allowed : Response.json({ reset: true, loggedIn: false });
}
