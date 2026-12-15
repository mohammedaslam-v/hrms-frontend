import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { PageHero } from '../../../shared/ui/PageHero'
import { Toast, type ToastMessage } from '../../../shared/ui/Toast'
import { employeeFormApi } from '../api/employee-form.api'
import { EMPLOYEE_CATEGORIES } from '../../../shared/lib/categories'
import { PersonalRoleCard } from '../components/PersonalRoleCard'
import { SalaryStructureCard } from '../components/SalaryStructureCard'
import { WorkScheduleCard } from '../components/WorkScheduleCard'
import type {
  CreateEmployeeRequestDto,
  EmployeeFormState,
  EmployeeMetaDto,
} from '../types/employee-form.types'

const DEFAULT_META: EmployeeMetaDto = {
  departments: ['Tech', 'Marketing', 'Sales', 'Curriculum', 'Operations', 'Leadership', 'People', 'HR'],
  departmentOptions: [],
  categories: [...EMPLOYEE_CATEGORIES],
  roles: [],
  departmentRoles: [],
  managers: [],
  workStates: ['Karnataka', 'Maharashtra', 'Telangana', 'Delhi', 'Tamil Nadu'],
  workModes: ['WFH', 'WFO', 'Hybrid'],
  esopVestingOptions: ['4 yr · 1 yr cliff', '3 yr · no cliff', 'Custom'],
  nextEmployeeCode: '762',
}

