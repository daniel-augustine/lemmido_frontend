import { clientFields, cognitoCall, errorResponse, TOO_MANY } from "../../../../lib/cognito";

// POST /api/password/forgot  { email }
// Has Cognito email a password reset code. The email goes to Cognito as the
// username: the pool has it as a sign-in alias and resolves it (it must be verified,
// which it is for confirmed customers and for helpers an admin added).
// → 200 { sentTo } (the masked email, or null), or 4xx { error } to show.
// The code is then used with POST /api/password/reset.

// Sent when the email isn't registered (if the pool reveals that): answered as if a code
// went out, so this page can't be used to find out who has an account
const NO_SUCH_ACCOUNT = "UserNotFoundException";

const KNOWN_ERRORS = {
    // A helper who hasn't used their invite yet: their login still has the temporary
    // password, which Cognito won't reset
    NotAuthorizedException: {
        status: 409,
        message: "This account hasn't been set up yet. Log in with the temporary password from your invite email, or ask your Lemmido admin to send a new invite.",
    },
    // No verified email to send the code to (e.g. a sign-up that was never confirmed)
    InvalidParameterException: {
        status: 409,
        message: "We can't send a reset code to this account because its email was never confirmed. Please sign up again or contact us.",
    },
    CodeDeliveryFailureException: { status: 502, message: "We couldn't send the code. Please try again." },
    TooManyRequestsException: TOO_MANY,
    LimitExceededException: TOO_MANY,
};

export async function POST(request: Request) {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    if (!email) return Response.json({ error: "Enter your email." }, { status: 400 });

    const { result, error } = await cognitoCall<{ CodeDeliveryDetails?: { Destination?: string } }>("ForgotPassword", {
        ...clientFields(email),
        Username: email,
    });
    if (error?.__type?.endsWith(NO_SUCH_ACCOUNT)) return Response.json({ sentTo: null });
    if (error) return errorResponse("password-forgot", error, KNOWN_ERRORS);
    return Response.json({ sentTo: result.CodeDeliveryDetails?.Destination ?? null });
}
