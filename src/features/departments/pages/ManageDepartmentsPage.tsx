import { useCallback, useEffect, useMemo, useState } from 'react'
import { PageHero } from '../../../shared/ui/PageHero'
import { Toast, type ToastMessage } from '../../../shared/ui/Toast'
import { departmentsApi } from '../departments.api'
import type { DepartmentRecord, RoleOption } from '../departments.types'
import { DepartmentFormModal } from '../components/DepartmentFormModal'
import { ReassignDepartmentModal } from '../components/ReassignDepartmentModal'

export function ManageDepartmentsPage() {
  const [departments, setDepartments] = useState<DepartmentRecord[]>([])
  const [allRoles, setAllRoles] = useState<RoleOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all')
  const [toast, setToast] = useState<ToastMessage | null>(null)

  const [isAddOpen, setIsAddOpen] = useState(false)
  const [editing, setEditing] = useState<DepartmentRecord | null>(null)
  const [reassigning, setReassigning] = useState<DepartmentRecord | null>(null)

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      const [depts, roles] = await Promise.all([
        departmentsApi.list(true),
        departmentsApi.listRoles(true),
      ])
      setDepartments(depts)
      setAllRoles(roles)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load departments.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadData()
  }, [loadData])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return departments.filter((d) => {
      if (statusFilter === 'active' && !d.isActive) return false
      if (statusFilter === 'inactive' && d.isActive) return false
      if (!q) return true
      return (
        d.name.toLowerCase().includes(q) ||
        d.code.toLowerCase().includes(q) ||
        d.roles.some((r) => r.roleName.toLowerCase().includes(q) || r.roleCode.toLowerCase().includes(q))
      )
    })
  }, [departments, search, statusFilter])

  const handleDelete = async (dept: DepartmentRecord) => {
    if (dept.employeeCount > 0 || dept.adminCount > 0) {
      setReassigning(dept)
      return
    }
    try {
      await departmentsApi.delete(dept.id)
      setToast({ text: `Department "${dept.name}" deleted.`, tone: 'good' })
      await loadData()
    } catch (err) {
      setToast({
        text: err instanceof Error ? err.message : 'Failed to delete department.',
        tone: 'bad',
      })
    }
  }

  const handleToggleActive = async (dept: DepartmentRecord) => {
    try {
      await departmentsApi.update(dept.id, { isActive: !dept.isActive })
      setToast({
        text: `Department "${dept.name}" ${dept.isActive ? 'deactivated' : 'activated'}.`,
        tone: 'good',
      })
      await loadData()
    } catch (err) {
      setToast({
        text: err instanceof Error ? err.message : 'Failed to update status.',
        tone: 'bad',
      })
    }
  }

  const activeCount = departments.filter((d) => d.isActive).length
  const totalRolesMapped = departments.reduce((acc, d) => acc + d.roles.length, 0)

  return (
    <div className="page">
      <PageHero
        navKey="admin_departments"
        title="Departments & Roles"
        eyebrow="Manage company departments and map which portal roles belong to each department"
      />

      <div className="card" style={{ padding: '12px 16px', marginTop: 16, marginBottom: 16 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <input
              type="text"
              placeholder="Search department, code, or role…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: 260, maxWidth: '100%' }}
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
            >
              <option value="all">All statuses ({departments.length})</option>
              <option value="active">Active ({activeCount})</option>
              <option value="inactive">Inactive ({departments.length - activeCount})</option>
            </select>
            <span className="muted" style={{ fontSize: 13 }}>
              {totalRolesMapped} role mapping(s)
            </span>
          </div>

          <button
            type="button"
            className="btn primary"
            onClick={() => setIsAddOpen(true)}
          >
            + Add department
          </button>
        </div>
      </div>

      {error && (
        <div className="notice bad" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      <div className="card">
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Department</th>
                <th>Code</th>
                <th>Mapped roles</th>
                <th>Employees</th>
                <th>Admins</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="muted" style={{ padding: 24, textAlign: 'center' }}>
                    Loading departments…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="muted" style={{ padding: 24, textAlign: 'center' }}>
                    No departments match your filter.
                  </td>
                </tr>
              ) : (
                filtered.map((dept) => (
                  <tr key={dept.id}>
                    <td>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                        <span
                          className="dot"
                          style={{ background: dept.color || 'var(--muted2)' }}
                        />
                        {dept.name}
                      </span>
                    </td>
                    <td>
                      <code style={{ fontSize: 12 }}>{dept.code}</code>
                    </td>
                    <td>
                      {dept.roles.length === 0 ? (
                        <span className="muted">None mapped</span>
                      ) : (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                          {dept.roles.map((r) => (
                            <span
                              key={r.id}
                              style={{
                                fontSize: 11,
                                padding: '2px 7px',
                                borderRadius: 999,
                                background: 'var(--bg)',
                                border: '1px solid var(--line)',
                              }}
                            >
                              {r.roleName}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td>{dept.employeeCount}</td>
                    <td>{dept.adminCount}</td>
                    <td>
                      <span className={`pill ${dept.isActive ? 'good' : 'muted'}`}>
                        {dept.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn ghost"
                          onClick={() => setEditing(dept)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn ghost"
                          onClick={() => void handleToggleActive(dept)}
                        >
                          {dept.isActive ? 'Deactivate' : 'Activate'}
                        </button>
                        {(dept.employeeCount > 0 || dept.adminCount > 0) ? (
                          <button
                            type="button"
                            className="btn ghost"
                            onClick={() => setReassigning(dept)}
                          >
                            Reassign
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn ghost"
                            style={{ color: 'var(--bad)' }}
                            onClick={() => void handleDelete(dept)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {isAddOpen && (
        <DepartmentFormModal
          department={null}
          allRoles={allRoles}
          onClose={() => setIsAddOpen(false)}
          onSaved={() => {
            setIsAddOpen(false)
            setToast({ text: 'Department created successfully.', tone: 'good' })
            void loadData()
          }}
        />
      )}

      {editing && (
        <DepartmentFormModal
          department={editing}
          allRoles={allRoles}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            setToast({ text: 'Department updated successfully.', tone: 'good' })
            void loadData()
          }}
        />
      )}

      {reassigning && (
        <ReassignDepartmentModal
          source={reassigning}
          otherDepartments={departments}
          onClose={() => setReassigning(null)}
          onDone={(msg) => {
            setReassigning(null)
            setToast({ text: msg, tone: 'good' })
            void loadData()
          }}
        />
      )}

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}
