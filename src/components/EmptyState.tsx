import { Pulpo } from './Pulpo'

/** Nothing to show yet. `goodNews`: it is better that way, so the octopus is happy about it. */
export function EmptyState({ title, text, goodNews = false }: { title: string; text: string; goodNews?: boolean }) {
  return (
    <div role="status" className="flex flex-col items-center gap-md text-center py-2xl">
      <Pulpo mood={goodNews ? 'party' : 'normal'} className="max-w-[220px]" />
      <h2 className="text-title-lg">{title}</h2>
      <p className="text-body-md text-on-surface-variant max-w-[300px]">{text}</p>
    </div>
  )
}
