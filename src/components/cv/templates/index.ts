import type { CVDocument } from '../../../types/domain'
import { createElement, type ReactElement } from 'react'
import { type DocumentProps } from '@react-pdf/renderer'
import { MinimalTemplate } from './MinimalTemplate'
import { ModernTemplate }  from './ModernTemplate'
import { CompactTemplate } from './CompactTemplate'

export { MinimalTemplate } from './MinimalTemplate'
export { ModernTemplate }  from './ModernTemplate'
export { CompactTemplate } from './CompactTemplate'
export { escapeText, formatDateRange } from './helpers'

interface TemplateProps { doc: CVDocument }
type TemplateFn = (props: TemplateProps) => ReactElement

const TEMPLATES: Record<CVDocument['template'], TemplateFn> = {
  minimal: MinimalTemplate,
  modern:  ModernTemplate,
  compact: CompactTemplate,
}

export function getTemplate(id: CVDocument['template']): TemplateFn {
  return TEMPLATES[id] ?? MinimalTemplate
}

export function renderTemplate(doc: CVDocument): ReactElement<DocumentProps> {
  return createElement(getTemplate(doc.template), { doc }) as ReactElement<DocumentProps>
}
