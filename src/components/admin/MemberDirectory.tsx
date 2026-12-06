'use client';

import { useMemo, useState } from 'react';
import {
  Search,
  UserPlus,
  Check,
  X,
  Pencil,
  Trash2,
  Clock,
  CheckCircle2,
  XCircle,
  Filter,
  Phone,
  Mail,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { adminMemberSchema } from '@/lib/validation';
import { logAdminAudit } from '@/lib/queries';
import { formatEthiopianPhoneDisplay, normalizeEthiopianPhone } from '@/lib/phone';
import {
  EXACT_DEPARTMENTS,
  type Member,
  type MemberStatus,
} from '@/lib/types';

interface MemberDirectoryProps {
  members: Member[];
  defaultStatusTab?: 'ALL' | MemberStatus;
  onMembersChange: (members: Member[]) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

type StatusTab = 'ALL' | MemberStatus;

export function MemberDirectory({
  members,
  defaultStatusTab = 'PENDING',
  onMembersChange,
  onNotify,
}: MemberDirectoryProps) {
  const supabase = createClient();

  const [statusTab, setStatusTab] = useState<StatusTab>(defaultStatusTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [telegramUsername, setTelegramUsername] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const counts = useMemo(
    () => ({
      ALL: members.length,
      PENDING: members.filter((m) => m.status === 'PENDING').length,
      APPROVED: members.filter((m) => m.status === 'APPROVED').length,
      REJECTED: members.filter((m) => m.status === 'REJECTED').length,
    }),
    [members]
  );

  const departments = useMemo(() => {
    const set = new Set(members.map((m) => m.department.trim()).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [members]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((m) => {
      if (statusTab !== 'ALL' && m.status !== statusTab) return false;
      if (departmentFilter !== 'ALL' && m.department !== departmentFilter) {
        return false;
      }
      if (!q) return true;
      return (
        m.full_name.toLowerCase().includes(q) ||
        m.department.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.telegram_username || '').toLowerCase().includes(q)
      );
    });
  }, [members, statusTab, departmentFilter, searchQuery]);

  const phonePreview = useMemo(() => {
    if (!phone.trim()) return null;
    return normalizeEthiopianPhone(phone);
  }, [phone]);

  function openAddModal() {
    setEditingMember(null);
    setFullName('');
    setDepartment(EXACT_DEPARTMENTS[0]);
    setPhone('');
    setEmail('');
    setTelegramUsername('');
    setFormErrors({});
    setModalOpen(true);
  }

  function openEditModal(member: Member) {
    setEditingMember(member);
    setFullName(member.full_name);
    setDepartment(member.department);
    setPhone(member.phone);
    setEmail(member.email);
    setTelegramUsername(member.telegram_username || '');
    setFormErrors({});
    setModalOpen(true);
  }

  async function handleStatusChange(member: Member, nextStatus: MemberStatus) {
    setBusyId(member.id);
    const { data, error } = await supabase
      .from('members')
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq('id', member.id)
      .select()
      .single();

    setBusyId(null);

    if (error) {
      onNotify('error', `Could not update status: ${error.message}`);
      return;
    }

    onMembersChange(
      members.map((m) => (m.id === member.id ? (data as Member) : m))
    );
    await logAdminAudit(supabase, {
      action:
        nextStatus === 'APPROVED' ? 'APPROVE_MEMBER' : 'REJECT_MEMBER',
      entity_type: 'members',
      entity_id: member.id,
      details: { full_name: member.full_name },
    });
    onNotify(
      'success',
      `${member.full_name} marked as ${nextStatus.toLowerCase()}.`
    );
  }

  async function handleDelete(member: Member) {
    const confirmed = window.confirm(
      `Delete ${member.full_name} (${member.phone}) from the directory?`
    );
    if (!confirmed) return;

    setBusyId(member.id);
    const { error } = await supabase
      .from('members')
      .delete()
      .eq('id', member.id);
    setBusyId(null);

    if (error) {
      onNotify('error', `Failed to delete member: ${error.message}`);
      return;
    }

    onMembersChange(members.filter((m) => m.id !== member.id));
    await logAdminAudit(supabase, {
      action: 'DELETE_MEMBER',
      entity_type: 'members',
      entity_id: member.id,
      details: { full_name: member.full_name },
    });
    onNotify('success', `${member.full_name} removed from directory.`);
  }

  async function handleSaveMember(e: React.FormEvent) {
    e.preventDefault();
    setFormErrors({});

    const parsed = adminMemberSchema.safeParse({
      full_name: fullName,
      department,
      phone,
      email,
      telegram_username: telegramUsername,
    });

    if (!parsed.success) {
      const errors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'general');
        if (!errors[key]) errors[key] = issue.message;
      }
      setFormErrors(errors);
      return;
    }

    setSubmitting(true);

    if (editingMember) {
      const { data, error } = await supabase
        .from('members')
        .update({
          full_name: parsed.data.full_name,
          department: parsed.data.department,
          phone: parsed.data.phone,
          email: parsed.data.email,
          telegram_username: parsed.data.telegram_username,
          updated_at: new Date().toISOString(),
        })
        .eq('id', editingMember.id)
        .select()
        .single();

      setSubmitting(false);

      if (error) {
        onNotify(
          'error',
          error.code === '23505'
            ? 'A member with that phone or email already exists.'
            : error.message
        );
        return;
      }

      onMembersChange(
        members.map((m) => (m.id === editingMember.id ? (data as Member) : m))
      );
      await logAdminAudit(supabase, {
        action: 'UPDATE_MEMBER',
        entity_type: 'members',
        entity_id: editingMember.id,
        details: { full_name: parsed.data.full_name },
      });
      onNotify('success', `Updated ${parsed.data.full_name}.`);
      setModalOpen(false);
    } else {
      const { data, error } = await supabase
        .from('members')
        .insert({
          full_name: parsed.data.full_name,
          department: parsed.data.department,
          phone: parsed.data.phone,
          email: parsed.data.email,
          telegram_username: parsed.data.telegram_username,
          status: 'APPROVED',
          consent_given: true,
          consent_at: new Date().toISOString(),
        })
        .select()
        .single();

      setSubmitting(false);

      if (error) {
        onNotify(
          'error',
          error.code === '23505'
            ? 'A member with that phone or email already exists.'
            : error.message
        );
        return;
      }

      onMembersChange([data as Member, ...members]);
      await logAdminAudit(supabase, {
        action: 'ADD_MEMBER',
        entity_type: 'members',
        entity_id: (data as Member).id,
        details: { full_name: parsed.data.full_name },
      });
      onNotify('success', `Added and approved ${parsed.data.full_name}.`);
      setModalOpen(false);
    }
  }

  return (
    <section className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            {statusTab === 'PENDING'
              ? 'Membership Requests Queue'
              : 'Member Directory'}
          </h2>
          <p className="text-sm text-slate-500">
            Sensitive member PII is restricted to authorized administrators.
            Only approved members are included in broadcast audiences.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800"
        >
          <UserPlus className="h-4 w-4" />
          Add Member
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {(
          [
            { key: 'PENDING', label: 'Pending Requests', icon: Clock },
            { key: 'APPROVED', label: 'Approved', icon: CheckCircle2 },
            { key: 'REJECTED', label: 'Rejected', icon: XCircle },
            { key: 'ALL', label: 'All Records', icon: Filter },
          ] as const
        ).map(({ key, label, icon: Icon }) => {
          const active = statusTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setStatusTab(key)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] ${
                  active
                    ? 'bg-white/20 text-white'
                    : key === 'PENDING' && counts.PENDING > 0
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {counts[key]}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by full name, department, +251 phone, or email..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm"
          />
        </div>

        <select
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700"
          aria-label="Filter by department"
        >
          <option value="ALL">All Departments ({departments.length})</option>
          {departments.map((dept) => (
            <option key={dept} value={dept}>
              {dept}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Member</th>
                <th className="px-5 py-3.5">Department</th>
                <th className="px-5 py-3.5">Contact</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredMembers.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-12 text-center text-sm text-slate-500"
                  >
                    No members match the current filters.
                  </td>
                </tr>
              ) : (
                filteredMembers.map((member) => {
                  const isBusy = busyId === member.id;
                  return (
                    <tr
                      key={member.id}
                      className="transition hover:bg-slate-50/80"
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-900">
                          {member.full_name}
                        </p>
                        <p className="text-xs text-slate-400">
                          Submitted{' '}
                          {new Date(member.created_at).toLocaleDateString(
                            'en-US',
                            { month: 'short', day: 'numeric', year: 'numeric' }
                          )}
                        </p>
                      </td>

                      <td className="px-5 py-4 text-slate-700">
                        {member.department}
                      </td>

                      <td className="px-5 py-4">
                        <div className="space-y-1 text-xs">
                          <div className="flex items-center gap-1.5 font-medium text-slate-800">
                            <Phone className="h-3.5 w-3.5 text-slate-400" />
                            {formatEthiopianPhoneDisplay(member.phone)}
                          </div>
                          <div className="flex items-center gap-1.5 text-slate-500">
                            <Mail className="h-3.5 w-3.5 text-slate-400" />
                            {member.email}
                          </div>
                          {member.telegram_username && (
                            <div className="text-[11px] font-semibold text-sky-600">{member.telegram_username}</div>
                          )}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            member.status === 'APPROVED'
                              ? 'bg-emerald-50 text-emerald-700'
                              : member.status === 'PENDING'
                              ? 'bg-amber-50 text-amber-800'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {member.status}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-1.5">
                          {member.status !== 'APPROVED' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleStatusChange(member, 'APPROVED')
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Approve
                            </button>
                          )}

                          {member.status !== 'REJECTED' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleStatusChange(member, 'REJECTED')
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                            >
                              <X className="h-3.5 w-3.5" />
                              Reject
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openEditModal(member)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
                            title="Edit member"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDelete(member)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete member"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                {editingMember ? 'Edit Member' : 'Add Approved Member'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMember} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Full Name
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
                {formErrors.full_name && (
                  <p className="mt-1 text-xs text-rose-600">
                    {formErrors.full_name}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Department
                </label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
                >
                  {EXACT_DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                {formErrors.department && (
                  <p className="mt-1 text-xs text-rose-600">
                    {formErrors.department}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Ethiopian Phone Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0911223344 or 0711223344"
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
                {phonePreview && phonePreview.valid && (
                  <p className="mt-1 text-xs text-emerald-700">
                    Normalized: {phonePreview.normalized} (
                    {phonePreview.carrier})
                  </p>
                )}
                {formErrors.phone && (
                  <p className="mt-1 text-xs text-rose-600">
                    {formErrors.phone}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Email Address
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                />
                {formErrors.email && (
                  <p className="mt-1 text-xs text-rose-600">
                    {formErrors.email}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">Telegram Username (Optional)</label>
                <input type="text" value={telegramUsername} onChange={(e) => setTelegramUsername(e.target.value)} placeholder="@selam_ju" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm" />
                {formErrors.telegram_username && <p className="mt-1 text-xs text-rose-600">{formErrors.telegram_username}</p>}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  {submitting
                    ? 'Saving...'
                    : editingMember
                    ? 'Save Changes'
                    : 'Add & Approve'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
