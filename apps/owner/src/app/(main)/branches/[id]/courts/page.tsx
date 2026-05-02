'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { SpinnerGap, Plus, PencilSimple, Lock, LockOpen, X, FloppyDisk } from '@phosphor-icons/react'
import {
  COURT_TYPES,
  COURT_TYPE_LABELS,
  SURFACE_TYPES,
  SURFACE_TYPE_LABELS,
} from '@courtly/shared/constants';
import { OwnerSelect } from '@/components/owner-select';
import { api } from '@/lib/api';
import { toast } from '@/hooks/use-toast';

interface Court {
  id: string;
  name: string;
  court_type: string;
  surface_type: string;
  has_lighting: boolean;
  status: string;
}

interface CourtForm {
  name: string;
  court_type: string;
  surface_type: string;
  has_lighting: boolean;
}

const INPUT_CLASS =
  'w-full h-10 rounded-xl px-3 border border-grey-100 bg-white text-grey-900 text-sm ' +
  'placeholder:text-grey-400 focus:outline-none focus:ring-2 focus:ring-primary/30 ' +
  'focus:border-primary transition-colors';

const SELECT_TRIGGER_CLASS = `${INPUT_CLASS} flex cursor-pointer items-center justify-between gap-2`;

function Toggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div
      className={`w-9 h-6 rounded-full transition-colors relative cursor-pointer ${
        checked ? 'bg-primary' : 'bg-grey-100'
      }`}
      onClick={() => onChange(!checked)}
    >
      <div
        className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
          checked ? 'translate-x-3.5' : 'translate-x-0.5'
        }`}
      />
    </div>
  );
}

const EMPTY_FORM: CourtForm = {
  name: '',
  court_type: 'double',
  surface_type: 'pvc',
  has_lighting: true,
};

export default function CourtsPage() {
  const { id: branchId } = useParams<{ id: string }>();
  const [courts, setCourts] = useState<Court[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [addForm, setAddForm] = useState<CourtForm>(EMPTY_FORM);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<CourtForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  useEffect(() => {
    void fetchCourts();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [branchId]);

  async function fetchCourts() {
    try {
      const res = await api(`/api/v1/branches/${branchId}/courts`);
      const json = await res.json();
      if (res.ok) {
        setCourts(json.data ?? []);
      } else {
        toast.error(json.error?.message || 'Không thể tải danh sách sân');
      }
    } catch {
      toast.error('Lỗi kết nối, thử lại sau');
    } finally {
      setLoading(false);
    }
  }

  async function handleAdd() {
    if (!addForm.name.trim()) {
      toast.error('Vui lòng nhập tên sân');
      return;
    }
    setAdding(true);
    try {
      const res = await api(`/api/v1/branches/${branchId}/courts`, {
        method: 'POST',
        body: JSON.stringify(addForm),
      });
      const json = await res.json();
      if (res.ok) {
        setCourts((prev) => [...prev, json.data]);
        setAddForm(EMPTY_FORM);
        setShowAddForm(false);
        toast.success('Đã thêm sân mới');
      } else {
        toast.error(json.error?.message || 'Không thể thêm sân');
      }
    } catch {
      toast.error('Lỗi kết nối, thử lại sau');
    } finally {
      setAdding(false);
    }
  }

  function startEdit(court: Court) {
    setEditingId(court.id);
    setEditForm({
      name: court.name,
      court_type: court.court_type,
      surface_type: court.surface_type,
      has_lighting: court.has_lighting,
    });
  }

  async function handleSaveEdit(courtId: string) {
    if (!editForm.name.trim()) {
      toast.error('Vui lòng nhập tên sân');
      return;
    }
    setSaving(true);
    try {
      const res = await api(`/api/v1/branches/${branchId}/courts/${courtId}`, {
        method: 'PATCH',
        body: JSON.stringify(editForm),
      });
      const json = await res.json();
      if (res.ok) {
        setCourts((prev) =>
          prev.map((c) => (c.id === courtId ? { ...c, ...editForm } : c)),
        );
        setEditingId(null);
        toast.success('Đã cập nhật sân');
      } else {
        toast.error(json.error?.message || 'Không thể cập nhật sân');
      }
    } catch {
      toast.error('Lỗi kết nối, thử lại sau');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(court: Court) {
    const action = court.status === 'ACTIVE' ? 'lock' : 'unlock';
    const confirmMsg =
      action === 'lock'
        ? 'Khóa sân sẽ ngăn đặt sân mới. Tiếp tục?'
        : 'Mở khóa sân để nhận đặt sân?';
    if (!confirm(confirmMsg)) return;

    setTogglingId(court.id);
    try {
      const res = await api(`/api/v1/branches/${branchId}/courts/${court.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (res.ok) {
        setCourts((prev) =>
          prev.map((c) =>
            c.id === court.id
              ? { ...c, status: action === 'lock' ? 'LOCKED' : 'ACTIVE' }
              : c,
          ),
        );
        toast.success(action === 'lock' ? 'Đã khóa sân' : 'Đã mở khóa sân');
      } else {
        toast.error(json.error?.message || 'Không thể thay đổi trạng thái');
      }
    } catch {
      toast.error('Lỗi kết nối, thử lại sau');
    } finally {
      setTogglingId(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <SpinnerGap size={28} className="text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-grey-900">Quản lý sân</h1>
        <button
          type="button"
          onClick={() => setShowAddForm(true)}
          className="flex items-center gap-2 bg-primary text-white hover:bg-primary-pressed h-10 rounded-xl font-bold px-4 text-sm transition-colors"
        >
          <Plus size={18} weight="bold" />
          Thêm sân
        </button>
      </div>

      {showAddForm && (
        <div className="bg-white rounded-2xl border border-primary/30 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-grey-900">Thêm sân mới</h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-grey-400 hover:text-grey-900"
            >
              <X size={18} />
            </button>
          </div>
          <CourtFormFields
            form={addForm}
            onChange={setAddForm}
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="border border-grey-100 text-grey-500 hover:bg-grey-50 h-10 rounded-xl font-bold px-4 text-sm transition-colors"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={handleAdd}
              disabled={adding}
              className="flex items-center gap-2 bg-primary text-white hover:bg-primary-pressed h-10 rounded-xl font-bold px-4 text-sm transition-colors disabled:opacity-50"
            >
              {adding && <SpinnerGap size={16} className="animate-spin" />}
              Thêm
            </button>
          </div>
        </div>
      )}

      {courts.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <p className="text-grey-400">Chưa có sân nào</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {courts.map((court, i) => (
            <div
              key={court.id}
              className="animate-stagger-in bg-white rounded-2xl border border-grey-100 shadow-[0_4px_11px_-1px_rgba(10,10,10,0.04)] p-5"
              style={{ '--stagger-index': i } as React.CSSProperties}
            >
              {editingId === court.id ? (
                <div className="flex flex-col gap-4">
                  <CourtFormFields form={editForm} onChange={setEditForm} />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="border border-grey-100 text-grey-500 hover:bg-grey-50 h-10 rounded-xl font-bold px-4 text-sm transition-colors"
                    >
                      Hủy
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSaveEdit(court.id)}
                      disabled={saving}
                      className="flex items-center gap-2 bg-primary text-white hover:bg-primary-pressed h-10 rounded-xl font-bold px-4 text-sm transition-colors disabled:opacity-50"
                    >
                      {saving ? (
                        <SpinnerGap size={16} className="animate-spin" />
                      ) : (
                        <FloppyDisk size={16} />
                      )}
                      Lưu
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-grey-900">{court.name}</p>
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                          court.status === 'ACTIVE'
                            ? 'bg-emerald-50 text-emerald-600'
                            : 'bg-grey-50 text-grey-500'
                        }`}
                      >
                        {court.status === 'ACTIVE' ? 'Hoạt động' : 'Đã khóa'}
                      </span>
                    </div>
                    <p className="text-sm text-grey-400 mt-1">
                      {COURT_TYPE_LABELS[court.court_type as keyof typeof COURT_TYPE_LABELS]} ·{' '}
                      {SURFACE_TYPE_LABELS[court.surface_type as keyof typeof SURFACE_TYPE_LABELS]}
                      {court.has_lighting ? ' · Có đèn' : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEdit(court)}
                      className="w-9 h-9 rounded-xl border border-grey-100 flex items-center justify-center text-grey-500 hover:text-grey-900 hover:bg-grey-50 transition-colors"
                    >
                      <PencilSimple size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(court)}
                      disabled={togglingId === court.id}
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors disabled:opacity-50 ${
                        court.status === 'ACTIVE'
                          ? 'border-grey-100 text-grey-500 hover:text-red hover:border-red/30 hover:bg-red-50'
                          : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50'
                      }`}
                    >
                      {togglingId === court.id ? (
                        <SpinnerGap size={16} className="animate-spin" />
                      ) : court.status === 'ACTIVE' ? (
                        <Lock size={16} />
                      ) : (
                        <LockOpen size={16} />
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function CourtFormFields({
  form,
  onChange,
}: {
  form: CourtForm;
  onChange: (f: CourtForm) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div className="sm:col-span-2 flex flex-col gap-1">
        <label className="text-sm font-medium text-grey-500">Tên sân</label>
        <input
          type="text"
          value={form.name}
          onChange={(e) => onChange({ ...form, name: e.target.value })}
          placeholder="Sân 1"
          className={INPUT_CLASS}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium text-grey-500">Loại sân</label>
        <OwnerSelect
          value={form.court_type}
          onChange={(v) => onChange({ ...form, court_type: v })}
          options={COURT_TYPES.map((t: string) => ({
            value: t,
            label: COURT_TYPE_LABELS[t as keyof typeof COURT_TYPE_LABELS],
          }))}
          triggerClassName={SELECT_TRIGGER_CLASS}
        />
      </div>
      <div className="flex flex-col gap-1">
        <label className="text-sm font-medium text-grey-500">Bề mặt</label>
        <OwnerSelect
          value={form.surface_type}
          onChange={(v) => onChange({ ...form, surface_type: v })}
          options={SURFACE_TYPES.map((s: string) => ({
            value: s,
            label: SURFACE_TYPE_LABELS[s as keyof typeof SURFACE_TYPE_LABELS],
          }))}
          triggerClassName={SELECT_TRIGGER_CLASS}
        />
      </div>
      <div className="sm:col-span-2 flex items-center gap-3">
        <Toggle
          checked={form.has_lighting}
          onChange={(v) => onChange({ ...form, has_lighting: v })}
        />
        <span className="text-sm font-medium text-grey-900">Có đèn chiếu sáng</span>
      </div>
    </div>
  );
}

