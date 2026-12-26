import { create } from 'zustand'
import type { GraphNode, GraphEdge } from '../types/domain'

interface GraphStore {
  nodes: GraphNode[]
  edges: GraphEdge[]
  selectedNodeId: string | null
  isLoading: boolean
  // Actions
  setNodes: (nodes: GraphNode[]) => void
  setEdges: (edges: GraphEdge[]) => void
  addNode: (node: GraphNode) => void
  addEdge: (edge: GraphEdge) => void
  removeNode: (nodeId: string) => void
  removeEdge: (edgeId: string) => void
  setSelected: (nodeId: string | null) => void
  setLoading: (loading: boolean) => void
  reset: () => void
}

export const useGraphStore = create<GraphStore>(set => ({
  nodes: [],
  edges: [],
  selectedNodeId: null,
  isLoading: false,

  setNodes: (nodes) => set({ nodes }),
  setEdges: (edges) => set({ edges }),

  addNode: (node) => set(state => ({
    nodes: state.nodes.some(n => n.id === node.id)
      ? state.nodes.map(n => n.id === node.id ? node : n)
      : [...state.nodes, node],
  })),

  addEdge: (edge) => set(state => ({
    edges: state.edges.some(e => e.id === edge.id)
      ? state.edges
      : [...state.edges, edge],
  })),

  removeNode: (nodeId) => set(state => ({
    nodes: state.nodes.filter(n => n.id !== nodeId),
    edges: state.edges.filter(e => e.sourceNodeId !== nodeId && e.targetNodeId !== nodeId),
    selectedNodeId: state.selectedNodeId === nodeId ? null : state.selectedNodeId,
  })),

  removeEdge: (edgeId) => set(state => ({
    edges: state.edges.filter(e => e.id !== edgeId),
  })),

  setSelected: (nodeId) => set({ selectedNodeId: nodeId }),
  setLoading: (loading) => set({ isLoading: loading }),
  reset: () => set({ nodes: [], edges: [], selectedNodeId: null, isLoading: false }),
}))