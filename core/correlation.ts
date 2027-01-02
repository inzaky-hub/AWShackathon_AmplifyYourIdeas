export type Kind = 'practice' | 'certification' | 'declared' | 'learning'
export interface Evidence { id: string; source: string; kind: Kind; title: string; url?: string | null }
export interface Skill { id: string; name: string; aliases: string[] }
export interface Link { evidence_id: string; skill_id: string; quote: string; status: 'proposed' | 'confirmed' | 'rejected' }
export type Status = 'proven' | 'to_confirm' | 'missing'

const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

/** Une ligne par compétence : statut, solidité et preuves citables. */
export function skillMap(skills: Skill[], links: Link[], evidence: Evidence[]) {
  const byId = new Map(evidence.map(e => [e.id, e]))
  return skills.map(skill => {
    const proofs = links
      .filter(l => l.skill_id === skill.id && l.status !== 'rejected')
      .flatMap(l => { const e = byId.get(l.evidence_id); return e ? [{ ...e, quote: l.quote, confirmed: l.status === 'confirmed' }] : [] })
    const solid = proofs.filter(p => p.confirmed && (p.kind === 'practice' || p.kind === 'certification'))
    const status: Status = solid.length ? 'proven' : proofs.length ? 'to_confirm' : 'missing'
    const strength = !solid.length ? 'weak' : new Set(solid.map(p => p.source)).size > 1 ? 'strong' : 'medium'
    return { skill, status, strength, proofs }
  })
}

/** Compare les exigences extraites d'une offre à la carte. */
export function matchOffer(required: string[], map: ReturnType<typeof skillMap>) {
  return required.map(requirement => {
    const hit = map.find(row => [row.skill.name, ...row.skill.aliases].some(n => norm(n) === norm(requirement)))
    return { requirement, status: hit?.status ?? ('missing' as Status), proofs: hit?.proofs ?? [] }
  })
}