const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function AddEmployeePage() {
  const navigate = useNavigate()
  const todayIso = new Date().toISOString().split('T')[0]

  const [meta, setMeta] = useState<EmployeeMetaDto>(DEFAULT_META)
  const [loadingMeta, setLoadingMeta] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [toast, setToast] = useState<ToastMessage | null>(null)

  const [form, setForm] = useState<EmployeeFormState>({
    fullName: '',
    employeeCode: '762',
    title: '',
    employmentType: 'Employee',
    category: '',
    department: 'Tech',
    departmentId: '',
    newDepartmentName: '',
    roleId: '',
    hrmsRole: 'employee',
    managerId: '',
    dateOfJoining: todayIso,
    dateOfLeaving: '',
    dateOfBirth: '',
    workEmail: '',
    phone: '',
    pan: '',
    uan: '',
    workState: 'Karnataka',
    openingLeave: 0,

    ctc: 900000,
    payCycle: 'Monthly',
    salaryOverride: null,

    workMode: 'WFO',
    shiftStart: '10:00',
    shiftEnd: '19:00',
    workingDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  })

  useEffect(() => {
    let active = true
    employeeFormApi
      .fetchMeta()
      .then((data) => {
        if (!active) return
        setMeta(data)
        setForm((prev) => {
          const deptOpts = data.departmentOptions ?? []
          const defaultDept =
            deptOpts.find((d) => d.name.toLowerCase() === prev.department.toLowerCase()) ??
            deptOpts[0]

          const nextDeptId = defaultDept ? String(defaultDept.id) : prev.departmentId
          const nextDept = defaultDept ? defaultDept.name : prev.department

          const mappedForDept = (data.departmentRoles ?? []).filter(
            (dr) => defaultDept && dr.departmentId === defaultDept.id,
          )
          const nextRoleId =
            prev.roleId ||
            (mappedForDept[0] ? String(mappedForDept[0].roleId) : '')

          const nextCode =
            data.nextEmployeeCode && (prev.employeeCode === '' || prev.employeeCode === '762')
              ? data.nextEmployeeCode
              : prev.employeeCode

          return {
            ...prev,
            department: nextDept,
            departmentId: nextDeptId,
            roleId: nextRoleId,
            employeeCode: nextCode,
          }
        })
      })
      .catch((err) => {
        console.error('Failed to load employee meta:', err)
      })
      .finally(() => {
        if (active) setLoadingMeta(false)
      })

    return () => {
      active = false
    }
  }, [])

  const handleChange = <K extends keyof EmployeeFormState>(
    field: K,
    value: EmployeeFormState[K],
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async () => {
    const trimmedName = form.fullName.trim()
    const trimmedEmail = form.workEmail.trim()

    if (!trimmedName) {
      setToast({ text: 'A candidate name is required.', tone: 'bad' })
      return
    }

    if (!form.ctc || form.ctc <= 0) {
      setToast({ text: 'Annual CTC must be a positive number.', tone: 'bad' })
      return
    }

    if (form.salaryOverride && form.salaryOverride.specialM < 0) {
      setToast({
        text: 'The salary components add up to more than the CTC — Special allowance would be negative.',
        tone: 'bad',
      })
      return
    }

    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setToast({ text: 'Please provide a valid email address.', tone: 'bad' })
      return
    }

    if (!form.dateOfJoining) {
      setToast({ text: 'Date of joining is required.', tone: 'bad' })
      return
    }

    if (form.pan && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/i.test(form.pan.trim())) {
      setToast({ text: 'PAN must be 10 alphanumeric characters (e.g. ABCDE1234F).', tone: 'bad' })
      return
    }

    if (form.departmentId === '__other__' && !form.newDepartmentName.trim()) {
      setToast({ text: 'Please enter the new department name.', tone: 'bad' })
      return
    }

    // Weekly off is all days that are NOT selected in workingDays
    const weeklyOff = ALL_DAYS.filter((d) => !form.workingDays.includes(d))

    const isOtherDept = form.departmentId === '__other__'
    const parsedDeptId = !isOtherDept && form.departmentId ? Number(form.departmentId) : null
    const parsedRoleId = form.roleId ? Number(form.roleId) : null

    const payload: CreateEmployeeRequestDto = {
      fullName: trimmedName,
      employeeCode: form.employeeCode.trim() ? form.employeeCode.trim().toUpperCase() : undefined,
      title: form.title.trim() || 'Associate',
      department: isOtherDept ? form.newDepartmentName.trim() : form.department,
      departmentId: parsedDeptId && Number.isFinite(parsedDeptId) ? parsedDeptId : null,
      newDepartmentName: isOtherDept ? form.newDepartmentName.trim() : null,
      roleId: parsedRoleId && Number.isFinite(parsedRoleId) ? parsedRoleId : null,
      managerId: form.managerId ? Number(form.managerId) : null,
      dateOfJoining: form.dateOfJoining,
      dateOfLeaving: form.dateOfLeaving || null,
      dateOfBirth: form.dateOfBirth || null,
      workEmail: trimmedEmail.toLowerCase(),
      phone: form.phone.trim() || null,
      pan: form.pan ? form.pan.trim().toUpperCase() : null,
      uan: form.uan ? form.uan.trim() : null,
      workState: form.workState,
      openingLeave: form.openingLeave,
      employmentType: form.employmentType || 'Employee',
      category: form.category || null,
      hrmsRole: form.hrmsRole || 'employee',

      ctc: form.ctc,
      // Only when HR changed something; otherwise payroll keeps the formula.
      components: form.salaryOverride ?? undefined,

      workMode: form.workMode,
      shiftStart: form.shiftStart ? `${form.shiftStart}:00` : '10:00:00',
      shiftEnd: form.shiftEnd ? `${form.shiftEnd}:00` : '19:00:00',
      weeklyOff: weeklyOff.length > 0 ? weeklyOff : ['Sun'],
    }

    try {
      setSubmitting(true)
      const res = await employeeFormApi.createEmployee(payload)
      setToast({
        // Linking keeps their existing portal password; saying a new account
        // was created would send HR off to hand out a password that is wrong.
        text: res.linkedExistingAccount
          ? `${res.fullName} added — ${res.employeeCode}. Linked to their existing portal login; password unchanged.`
          : `${res.fullName} added — ${res.employeeCode}. Account created in admins. Leave starts accruing at 2 days/month.`,
        tone: 'good',
      })
      setTimeout(() => {
        navigate('/team')
      }, 1500)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save employee.'
      setToast({ text: msg, tone: 'bad' })
    } finally {
      setSubmitting(false)
    }
  }

  const handleCancel = () => {
    navigate('/team')
  }

  return (
    <>
      <PageHero
        navKey="add"
        title="Add employee"
        eyebrow="Onboard a new team member · identity, compensation & work schedule"
      />

      {loadingMeta ? (
        <div className="card" style={{ padding: '36px', textAlign: 'center', color: 'var(--muted2)' }}>
          Loading form configuration…
        </div>
      ) : (
        <section className="view" id="v-add" style={{ display: 'block' }}>
          <div className="grid g2">
            <div className="card">
              <PersonalRoleCard
                form={form}
                meta={meta}
                onChange={handleChange}
              />
              <SalaryStructureCard
                form={form}
                meta={meta}
                onChange={handleChange}
              />
            </div>

            <WorkScheduleCard
              form={form}
              meta={meta}
              submitting={submitting}
              onChange={handleChange}
              onSubmit={handleSubmit}
              onCancel={handleCancel}
            />
          </div>
        </section>
      )}

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </>
  )
}
