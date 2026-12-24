interface Props {
  id: string
  value: string
  bad: boolean
  onChange: (v: string) => void
}

export default function YearsField({ id, value, bad, onChange }: Props) {
  return (
    <>
      <label htmlFor={id}>Years</label>
      <input
        id={id}
        className="field"
        inputMode="text"
        placeholder="e.g. 2014, 2019 (optional)"
        aria-invalid={bad}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {bad && (
        <p className="error" role="alert">
          Use four-digit years up to this year, like 2014, 2019.
        </p>
      )}
    </>
  )
}
