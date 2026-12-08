import { useState, type FormEvent } from 'react'
import { Modal } from '../../../shared/ui/Modal'
import { departmentsApi } from '../departments.api'
import type { DepartmentRecord, RoleOption } from '../departments.types'

const PRESET_COLORS = [
  '#6C5CE7',
  '#3777FF',
  '#E8613A',
  '#F4A93A',
  '#8B2E2E',
  '#159A9C',
  '#34C77B',
  '#6366F1',
  '#EC4899',
  '#0C8CD4',
]

interface DepartmentFormModalProps {
  department: DepartmentRecord | null
  allRoles: RoleOption[]
  onClose: () => void
  onSaved: () => void
}

export function DepartmentFormModal({
  department,
  allRoles,
  onClose,
  onSaved,
}: DepartmentFormModalProps) {
  const isEdit = department !== null
  const [name, setName] = useState(department?.name ?? '')
  const [code, setCode] = useState(department?.code ?? '')
  const [color, setColor] = useState(department?.color ?? '#3777FF')
  const [sortOrder, setSortOrder] = useState(String(department?.sortOrder ?? 100))
  const [isActive, setIsActive] = useState(department ? department.isActive : true)
  const [selectedRoleIds, setSelectedRoleIds] = useState<number[]>(() => {
    if (department) {
      return department.roles.map((r) => r.roleId)
    }
    const adminRole = allRoles.find((r) => r.code === 'Admin')
    return adminRole ? [adminRole.id] : []
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const toggleRole = (roleId: number) => {
    setSelectedRoleIds((prev) =>
      prev.includes(roleId) ? prev.filter((id) => id !== roleId) : [...prev, roleId],
    )
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    const cleanName = name.trim()
    if (!cleanName) {
      setError('Department name is required.')
      return
    }

    const cleanColor = color.trim()
    if (cleanColor && !/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(cleanColor)) {
      setError('Color must be a valid hex value (e.g. #3777FF).')
      return
    }

    setBusy(true)
    try {
      if (isEdit) {
        await departmentsApi.update(department.id, {
          name: cleanName,
          color: cleanColor || null,
          isActive,
          sortOrder: Number(sortOrder) || 0,
          roleIds: selectedRoleIds,
        })
      } else {
        await departmentsApi.create({
          name: cleanName,
          code: code.trim() || undefined,
          color: cleanColor || null,
          isActive,
          sortOrder: Number(sortOrder) || 100,
          roleIds: selectedRoleIds,
        })
      }
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save department.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={isEdit ? `Edit department · ${department.name}` : 'Add department'}
      onClose={onClose}
      onSubmit={handleSubmit}
      confirm={isEdit ? 'Save changes' : 'Create department'}
      error={error}
      busy={busy}
      maxWidth={600}
    >
      <div className="grid g2" style={{ gap: 14 }}>
        <div className="f">
          <label htmlFor="deptName">Department name *</label>
          <input
            id="deptName"
            type="text"
            placeholder="e.g. Sales, Operations, Engineering"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </div>

        <div className="f">
          <label htmlFor="deptCode">
            Code {isEdit ? '(locked)' : '(optional, auto-generated)'}
          </label>
          <input
            id="deptCode"
            type="text"
            placeholder="e.g. SALES"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            disabled={isEdit}
          />
        </div>

        <div className="f">
          <label htmlFor="deptColor">Badge color</label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              type="color"
              aria-label="Pick department color"
              value={/^#[0-9A-Fa-f]{6}$/.test(color) ? color : '#3777FF'}
              onChange={(e) => setColor(e.target.value.toUpperCase())}
              style={{ width: 40, height: 36, padding: 2, cursor: 'pointer' }}
            />
            <input
              id="deptColor"
              type="text"
              placeholder="#3777FF"
              value={color}
              onChange={(e) => setColor(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
            {PRESET_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setColor(hex)}
                aria-label={`Use color ${hex}`}
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: '50%',
                  background: hex,
                  border: color.toUpperCase() === hex ? '2px solid var(--ink)' : '1px solid var(--line)',
                  cursor: 'pointer',
                  padding: 0,
                }}
              />
            ))}
          </div>
        </div>

        <div className="f">
          <label htmlFor="deptSort">Sort order</label>
          <input
            id="deptSort"
            type="number"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
          />
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              marginTop: 10,
              cursor: 'pointer',
              fontSize: 13,
            }}
          >
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            Active (shown in dropdowns)
          </label>
        </div>
      </div>

      <div className="f" style={{ marginTop: 16 }}>
        <label>Allowed portal roles for this department</label>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
            gap: 8,
            padding: 12,
            border: '1px solid var(--line)',
            borderRadius: 10,
            background: 'var(--bg)',
            maxHeight: 220,
            overflowY: 'auto',
          }}
        >
          {allRoles.map((r) => {
            const checked = selectedRoleIds.includes(r.id)
            return (
              <label
                key={r.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 13,
                  cursor: 'pointer',
                  padding: '4px 6px',
                  borderRadius: 6,
                  background: checked ? 'var(--surface)' : 'transparent',
                }}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleRole(r.id)}
                />
                <span>
                  {r.name}
                  <span style={{ color: 'var(--muted)', fontSize: 11, marginLeft: 4 }}>
                    ({r.code})
                  </span>
                </span>
              </label>
            )
          })}
        </div>
      </div>
    </Modal>
  )
}
