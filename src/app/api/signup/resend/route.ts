import { clientFields, cognitoCall, errorResponse, TOO_MANY } from "../../../../lib/cognito";

// POST /api/signup/resend  { username }
// Emails a new confirmation code for an account that isn't confirmed yet.
// → 200 { sentTo }, or 4xx { error } with a message to show.

const KNOWN_ERRORS = {
    UserNotFoundException: { status: 404, message: "We couldn't find that account. Please sign up again." },
    InvalidParameterException: { status: 409, message: "This account is already confirmed. Please log in." },
    CodeDeliveryFailureException: { status: 502, message: "We couldn't send the code. Please try again." },
    TooManyRequestsException: TOO_MANY,
    LimitExceededException: TOO_MANY,
};

export async function POST(request: Request) {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const username = typeof body?.username === "string" ? body.username.trim() : "";
    if (!username) return Response.json({ error: "Missing username." }, { status: 400 });

    const { result, error } = await cognitoCall<{ CodeDeliveryDetails?: { Destination?: string } }>(
        "ResendConfirmationCode",
        { ...clientFields(username), Username: username },
    );
    if (error) return errorResponse("signup-resend", error, KNOWN_ERRORS);
    return Response.json({ sentTo: result.CodeDeliveryDetails?.Destination ?? null });
}
