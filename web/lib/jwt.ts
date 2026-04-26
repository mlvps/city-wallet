import { SignJWT, jwtVerify } from "jose";

function secret(): Uint8Array {
  const s = process.env.JWT_SECRET;
  if (!s) throw new Error("Missing JWT_SECRET");
  return new TextEncoder().encode(s);
}

export type RedeemClaims = {
  offer_id: string;
  merchant_id: string;
  expires_at: string;   // ISO
  nonce: string;
};

export async function signRedeemToken(c: RedeemClaims): Promise<string> {
  const expSec = Math.floor(new Date(c.expires_at).getTime() / 1000);
  return await new SignJWT({ ...c })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expSec)
    .sign(secret());
}

export async function verifyRedeemToken(token: string): Promise<RedeemClaims> {
  const { payload } = await jwtVerify(token, secret());
  return {
    offer_id: payload.offer_id as string,
    merchant_id: payload.merchant_id as string,
    expires_at: payload.expires_at as string,
    nonce: payload.nonce as string
  };
}
