import { PageHeader } from '../components/PageHeader'
import { VERSIONS } from './changelog'

// "**bold**" is the only inline format used in the changelog: the odd pieces are the bold ones.
function RichText({ text }: { text: string }) {
  return text.split('**').map((piece, i) => (i % 2 === 1 ? <strong key={i} className="font-semibold text-on-surface">{piece}</strong> : piece))
}

export function NovedadesPage() {
  return (
    <div className="min-h-dvh w-full max-w-[430px] mx-auto flex flex-col">
      <PageHeader title="Novedades" />
      <main className="flex-1 px-lg pt-lg pb-2xl flex flex-col gap-2xl">
        {VERSIONS.map((version) => (
          <section key={version.title} className="flex flex-col gap-lg">
            <h2 className="text-title-lg text-primary">Versión {version.title}</h2>
            {version.sections.map((section) => (
              <div key={section.title} className="flex flex-col gap-sm">
                <h3 className="font-title text-title-md">{section.title}</h3>
                <ul className="list-disc pl-lg flex flex-col gap-sm text-body-md text-on-surface-variant marker:text-outline">
                  {section.items.map((item) => (
                    <li key={item}><RichText text={item} /></li>
                  ))}
                </ul>
              </div>
            ))}
          </section>
        ))}
      </main>
    </div>
  )
}
