import source from '../../CHANGELOG.md?raw'

export interface Version {
  title: string
  sections: { title: string; items: string[] }[]
}

// CHANGELOG.md is the only place where the news are written. It only uses "## version", "### section"
// and "- item" lines; anything else (title, introduction) is for whoever reads the file.
function parse(text: string): Version[] {
  const versions: Version[] = []
  for (const line of text.split('\n')) {
    if (line.startsWith('## ')) versions.push({ title: line.slice(3).trim(), sections: [] })
    else if (line.startsWith('### ')) versions.at(-1)?.sections.push({ title: line.slice(4).trim(), items: [] })
    else if (line.startsWith('- ')) versions.at(-1)?.sections.at(-1)?.items.push(line.slice(2).trim())
  }
  return versions
}

export const VERSIONS = parse(source)
