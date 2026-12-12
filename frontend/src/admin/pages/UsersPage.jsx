import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { apiUrl } from '../../config';

export default function UsersPage({ token = '' }) {
  const [users, setUsers] = useState([]);
  const [history, setHistory] = useState([]);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('Editor');
  const [totpModal, setTotpModal] = useState(null);
  const [totpCode, setTotpCode] = useState('');
  const [toast, setToast] = useState('');

  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const loadUsers = useCallback(async () => {
    const res = await fetch(apiUrl('/api/v1/admin-ops/users'), { headers });
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users || []);
      setHistory(data.login_history || []);
    }
  }, [token]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    const res = await fetch(apiUrl('/api/v1/admin-ops/users/invite'), {
      method: 'POST',
      headers,
      body: JSON.stringify({ email: email.trim(), name: name.trim(), role }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setEmail('');
      setName('');
      setToast(`Invited ${data.user?.email} (${role}).`);
      await loadUsers();
    } else {
      setToast(data.detail || 'Could not invite user.');
    }
  };

  const handleRoleChange = async (userId, nextRole) => {
    const res = await fetch(apiUrl(`/api/v1/admin-ops/users/${userId}/role`), {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ role: nextRole }),
    });
    if (res.ok) {
      setToast(`Role updated to ${nextRole}.`);
      await loadUsers();
    }
  };

  const openTotpSetup = async (user) => {
    const res = await fetch(apiUrl(`/api/v1/admin-ops/users/${user.id}/totp/setup`), { method: 'POST', headers });
    if (res.ok) {
      const data = await res.json();
      setTotpModal({ user, ...data });
      setTotpCode(data.current_code_hint || '');
    }
  };

  const verifyTotp = async () => {
    if (!totpModal) return;
    const res = await fetch(apiUrl(`/api/v1/admin-ops/users/${totpModal.user.id}/totp/verify`), {
      method: 'POST',
      headers,
      body: JSON.stringify({ code: totpCode }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setToast(`TOTP 2FA enabled for ${totpModal.user.email}.`);
      setTotpModal(null);
      await loadUsers();
    } else {
      setToast(data.detail || 'Invalid TOTP code.');
    }
  };

  const removeUser = async (userId) => {
    const res = await fetch(apiUrl(`/api/v1/admin-ops/users/${userId}`), { method: 'DELETE', headers });
    if (res.ok) {
      setToast('User removed.');
      await loadUsers();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Users & Access Control</h1>
        <p className="text-xs text-[var(--wg-muted)]">Invite members, manage Owner/Editor/Viewer roles, enforce TOTP 2FA, and review login history.</p>
      </div>

      {toast && <div className="rounded-[10px] border border-[#7C3AED]/40 bg-[#7C3AED]/10 px-4 py-2.5 text-xs font-semibold">{toast}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleInvite} className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-5 space-y-4 h-fit">
          <h2 className="text-sm font-bold flex items-center gap-2"><UserPlus className="w-4 h-4 text-[#7C3AED]" /> Invite Team Member</h2>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name (optional)" className="w-full h-10 px-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs text-[var(--wg-text)] outline-none" />
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="editor@worldgame.in" className="w-full h-10 px-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs text-[var(--wg-text)] outline-none" />
          <select value={role} onChange={(e) => setRole(e.target.value)} className="w-full h-10 px-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs text-[var(--wg-text)] outline-none">
            <option value="Owner">Owner (TOTP Required)</option>
            <option value="Editor">Editor (TOTP Required)</option>
            <option value="Viewer">Viewer</option>
          </select>
          <button type="submit" className="w-full h-10 rounded-[10px] bg-[#7C3AED] text-white text-xs font-bold cursor-pointer">Send Invite</button>
        </form>

        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--wg-border)] text-[var(--wg-muted)]">
                  <th className="py-3 px-4 font-bold uppercase tracking-wider">Member</th>
                  <th className="py-3 px-4 font-bold uppercase tracking-wider">Role</th>
                  <th className="py-3 px-4 font-bold uppercase tracking-wider">2FA (TOTP)</th>
                  <th className="py-3 px-4 font-bold uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--wg-border)]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold">{u.name}</p>
                      <p className="text-[11px] text-[var(--wg-muted)]">{u.email}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <select value={u.role} onChange={(e) => handleRoleChange(u.id, e.target.value)} className="px-2 py-1 rounded border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs text-[var(--wg-text)]">
                        <option value="Owner">Owner</option>
                        <option value="Editor">Editor</option>
                        <option value="Viewer">Viewer</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-4">
                      {u.totp_enabled ? (
                        <span className="inline-flex items-center gap-1 text-[#A3E635] font-semibold"><ShieldCheck className="w-3.5 h-3.5" /> Active</span>
                      ) : (
                        <button type="button" onClick={() => openTotpSetup(u)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500/15 text-amber-400 text-[11px] font-bold cursor-pointer">
                          <KeyRound className="w-3 h-3" /> {u.totp_required ? 'Setup Required' : 'Enable TOTP'}
                        </button>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button type="button" onClick={() => removeUser(u.id)} className="p-1.5 rounded hover:bg-rose-500/10 text-rose-400 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] overflow-x-auto">
            <div className="px-4 py-3 border-b border-[var(--wg-border)]">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#A3E635]">Login & Access History</h2>
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--wg-border)] text-[var(--wg-muted)]">
                  <th className="py-2.5 px-4">Email</th>
                  <th className="py-2.5 px-4">Role</th>
                  <th className="py-2.5 px-4">Method</th>
                  <th className="py-2.5 px-4">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--wg-border)]">
                {history.map((h) => (
                  <tr key={h.id}>
                    <td className="py-2.5 px-4 font-medium">{h.user_email}</td>
                    <td className="py-2.5 px-4 text-[var(--wg-muted)]">{h.role}</td>
                    <td className="py-2.5 px-4 text-[var(--wg-muted)]">{h.method}</td>
                    <td className="py-2.5 px-4 text-[var(--wg-muted)]">{h.created_at ? new Date(h.created_at).toLocaleString() : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {totpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60" onClick={() => setTotpModal(null)}>
          <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] max-w-md w-full p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-base font-bold">Enable 2FA (TOTP) for {totpModal.user.email}</h3>
            <p className="text-xs text-[var(--wg-muted)]">Add this secret in Google Authenticator / Authy, then enter the 6-digit code:</p>
            <div className="p-3 rounded-[8px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] font-mono text-xs break-all text-[#A3E635]">{totpModal.secret}</div>
            <input type="text" value={totpCode} onChange={(e) => setTotpCode(e.target.value)} placeholder="6-digit TOTP code" className="w-full h-10 px-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs text-[var(--wg-text)] outline-none" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setTotpModal(null)} className="px-3 h-9 rounded-[8px] border border-[var(--wg-border)] text-xs cursor-pointer">Cancel</button>
              <button type="button" onClick={verifyTotp} className="px-4 h-9 rounded-[8px] bg-[#7C3AED] text-white text-xs font-bold cursor-pointer">Verify & Activate</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
