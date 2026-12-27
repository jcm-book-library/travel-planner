import { formatWhen, parseWhen } from '../../lib/dates'

interface Props {
  id: string
  value: string
  /** Save was tapped with something in it that can't be read. */
  bad: boolean
  /** What leaving it blank means. */
  blank?: string
  onChange: (text: string) => void
}

/** A date as rough as I like, read back as I type. */
export default function WhenField({ id, value, bad, blank = 'As rough as you like. Leave it blank if you have no idea.', onChange }: Props) {
  const date = parseWhen(value)
  const wrong = bad && !date
  return (
    <>
      <label htmlFor={id}>When</label>
      <input
        id={id}
        className="field"
        autoComplete="off"
        placeholder="14 Mar 2017, Mar 2017, 2017 or about 1998"
        aria-invalid={wrong}
        aria-describedby={`${id}-hint`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <p id={`${id}-hint`} className={wrong ? 'error' : 'small muted'} role={wrong ? 'alert' : undefined}>
        {date
          ? date.visited_on
            ? formatWhen(date, true)
            : blank
          : wrong
            ? "Can't read that, or it hasn't happened yet. Try 14 Mar 2017, Mar 2017, 2017 or about 1998."
            : 'Keep going, or try 14 Mar 2017, Mar 2017, 2017 or about 1998.'}
      </p>
    </>
  )
}
