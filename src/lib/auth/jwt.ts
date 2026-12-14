import { Role } from '@prisma/client';
import { SignJWT, jwtVerify } from 'jose';

import { assertStrongJwtSecret } from './secret';

// Assert on use, not at import: importing this module during `next build`
// page-data collection must not fail on a missing/placeholder secret, while
// every actual sign/verify still rejects a weak one before touching a token.
const secret = () => {
  assertStrongJwtSecret();
  return new TextEncoder().encode(process.env.JWT_SECRET!);
};
const EXPIRY = process.env.JWT_EXPIRES_IN ?? '15m';

export type AccessTokenPayload = {
  userId: string;
  name: string;
  email: string;
  role: Role;
  isPaid: boolean;
};

export async function signAccessToken(user: {
  id: string;
  name: string;
  email: string;
  role: Role;
  isPaid: boolean;
}): Promise<string> {
  return new SignJWT({ name: user.name, email: user.email, role: user.role, isPaid: user.isPaid })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(EXPIRY)
    .sign(secret());
}

export async function verifyAccessToken(token: string): Promise<AccessTokenPayload> {
  const { payload } = await jwtVerify(token, secret());
  if (!payload.sub || !payload.name || !payload.email || payload.role === undefined || payload.isPaid === undefined) {
    throw new Error('Invalid token');
  }
  return {
    userId: payload.sub,
    name: payload.name as string,
    email: payload.email as string,
    role: payload.role as Role,
    isPaid: Boolean(payload.isPaid),
  };
}
