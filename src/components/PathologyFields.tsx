'use client'

import type { FieldDef, FieldGroup, FieldValues } from '@/lib/pathologyConfig'

const inputClass =
  'w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-black outline-none transition focus:border-green-600 focus:ring-4 focus:ring-green-100'
const labelClass = 'mb-1 block text-xs font-semibold text-neutral-600'

interface Props {
  groups: FieldGroup[]
  values: FieldValues
  onChange: (key: string, value: string | string[]) => void
}

function FieldInput({
  field,
  value,
  onChange,
}: {
  field: FieldDef
  value: string | string[] | undefined
  onChange: (value: string | string[]) => void
}) {
  if (field.type === 'multi') {
    const picked = Array.isArray(value) ? value : []
    const toggle = (option: string) =>
      onChange(picked.includes(option) ? picked.filter((o) => o !== option) : [...picked, option])

    return (
      <div className="grid grid-cols-1 gap-x-4 gap-y-1.5 md:grid-cols-2">
        {(field.options ?? []).map((option) => (
          <label key={option} className="flex cursor-pointer items-start gap-2 text-sm text-neutral-700">
            <input
              type="checkbox"
              checked={picked.includes(option)}
              onChange={() => toggle(option)}
              className="mt-0.5"
            />
            <span>{option}</span>
          </label>
        ))}
      </div>
    )
  }

  const text = typeof value === 'string' ? value : ''

  if (field.type === 'select') {
    return (
      <select value={text} onChange={(e) => onChange(e.target.value)} className={inputClass}>
        <option value="">-- Selecione --</option>
        {(field.options ?? []).map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    )
  }

  if (field.type === 'textarea') {
    return (
      <textarea
        rows={3}
        value={text}
        onChange={(e) => onChange(e.target.value)}
        placeholder={field.placeholder}
        className={inputClass}
      />
    )
  }

  return (
    <input
      type={field.type === 'date' ? 'date' : 'text'}
      value={text}
      onChange={(e) => onChange(e.target.value)}
      placeholder={field.placeholder}
      className={inputClass}
    />
  )
}

export default function PathologyFields({ groups, values, onChange }: Props) {
  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <div key={group.title}>
          <h3 className="mb-3 border-b border-neutral-200 pb-1 text-sm font-bold text-neutral-800">{group.title}</h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {group.fields.map((field) => (
              <div
                key={field.key}
                className={field.full || field.type === 'multi' || field.type === 'textarea' ? 'md:col-span-2' : ''}
              >
                <label className={labelClass}>{field.label}</label>
                <FieldInput field={field} value={values[field.key]} onChange={(v) => onChange(field.key, v)} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
