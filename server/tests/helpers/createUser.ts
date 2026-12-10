import bcrypt from 'bcrypt';
import { User, type UserRole } from '../../src/models/User';

export interface TestUser {
  id: string;
  name: string;
  email: string;
  password: string;
  role: UserRole;
}

const testPassword = 'TestPassword123';
const testPasswordHash = bcrypt.hashSync(testPassword, 10);
let nextUserNumber = 1;

export const createUser = async (
  role: UserRole = 'member',
): Promise<TestUser> => {
  const userNumber = nextUserNumber;
  nextUserNumber += 1;
  const name = `Test ${role} ${userNumber}`;
  const email = `${role}-${userNumber}@slotsync.test`;
  const user = await User.create({
    name,
    email,
    passwordHash: testPasswordHash,
    role,
  });

  return {
    id: user._id.toString(),
    name,
    email,
    password: testPassword,
    role,
  };
};
