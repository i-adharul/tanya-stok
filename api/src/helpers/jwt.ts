import { sign, verify } from "jsonwebtoken";

export function signToken(payload: { id: number }) {
  return sign(payload, process.env.JWT_SECRET as string);
}

export function verifyToken(token: string) {
  return verify(token, process.env.JWT_SECRET as string) as { id: number };
}
