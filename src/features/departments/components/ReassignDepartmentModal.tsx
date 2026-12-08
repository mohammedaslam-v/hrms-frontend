import { useState, type FormEvent } from 'react'
import { Modal } from '../../../shared/ui/Modal'
import { departmentsApi } from '../departments.api'
import type { DepartmentRecord } from '../departments.types'

interface ReassignDepartmentModalProps {
  source: DepartmentRecord
  otherDepartments: DepartmentRecord[]
  onClose: () => void
  onDone: (msg: string) => void
}

export function ReassignDepartmentModal({
  source,
  otherDepartments,
  onClose,
  onDone,
}: ReassignDepartmentModalProps) {
  const activeTargets = otherDepartments.filter((d) => d.id !== source.id && d.isActive)
  const [targetId, setTargetId] = useState<string>(
    activeTargets[0] ? String(activeTargets[0].id) : '',
  )
  const [deleteSource, setDeleteSource] = useState<boolean>(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const targetDepartmentId = targetId ? Number(targetId) : null
      const res = await departmentsApi.reassign(source.id, targetDepartmentId, deleteSource)
      onDone(
        `Moved ${res.movedEmployees} employee(s) and ${res.movedAdmins} admin(s)${
          res.deleted ? ` and deleted "${source.name}"` : ''
        }.`,
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reassign department.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={`Reassign · ${source.name}`}
      onClose={onClose}
      onSubmit={handleSubmit}
      confirm={deleteSource ? 'Move & delete department' : 'Move members'}
      error={error}
      busy={busy}
      maxWidth={480}
    >
      <p style={{ marginTop: 0, fontSize: 13, color: 'var(--muted)' }}>
        <strong>{source.name}</strong> currently has{' '}
        <strong>{source.employeeCount}</strong> employee(s) and{' '}
        <strong>{source.adminCount}</strong> admin account(s). Choose where to move them:
      </p>

      <div className="f" style={{ marginTop: 12 }}>
        <label htmlFor="targetDept">Move to department</label>
        <select
          id="targetDept"
          value={targetId}
          onChange={(e) => setTargetId(e.target.value)}
        >
          <option value="">Unassigned (No department)</option>
          {activeTargets.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </div>

      <label
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          marginTop: 14,
          fontSize: 13,
          cursor: 'pointer',
        }}
      >
        <input
          type="checkbox"
          checked={deleteSource}
          onChange={(e) => setDeleteSource(e.target.checked)}
        />
        Also delete "{source.name}" after moving everyone
      </label>
    </Modal>
  )
}
