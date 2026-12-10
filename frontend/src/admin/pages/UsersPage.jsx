import React, { useState } from 'react';
import { ShieldCheck, UserPlus } from 'lucide-react';
import { adminMockService } from '../api/adminMockService';

export default function UsersPage() {
  const [users, setUsers] = useState(() => adminMockService.getUsers());
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Editor');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Users &amp; Roles</h1>
        <p className="text-xs text-[var(--wg-muted)]">Invite members, assign Owner/Editor/Viewer, and enforce TOTP</p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim() || !email.trim()) return;
          const next = [...users, { id: `u-${Date.now()}`, name: name.trim(), email: email.trim(), role, totpEnabled: role !== 'Viewer', lastLogin: 'Invited' }];
          setUsers(next);
          adminMockService.saveUsers(next);
          setName('');
          setEmail('');
        }}
        className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-4 flex flex-wrap gap-3 text-xs"
      >
        <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className="h-10 flex-1 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3" />
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="h-10 flex-1 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3" />
        <select value={role} onChange={(e) => setRole(e.target.value)} className="h-10 rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] px-3">
          <option value="Owner">Owner</option><option value="Editor">Editor</option><option value="Viewer">Viewer</option>
        </select>
        <button type="submit" className="h-10 rounded-[12px] bg-[#7C3AED] px-4 font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer">
          <UserPlus className="w-4 h-4" /> Invite
        </button>
      </form>

      <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] overflow-x-auto">
        <table className="w-full text-xs">
          <thead><tr className="border-b border-[var(--wg-border)] text-left text-[var(--wg-muted)] bg-[var(--wg-input-bg)]"><th className="p-3">User</th><th className="p-3">Role</th><th className="p-3">2FA</th><th className="p-3">Last Login</th></tr></thead>
          <tbody className="divide-y divide-[var(--wg-border)]">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="p-3"><p className="font-semibold">{u.name}</p><p className="text-[var(--wg-muted)]">{u.email}</p></td>
                <td className="p-3">{u.role}</td>
                <td className="p-3"><span className="inline-flex items-center gap-1 text-[#A3E635] font-semibold"><ShieldCheck className="w-3.5 h-3.5" /> {u.role !== 'Viewer' ? 'Required' : 'Optional'}</span></td>
                <td className="p-3 text-[var(--wg-muted)]">{u.lastLogin}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
