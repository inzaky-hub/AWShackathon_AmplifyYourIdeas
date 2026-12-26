import type { GraphNode, GraphEdge } from '../../types/domain'

interface NodeDetailPanelProps {
  node: GraphNode | null
  edges: GraphEdge[]
  allNodes: GraphNode[]
}

const TYPE_LABEL: Record<string, string> = {
  Person: 'Personne', Skill: 'Competence', Project: 'Projet',
  Experience: 'Experience', Training: 'Formation', ProofRef: 'Preuve',
  Client: 'Client', Technology: 'Technologie',
}

export function NodeDetailPanel({ node, edges, allNodes }: NodeDetailPanelProps) {
  if (!node) {
    return (
      <div className="p-gutter-md flex items-center justify-center h-full">
        <p className="font-body text-body-sm text-on-surface-variant text-center">Cliquez sur un noeud pour voir ses details</p>
      </div>
    )
  }

  const nodeById = new Map(allNodes.map(n => [n.id, n]))
  const outgoing = edges.filter(e => e.sourceNodeId === node.id)
  const incoming = edges.filter(e => e.targetNodeId === node.id)

  return (
    <div className="p-gutter-md flex flex-col gap-gutter-md">
      <div>
        <span className="font-label text-label-md text-on-surface-variant">{TYPE_LABEL[node.type] ?? node.type}</span>
        <h3 className="font-headline text-headline-md text-on-surface mt-1">{node.label}</h3>
        <p className="font-label text-label-sm text-on-surface-variant mt-1">
          Confirme le {new Date(node.confirmedAt).toLocaleDateString('fr-FR')}
        </p>
      </div>

      {Object.keys(node.properties ?? {}).length > 0 && (
        <div className="bg-surface-container-low rounded-md p-3 flex flex-col gap-1">
          {Object.entries(node.properties).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2">
              <span className="font-label text-label-md text-on-surface-variant">{k}</span>
              <span className="font-body text-body-sm text-on-surface">{String(v)}</span>
            </div>
          ))}
        </div>
      )}

      {outgoing.length > 0 && (
        <div>
          <span className="font-label text-label-md text-on-surface-variant">Relations sortantes</span>
          <div className="flex flex-col gap-1 mt-2">
            {outgoing.map(edge => {
              const target = nodeById.get(edge.targetNodeId)
              return (
                <div key={edge.id} className="flex items-center gap-2 font-body text-body-sm text-on-surface">
                  <span className="text-on-surface-variant font-label text-label-sm bg-surface-container px-1.5 py-0.5 rounded">{edge.label}</span>
                  <span>{target?.label ?? edge.targetNodeId}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {incoming.length > 0 && (
        <div>
          <span className="font-label text-label-md text-on-surface-variant">Relations entrantes</span>
          <div className="flex flex-col gap-1 mt-2">
            {incoming.map(edge => {
              const source = nodeById.get(edge.sourceNodeId)
              return (
                <div key={edge.id} className="flex items-center gap-2 font-body text-body-sm text-on-surface">
                  <span>{source?.label ?? edge.sourceNodeId}</span>
                  <span className="text-on-surface-variant font-label text-label-sm bg-surface-container px-1.5 py-0.5 rounded">{edge.label}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}