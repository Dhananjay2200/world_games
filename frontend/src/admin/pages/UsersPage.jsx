import React, { useCallback, useEffect, useState } from 'react';
import { MailCheck, Trash2, UserPlus } from 'lucide-react';
import { apiUrl } from '../../config';

export default function UsersPage({ token = '' }) {
  const [users, setUsers] = useState([]);
  const [history, setHistory] = useState([]);
  const [email, setEmail] = useState('');
  const [editingEmail, setEditingEmail] = useState(null);
  const [savingEmail, setSavingEmail] = useState(false);
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('Editor');
  const [toast, setToast] = useState('');

  const checkedFetch = async (...args) => {
    try {
      const res = await fetch(...args);
      if (!res.ok) {
        const data = await res.clone().json().catch(() => ({}));
        setToast(typeof data.detail === 'string' ? data.detail : 'User request failed (HTTP ' + res.status + ')');
      }
      return res;
    } catch {
      setToast('Could not reach the server.');
      return new Response('{}', { status: 503 });
    }
  };

  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const loadUsers = useCallback(async () => {
    const res = await checkedFetch(apiUrl('/api/v1/admin-ops/users'), { headers });
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users || []);
      setHistory(data.login_history || []);
    }
  }, [token]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const saveEditingEmail = async event => {
    event.preventDefault();
    setSavingEmail(true);
    const res = await checkedFetch(apiUrl('/api/v1/admin-ops/users/' + editingEmail.target + '/email'), {
      method: 'PATCH', headers, body: JSON.stringify({ email: editingEmail.value.trim() }),
    });
    if (res.ok) {
      setEditingEmail(null);
      setToast('Login email saved.');
      await loadUsers();
    }
    setSavingEmail(false);
  };

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    const res = await checkedFetch(apiUrl('/api/v1/admin-ops/users/invite'), {
      method: 'POST',
      headers,
      body: JSON.stringify({ username: username.trim(), email: email.trim(), name: name.trim(), role }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setEmail('');
      setName('');
      setUsername('');
      setToast(`Added ${data.user?.email} (${role}).`);
      await loadUsers();
    } else {
      setToast(typeof data.detail === 'string' ? data.detail : 'Could not add member.');
    }
  };

  const changeUsername = async user => {
    const value = window.prompt('Assign a login username. Existing sessions will end.', user.username || '');
    if (!value?.trim() || value.trim() === user.username) return;
    const res = await checkedFetch(apiUrl('/api/v1/admin-ops/users/' + user.id + '/username'), {
      method: 'PATCH', headers, body: JSON.stringify({ username: value.trim() }),
    });
    if (res.ok) {
      setToast('Username saved.');
      await loadUsers();
    }
  };

  const handleRoleChange = async (userId, nextRole) => {
    const res = await checkedFetch(apiUrl(`/api/v1/admin-ops/users/${userId}/role`), {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ role: nextRole }),
    });
    if (res.ok) {
      setToast(`Role updated to ${nextRole}.`);
      await loadUsers();
    }
  };

  const removeUser = async (userId) => {
    if (!window.confirm('Remove this team record?')) return;
    const res = await checkedFetch(apiUrl(`/api/v1/admin-ops/users/${userId}`), { method: 'DELETE', headers });
    if (res.ok) {
      setToast('User removed.');
      await loadUsers();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Users & Access Control</h1>
        <p className="text-xs text-[var(--wg-muted)]">Assign a unique username and email. Editors manage content. Viewers have read-only access. Only the owner manages users and settings.</p>
      </div>

      {toast && <div className="rounded-[10px] border border-[#7C3AED]/40 bg-[#7C3AED]/10 px-4 py-2.5 text-xs font-semibold">{toast}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleInvite} className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] p-5 space-y-4 h-fit">
          <h2 className="text-sm font-bold flex items-center gap-2"><UserPlus className="w-4 h-4 text-[#7C3AED]" /> Add team member</h2>
          <input type="text" required autoComplete="off" value={username} onChange={e => setUsername(e.target.value)} placeholder="Login username" maxLength={64} className="w-full h-10 px-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs" />
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name (optional)" className="w-full h-10 px-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs text-[var(--wg-text)] outline-none" />
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="editor@worldgame.in" className="w-full h-10 px-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs text-[var(--wg-text)] outline-none" />
          <select value={role} onChange={(e) => setRole(e.target.value)} className="w-full h-10 px-3 rounded-[10px] border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs text-[var(--wg-text)] outline-none">
            <option value="Editor">Editor</option>
            <option value="Viewer">Viewer</option>
          </select>
          <button type="submit" className="w-full h-10 rounded-[10px] bg-[#7C3AED] text-white text-xs font-bold cursor-pointer">Add member</button>
          <p className="text-xs text-[var(--wg-muted)]">All members use the shared server password and receive a 6-digit login OTP on their saved email.</p>
        </form>

        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--wg-border)] text-[var(--wg-muted)]">
                  <th className="py-3 px-4 font-bold uppercase tracking-wider">Member</th>
                  <th className="py-3 px-4 font-bold uppercase tracking-wider">Role</th>
                  <th className="py-3 px-4 font-bold uppercase tracking-wider">Login OTP</th>
                  <th className="py-3 px-4 font-bold uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--wg-border)]">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold">{u.username || u.name}</p>
                      {u.username && u.name !== u.username && <p>{u.name}</p>}
                      {u.role !== 'Owner' && <>
                        <button type="button" className="underline mr-2" onClick={() => changeUsername(u)}>{u.username ? 'Change username' : 'Assign username'}</button>
                        {u.username && <span className={u.login_ready ? 'text-green-500' : 'text-amber-500'}>{u.login_ready ? 'Login enabled' : 'Setup required'}</span>}
                      </>}
                      <p className="text-[11px] text-[var(--wg-muted)]">{u.email}</p>
                      {u.can_edit_email && (editingEmail?.id !== u.id ? (
                        <button type="button" onClick={() => setEditingEmail({id:u.id, target:u.role === 'Owner' ? 'owner' : u.id, value:u.email})} className="mt-2 underline">Edit email</button>
                      ) : (
                        <form onSubmit={saveEditingEmail} className="mt-2 space-y-2 min-w-52">
                          <input type="email" aria-label="Login email" autoFocus required maxLength={255}
                            value={editingEmail.value} onChange={e => setEditingEmail({...editingEmail, value:e.target.value})}
                            className="w-full rounded-lg border border-[var(--wg-border)] bg-[var(--wg-input-bg)] p-2" />
                          <button disabled={savingEmail} className="rounded-lg bg-[#7C3AED] px-3 py-2 text-white">Save email</button>
                          <button type="button" disabled={savingEmail} onClick={() => setEditingEmail(null)} className="ml-3">Cancel</button>
                        </form>
                      ))}
                    </td>
                    <td className="py-3.5 px-4">
                      <select disabled={u.role === 'Owner'} value={u.role} onChange={(e) => handleRoleChange(u.id, e.target.value)} className="px-2 py-1 rounded border border-[var(--wg-border)] bg-[var(--wg-input-bg)] text-xs text-[var(--wg-text)]">
                        {u.role === 'Owner' && <option value="Owner">Owner</option>}
                        <option value="Editor">Editor</option>
                        <option value="Viewer">Viewer</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-4">
                      {u.email ? (
                        <span className="inline-flex items-center gap-1 text-[#A3E635] font-semibold"><MailCheck className="w-3.5 h-3.5" /> Email OTP</span>
                      ) : (
                        <span className="text-amber-400 font-semibold">Email required</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button type="button" disabled={u.role === 'Owner'} onClick={() => removeUser(u.id)} className="p-1.5 rounded hover:bg-rose-500/10 text-rose-400 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="rounded-[12px] border border-[var(--wg-border)] bg-[var(--wg-surface)] overflow-x-auto">
            <div className="px-4 py-3 border-b border-[var(--wg-border)]">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#A3E635]">Team activity</h2>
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
    </div>
  );
}
