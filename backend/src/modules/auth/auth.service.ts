import argon2 from 'argon2'
import jwt from 'jsonwebtoken'
import type { PrismaClient } from '../../generated/prisma/client.ts'
import { isUniqueConstraintError } from '../../utils/prisma-errors.ts'

export type LoginInput = {
  prisma: PrismaClient
  jwtSecret: string
  email: string
  password: string
}

export type LoginResult =
  | {
      ok: true
      token: string
      user: { id: string; name: string; email: string; role: string }
    }
  | { ok: false; status: 401; error: string }

export type RegisterInput = {
  prisma: PrismaClient
  name: string
  email: string
  password: string
}

export type RegisterResult =
  | {
      ok: true
      user: { id: string; name: string; email: string; role: string }
    }
  | { ok: false; status: 409; error: string }

/** Verifies credentials and issues a 24-hour signed JWT for the user. */
export async function loginUser({
  prisma,
  jwtSecret,
  email,
  password,
}: LoginInput): Promise<LoginResult> {
  const user = await prisma.user.findUnique({ where: { email } })
  if (!user || !(await argon2.verify(user.passwordHash, password))) {
    return { ok: false, status: 401, error: 'Invalid email or password' }
  }

  const token = jwt.sign({ sub: user.id }, jwtSecret, { expiresIn: '24h' })
  return {
    ok: true,
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  }
}

/** Hashes the password and registers a new standard user account. */
export async function registerUser({
  prisma,
  name,
  email,
  password,
}: RegisterInput): Promise<RegisterResult> {
  const passwordHash = await argon2.hash(password)

  try {
    const user = await prisma.user.create({
      data: { name, email, passwordHash, role: 'user' },
      select: { id: true, name: true, email: true, role: true },
    })
    return { ok: true, user }
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return { ok: false, status: 409, error: 'An account with this email already exists' }
    }
    throw error
  }
}
