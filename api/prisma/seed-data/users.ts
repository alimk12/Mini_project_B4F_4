import { Role } from '@prisma/client';

export interface SeedUser {
  fullName: string;
  email: string;
  password: string;
  role: Role;
}

// Students are local development accounts. On a hosted server, set SEED_INSTRUCTOR_PASSWORD before seeding.
const instructorPassword = process.env.SEED_INSTRUCTOR_PASSWORD?.trim() || 'Instructor123';

export const SEED_USERS: SeedUser[] = [
  {
    fullName: 'Instructor Demo',
    email: 'instructor@b4f.local',
    password: instructorPassword,
    role: Role.INSTRUCTOR,
  },
  {
    fullName: 'Lina Saleh',
    email: 'lina@b4f.local',
    password: 'Student123',
    role: Role.STUDENT,
  },
  {
    fullName: 'Omar Haddad',
    email: 'omar@b4f.local',
    password: 'Student123',
    role: Role.STUDENT,
  },
];
