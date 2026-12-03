import { errorResponse, passwordSignIn, sessionResponse, TOO_MANY } from "../../../lib/cognito";

// POST /api/login  { username, password }
// Signs in with Cognito's own username + password check (USER_AUTH with a password, no hosted
// page), then starts the better-auth session from the ID token Cognito returns,
// exactly as the hosted sign-in does: same user, account and session rows.
// → 200 with the session cookie, or 4xx { error } with a message to show.
//
// The Cognito app client needs ALLOW_USER_AUTH (it has it). The fields match the
// hosted login: a username, or an email when the pool allows email as an alias.
// Either is sent to Cognito as USERNAME, which resolves aliases itself.

// Cognito's own wording on the hosted page
const WRONG_DETAILS = "Incorrect username, email or password.";

const KNOWN_ERRORS = {
    NotAuthorizedException: { status: 401, message: WRONG_DETAILS },
    // Only sent when the pool reveals unknown users; same message, so it doesn't
    UserNotFoundException: { status: 401, message: WRONG_DETAILS },
    UserNotConfirmedException: { status: 403, message: "Your account must be confirmed before you can log in. Please check your email." },
    PasswordResetRequiredException: { status: 403, message: "You need to reset your password before logging in." },
    TooManyRequestsException: TOO_MANY,
    LimitExceededException: TOO_MANY,
};

export async function POST(request: Request) {
    const body = (await request.json().catch(() => null)) as { username?: unknown; password?: unknown } | null;
    const username = typeof body?.username === "string" ? body.username.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";
    if (!username) return Response.json({ error: "Enter your username or email." }, { status: 400 });
    if (!password) return Response.json({ error: "Enter your password." }, { status: 400 });

    const { result, error } = await passwordSignIn(username, password);
    if (error) return errorResponse("login", error, KNOWN_ERRORS);

    const tokens = result.AuthenticationResult;
    if (!tokens) {
        // MFA, a forced new password and the like need screens this page doesn't have yet
        console.error("[login] Cognito asked for a challenge this page can't answer:", result.ChallengeName);
        return Response.json({ error: "Your account needs an extra step this page doesn't support yet. Please contact us." }, { status: 403 });
    }
    return sessionResponse(request, tokens);
}
