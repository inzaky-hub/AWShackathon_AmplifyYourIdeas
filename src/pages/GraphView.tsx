import { useState } from 'react'
import { GraphVisualizer } from '../components/graph/GraphVisualizer'
import { GraphListView } from '../components/graph/GraphListView'
import { NodeDetailPanel } from '../components/graph/NodeDetailPanel'
import { useGraphStore } from '../stores/graphStore'
import type { GraphNode, GraphEdge } from '../types/domain'
import { nanoid } from 'nanoid'

// Sample graph data for demonstration
const SAMPLE_NODES: GraphNode[] = [
  { id: 'p1', ownerId: 'demo', type: 'Person', label: 'Amadou Diallo', properties: {}, createdAt: new Date().toISOString(), confirmedAt: new Date().toISOString() },
  { id: 's1', ownerId: 'demo', type: 'Skill', label: 'Analyse financiere', properties: {}, createdAt: new Date().toISOString(), confirmedAt: new Date().toISOString() },
  { id: 's2', ownerId: 'demo', type: 'Skill', label: 'Negociation', properties: {}, createdAt: new Date().toISOString(), confirmedAt: new Date().toISOString() },
  { id: 's3', ownerId: 'demo', type: 'Skill', label: 'Tresorerie', properties: {}, createdAt: new Date().toISOString(), confirmedAt: new Date().toISOString() },
  { id: 't1', ownerId: 'demo', type: 'Technology', label: 'Excel', properties: {}, createdAt: new Date().toISOString(), confirmedAt: new Date().toISOString() },
  { id: 't2', ownerId: 'demo', type: 'Technology', label: 'Power BI', properties: {}, createdAt: new Date().toISOString(), confirmedAt: new Date().toISOString() },
  { id: 'e1', ownerId: 'demo', type: 'Experience', label: 'Responsable financier', properties: { startDate: '2022-01', endDate: '2026-12', organization: 'Horizon' }, createdAt: new Date().toISOString(), confirmedAt: new Date().toISOString() },
  { id: 'c1', ownerId: 'demo', type: 'Client', label: 'Horizon Consulting', properties: {}, createdAt: new Date().toISOString(), confirmedAt: new Date().toISOString() },
  { id: 'pr1', ownerId: 'demo', type: 'ProofRef', label: 'Note reunion', properties: {}, createdAt: new Date().toISOString(), confirmedAt: new Date().toISOString() },
]

const SAMPLE_EDGES: GraphEdge[] = [
  { id: nanoid(), ownerId: 'demo', sourceNodeId: 'p1', targetNodeId: 'e1', label: 'employed_by', createdAt: new Date().toISOString() },
  { id: nanoid(), ownerId: 'demo', sourceNodeId: 'e1', targetNodeId: 'c1', label: 'employed_by', createdAt: new Date().toISOString() },
  { id: nanoid(), ownerId: 'demo', sourceNodeId: 'pr1', targetNodeId: 's1', label: 'proves', createdAt: new Date().toISOString() },
  { id: nanoid(), ownerId: 'demo', sourceNodeId: 'pr1', targetNodeId: 's2', label: 'proves', createdAt: new Date().toISOString() },
  { id: nanoid(), ownerId: 'demo', sourceNodeId: 's1', targetNodeId: 'e1', label: 'belongs_to', createdAt: new Date().toISOString() },
  { id: nanoid(), ownerId: 'demo', sourceNodeId: 't1', targetNodeId: 'e1', label: 'used_in', createdAt: new Date().toISOString() },
  { id: nanoid(), ownerId: 'demo', sourceNodeId: 't2', targetNodeId: 'e1', label: 'used_in', createdAt: new Date().toISOString() },
  { id: nanoid(), ownerId: 'demo', sourceNodeId: 's3', targetNodeId: 'e1', label: 'belongs_to', createdAt: new Date().toISOString() },
]

export function GraphView() {
  const [listMode, setListMode] = useState(false)
  const { selectedNodeId, setSelected } = useGraphStore()

  // Use sample data until AppSync is wired (task 16)
  const nodes = SAMPLE_NODES
  const edges = SAMPLE_EDGES

  const selectedNode = nodes.find(n => n.id === selectedNodeId) ?? null

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-gutter-md py-3 border-b border-outline bg-surface">
        <div>
          <h1 className="font-headline text-headline-md text-on-surface">Mon parcours</h1>
          <p className="font-body text-body-sm text-on-surface-variant">{nodes.length} noeuds, {edges.length} connexions</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center p-0.5 bg-surface-container rounded border border-outline-variant">
            <button type="button" aria-label="Vue graphe" aria-pressed={!listMode}
              onClick={() => setListMode(false)}
              className={`p-1.5 rounded-sm transition-colors ${!listMode ? 'bg-surface text-on-surface shadow-card' : 'text-on-surface-variant hover:text-on-surface'}`}>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">hub</span>
            </button>
            <button type="button" aria-label="Vue liste" aria-pressed={listMode}
              onClick={() => setListMode(true)}
              className={`p-1.5 rounded-sm transition-colors ${listMode ? 'bg-surface text-on-surface shadow-card' : 'text-on-surface-variant hover:text-on-surface'}`}>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">list</span>
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 overflow-auto">
          {listMode ? (
            <GraphListView nodes={nodes} edges={edges} selectedNodeId={selectedNodeId} onNodeClick={setSelected} />
          ) : (
            <GraphVisualizer nodes={nodes} edges={edges} selectedNodeId={selectedNodeId} onNodeClick={setSelected} />
          )}
        </div>

        {/* Detail panel */}
        {selectedNodeId && (
          <div className="w-[280px] border-l border-outline bg-surface flex-shrink-0 overflow-auto">
            <div className="flex items-center justify-between px-gutter-md py-3 border-b border-outline">
              <span className="font-label text-label-md text-on-surface-variant">Detail</span>
              <button type="button" onClick={() => setSelected(null)} aria-label="Fermer" className="p-1 rounded text-on-surface-variant hover:bg-surface-container">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
              </button>
            </div>
            <NodeDetailPanel node={selectedNode} edges={edges} allNodes={nodes} />
          </div>
        )}
      </div>
    </div>
  )
}