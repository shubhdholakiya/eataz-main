import type { Express } from 'express';
import { randomUUID } from 'node:crypto';

type StaffRole = 'OWNER' | 'MANAGER' | 'STAFF' | string;

interface StaffRecord {
  id: string;
  email: string;
  role: StaffRole;
  name?: string | null;
  invitedAt?: string | null;
  joinedAt?: string | null;
  status: 'active' | 'invited' | 'inactive';
}

const staffMembers: StaffRecord[] = [
  {
    id: 'staff_001',
    email: 'owner@eataz.com',
    role: 'OWNER',
    name: 'Restaurant Owner',
    invitedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30).toISOString(),
    joinedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30).toISOString(),
    status: 'active',
  },
  {
    id: 'staff_002',
    email: 'manager@eataz.com',
    role: 'MANAGER',
    name: 'Shift Manager',
    invitedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 14).toISOString(),
    joinedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 13).toISOString(),
    status: 'active',
  },
  {
    id: 'staff_003',
    email: 'server@eataz.com',
    role: 'STAFF',
    invitedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 2).toISOString(),
    status: 'invited',
  },
];

export const registerStaffRoutes = (app: Express): void => {
  app.get('/api/staff', (_req, res) => {
    res.json({ staff: staffMembers });
  });

  app.post('/api/staff/invite', (req, res) => {
    const { email, role, name } = req.body ?? {};

    if (!email || typeof email !== 'string') {
      res.status(400).json({ ok: false, message: 'Email is required.' });
      return;
    }

    const staffRole: StaffRole = typeof role === 'string' ? role : 'STAFF';

    const member: StaffRecord = {
      id: randomUUID(),
      email,
      role: staffRole,
      name: typeof name === 'string' ? name : null,
      invitedAt: new Date().toISOString(),
      status: 'invited',
    };

    staffMembers.unshift(member);

    res.status(201).json({ ok: true, member });
  });

  app.patch('/api/staff/:id', (req, res) => {
    const { id } = req.params;
    const { role } = req.body ?? {};
    if (!role || typeof role !== 'string') {
      res.status(400).json({ message: 'Role is required.' });
      return;
    }

    const index = staffMembers.findIndex((member) => member.id === id);
    if (index === -1) {
      res.status(404).json({ message: 'Staff member not found.' });
      return;
    }

    staffMembers[index] = {
      ...staffMembers[index],
      role,
      status: staffMembers[index].status === 'invited' ? 'active' : staffMembers[index].status,
      joinedAt: staffMembers[index].joinedAt ?? new Date().toISOString(),
    };

    res.json({ member: staffMembers[index] });
  });
};
