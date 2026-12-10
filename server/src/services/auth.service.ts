import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import type { HydratedDocument } from 'mongoose';
import { env } from '../config/env';
import { User, type UserRecord, type UserRole } from '../models/User';
import { AppError } from '../utils/AppError';
import type { LoginInput, RegisterInput } from '../validators/auth.schema';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResult {
  token: string;
  user: AuthUser;
}

const toAuthUser = (user: HydratedDocument<UserRecord>): AuthUser => ({
  id: user._id.toString(),
  name: user.name,
  email: user.email,
  role: user.role,
});

const dummyPasswordHash = bcrypt.hashSync(
  'SlotSync invalid login placeholder',
  10,
);

const signToken = (user: HydratedDocument<UserRecord>): string =>
  jwt.sign({ role: user.role }, env.JWT_SECRET, {
    subject: user._id.toString(),
    expiresIn: env.JWT_EXPIRES_IN,
  });

const isDuplicateKeyError = (error: unknown): boolean =>
  error instanceof Error && 'code' in error && error.code === 11000;

const emailTakenError = (): AppError =>
  new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists');

export const register = async (input: RegisterInput): Promise<AuthResult> => {
  const passwordHash = await bcrypt.hash(input.password, 10);
  let user: HydratedDocument<UserRecord>;

  try {
    user = await User.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: 'member',
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw emailTakenError();
    }

    throw error;
  }

  return {
    token: signToken(user),
    user: toAuthUser(user),
  };
};

export const login = async (input: LoginInput): Promise<AuthResult> => {
  const user = await User.findOne({ email: input.email })
    .select('+passwordHash')
    .exec();
  const passwordMatches = await bcrypt.compare(
    input.password,
    user?.passwordHash ?? dummyPasswordHash,
  );

  if (!user || !passwordMatches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  return {
    token: signToken(user),
    user: toAuthUser(user),
  };
};

export const getMe = async (userId: string): Promise<AuthUser> => {
  const user = await User.findById(userId).exec();

  if (!user) {
    throw new AppError(
      401,
      'UNAUTHORIZED',
      'The authenticated user no longer exists',
    );
  }

  return toAuthUser(user);
};
