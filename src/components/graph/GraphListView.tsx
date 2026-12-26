import type { GraphNode, GraphEdge } from '../../types/domain'

interface GraphListViewProps {
  nodes: GraphNode[]
  edges: GraphEdge[]
  selectedNodeId: string | null
  onNodeClick: (nodeId: string) => void
}

const TYPE_LABEL: Record<string, string> = {
  Person: 'Personne', Skill: 'Competence', Project: 'Projet',
  Experience: 'Experience', Training: 'Formation', ProofRef: 'Preuve',
  Client: 'Client', Technology: 'Technologie',
}

export function GraphListView({ nodes, edges, selectedNodeId, onNodeClick }: GraphListViewProps) {
  const edgeCount = (nodeId: string) => edges.filter(e => e.sourceNodeId === nodeId || e.targetNodeId === nodeId).length

  return (
    <div className="overflow-auto">
      <table className="w-full border-collapse" role="table" aria-label="Noeuds du graphe de parcours">
        <thead>
          <tr className="border-b border-outline">
            <th scope="col" className="text-left px-3 py-2 font-label text-label-md text-on-surface-variant">Label</th>
            <th scope="col" className="text-left px-3 py-2 font-label text-label-md text-on-surface-variant">Type</th>
            <th scope="col" className="text-right px-3 py-2 font-label text-label-md text-on-surface-variant">Connexions</th>
          </tr>
        </thead>
        <tbody>
          {nodes.map(node => (
            <tr
              key={node.id}
              role="row"
              aria-selected={node.id === selectedNodeId}
              onClick={() => onNodeClick(node.id)}
              className={`border-b border-outline-variant cursor-pointer transition-colors duration-state-change ${node.id === selectedNodeId ? 'bg-primary-container' : 'hover:bg-surface-container'}`}
            >
              <td className="px-3 py-2 font-body text-body-md text-on-surface">{node.label}</td>
              <td className="px-3 py-2">
                <span className="font-label text-label-md text-on-surface-variant">{TYPE_LABEL[node.type] ?? node.type}</span>
              </td>
              <td className="px-3 py-2 text-right font-label text-label-md text-on-surface-variant tabular-nums">{edgeCount(node.id)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {nodes.length === 0 && (
        <p className="text-center py-8 font-body text-body-md text-on-surface-variant">Aucun noeud dans le graphe.</p>
      )}
    </div>
  )
}