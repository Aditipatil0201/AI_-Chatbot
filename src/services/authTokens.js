import crypto from "crypto";

const secret = process.env.SESSION_SECRET || "local-chatbot-session-secret";

function base64Url(input) {
  return Buffer.from(input).toString("base64url");
}

export function createToken(userId) {
  const payload = JSON.stringify({
    userId,
    issuedAt: Date.now()
  });
  const encodedPayload = base64Url(payload);
  const signature = crypto
    .createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");

  return `${encodedPayload}.${signature}`;
}

export function verifyToken(token) {
  const [encodedPayload, signature] = String(token || "").split(".");

  if (!encodedPayload || !signature) {
    return null;
  }

  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");

  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expectedSignature);

  if (
    signatureBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(signatureBuffer, expectedBuffer)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString());
    return payload.userId || null;
  } catch {
    return null;
  }
}
