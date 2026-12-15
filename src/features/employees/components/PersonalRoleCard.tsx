import type { EmployeeFormState, EmployeeMetaDto } from '../types/employee-form.types'
import { MaskedInput } from '../../../shared/ui/MaskedField'
import { EMPLOYEE_CATEGORIES } from '../../../shared/lib/categories'
import { SearchableManagerSelect } from './SearchableManagerSelect'

interface PersonalRoleCardProps {
  form: EmployeeFormState
  meta: EmployeeMetaDto
  onChange: <K extends keyof EmployeeFormState>(field: K, value: EmployeeFormState[K]) => void
}

export function PersonalRoleCard({ form, meta, onChange }: PersonalRoleCardProps) {
  const deptOptions = meta.departmentOptions ?? []
  const allRoles = meta.roles ?? []
  const deptRoles = meta.departmentRoles ?? []

  const selectedDeptIdNum =
    form.departmentId && form.departmentId !== '__other__' ? Number(form.departmentId) : null

  const mappedRoleIds = new Set(
    selectedDeptIdNum
      ? deptRoles.filter((dr) => dr.departmentId === selectedDeptIdNum).map((dr) => dr.roleId)
      : [],
  )
  const mappedRoles = allRoles.filter((r) => mappedRoleIds.has(r.id))
  const otherRoles = allRoles.filter((r) => !mappedRoleIds.has(r.id))

  const handleDepartmentSelect = (val: string) => {
    onChange('departmentId', val)
    if (val === '__other__') {
      onChange('department', '')
      return
    }
    const chosen = deptOptions.find((d) => String(d.id) === val)
    onChange('department', chosen?.name ?? '')
    onChange('newDepartmentName', '')

    // If the currently chosen role isn't mapped to the newly selected department,
    // default to the first mapped role for that department.
    const nextMapped = deptRoles.filter((dr) => String(dr.departmentId) === val)
    if (nextMapped.length > 0) {
      const stillValid = nextMapped.some((dr) => String(dr.roleId) === form.roleId)
      if (!stillValid) {
        onChange('roleId', String(nextMapped[0].roleId))
      }
    }
  }

  return (
    <>
      <div className="formhead">Personal &amp; role</div>
      <div className="grid g2">
        <div className="f">
          <label>Full name *</label>
          <input
            id="nName"
            type="text"
            placeholder="e.g. Ananya Rao"
            value={form.fullName}
            onChange={(e) => onChange('fullName', e.target.value)}
            required
          />
        </div>

        <div className="f">
          <label>Employee code</label>
          <input
            id="nEmpCode"
            type="text"
            placeholder="e.g. 762"
            value={form.employeeCode || ''}
            onChange={(e) => onChange('employeeCode', e.target.value.toUpperCase())}
          />
        </div>

        <div className="f">
          <label>Title</label>
          <input
            id="nTitle"
            type="text"
            placeholder="e.g. Growth Marketer"
            value={form.title}
            onChange={(e) => onChange('title', e.target.value)}
          />
        </div>

        <div className="f">
          <label>Type *</label>
          <select
            id="nType"
            value={form.employmentType}
            onChange={(e) => onChange('employmentType', e.target.value)}
          >
            <option value="Employee">Employee</option>
            <option value="Probation">Probation</option>
            <option value="Contractor">Contractor</option>
          </select>
        </div>

        <div className="f">
          <label htmlFor="nDept">Department</label>
          <select
            id="nDept"
            value={form.departmentId}
            onChange={(e) => handleDepartmentSelect(e.target.value)}
          >
            {deptOptions.length > 0 ? (
              deptOptions.map((dept) => (
                <option key={dept.id} value={String(dept.id)}>
                  {dept.name}
                </option>
              ))
            ) : (
              meta.departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))
            )}
            <option value="__other__">+ Other (Add new department)</option>
          </select>
        </div>

        {form.departmentId === '__other__' && (
          <div className="f">
            <label htmlFor="nNewDept">New department name *</label>
            <input
              id="nNewDept"
              type="text"
              placeholder="e.g. Data Science"
              value={form.newDepartmentName}
              onChange={(e) => onChange('newDepartmentName', e.target.value)}
              required
            />
          </div>
        )}

        <div className="f">
          <label htmlFor="nCategory">Category</label>
          <select
            id="nCategory"
            value={form.category}
            onChange={(e) => onChange('category', e.target.value)}
          >
            <option value="">Not assigned</option>
            {(meta.categories && meta.categories.length > 0
              ? meta.categories
              : EMPLOYEE_CATEGORIES
            ).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="f">
          <label htmlFor="nPortalRole">Portal role (Admin panel)</label>
          <select
            id="nPortalRole"
            value={form.roleId}
            onChange={(e) => onChange('roleId', e.target.value)}
          >
            <option value="">Default (CSR / Admin)</option>
            {mappedRoles.length > 0 ? (
              <>
                <optgroup label="Mapped to department">
                  {mappedRoles.map((r) => (
                    <option key={r.id} value={String(r.id)}>
                      {r.name} ({r.code})
                    </option>
                  ))}
                </optgroup>
                {otherRoles.length > 0 && (
                  <optgroup label="Other roles">
                    {otherRoles.map((r) => (
                      <option key={r.id} value={String(r.id)}>
                        {r.name} ({r.code})
                      </option>
                    ))}
                  </optgroup>
                )}
              </>
            ) : (
              allRoles.map((r) => (
                <option key={r.id} value={String(r.id)}>
                  {r.name} ({r.code})
                </option>
              ))
            )}
          </select>
        </div>

        <div className="f">
          <label htmlFor="nHrmsRole">HRMS access *</label>
          <select
            id="nHrmsRole"
            value={form.hrmsRole}
            onChange={(e) => onChange('hrmsRole', e.target.value as 'employee' | 'admin')}
          >
            <option value="employee">Employee</option>
            <option value="admin">Admin</option>
          </select>
        </div>

        <div className="f">
          <label>Reporting manager</label>
          <SearchableManagerSelect
            id="mgrSelect"
            value={form.managerId}
            onChange={(id) => onChange('managerId', id)}
            managers={meta.managers}
          />
        </div>

        <div className="f">
          <label>Date of joining *</label>
          <input
            id="nDoj"
            type="date"
            value={form.dateOfJoining}
            onChange={(e) => onChange('dateOfJoining', e.target.value)}
            required
          />
        </div>

        <div className="f">
          <label>Date of leaving</label>
          <input
            id="nDol"
            type="date"
            value={form.dateOfLeaving}
            onChange={(e) => onChange('dateOfLeaving', e.target.value)}
          />
        </div>

        <div className="f">
          <label>Date of birth *</label>
          <input
            id="nDob"
            type="date"
            value={form.dateOfBirth}
            onChange={(e) => onChange('dateOfBirth', e.target.value)}
            max={new Date().toISOString().split('T')[0]}
          />
        </div>

        <div className="f">
          <label>Email *</label>
          <input
            id="nEmail"
            type="email"
            placeholder="name@bambinos.live"
            value={form.workEmail}
            onChange={(e) => onChange('workEmail', e.target.value)}
            required
          />
        </div>

        <div className="f">
          <label>Phone</label>
          <input
            id="nPhone"
            type="tel"
            placeholder="+91 …"
            value={form.phone}
            onChange={(e) => onChange('phone', e.target.value)}
          />
        </div>

        <div className="f">
          <label htmlFor="nPan">PAN</label>
          <MaskedInput
            id="nPan"
            label="PAN"
            placeholder="ABCDE1234F"
            maxLength={10}
            style={{ textTransform: 'uppercase' }}
            value={form.pan}
            onChange={(e) => onChange('pan', e.target.value.toUpperCase())}
          />
        </div>

        <div className="f">
          <label htmlFor="nUan">UAN (provident fund)</label>
          <MaskedInput
            id="nUan"
            label="UAN"
            placeholder="12 digits"
            maxLength={12}
            value={form.uan}
            onChange={(e) => onChange('uan', e.target.value)}
          />
        </div>

        <div className="f">
          <label>Work location</label>
          <input
            id="nState"
            type="text"
            placeholder="e.g. Karnataka, Bangalore, Delhi"
            value={form.workState}
            onChange={(e) => onChange('workState', e.target.value)}
          />
        </div>

        <div className="f">
          <label>Opening leave balance</label>
          <input
            id="nLeave"
            type="number"
            min={0}
            step={0.5}
            value={form.openingLeave}
            onChange={(e) => onChange('openingLeave', Number(e.target.value) || 0)}
          />
        </div>
      </div>
    </>
  )
}
