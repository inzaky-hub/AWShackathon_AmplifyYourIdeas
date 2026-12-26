import { useEffect, useRef, useState } from 'react'
import * as d3 from 'd3'
import type { GraphNode, GraphEdge, NodeType } from '../../types/domain'

const NODE_COLORS: Record<NodeType, string> = {
  Person:      '#1D1D1F',
  Skill:       '#0071E3',
  Project:     '#34C759',
  Experience:  '#FF9500',
  Training:    '#AF52DE',
  Client:      '#5AC8FA',
  Technology:  '#8E8E93',
  ProofRef:    '#FFFFFF',
}

const NODE_RADIUS = 8

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyNode = any

interface SimLink {
  id: string
  label: string
  source: AnyNode
  target: AnyNode
}

interface GraphVisualizerProps {
  nodes: GraphNode[]
  edges: GraphEdge[]
  selectedNodeId: string | null
  onNodeClick: (nodeId: string) => void
}

export function GraphVisualizer({ nodes, edges, selectedNodeId, onNodeClick }: GraphVisualizerProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [dimensions, setDimensions] = useState({ w: 800, h: 600 })

  useEffect(() => {
    const observer = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect
      setDimensions({ w: Math.max(400, width), h: Math.max(400, height) })
    })
    if (svgRef.current?.parentElement) observer.observe(svgRef.current.parentElement)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!svgRef.current || nodes.length === 0) return
    const { w, h } = dimensions

    const svg = d3.select(svgRef.current)
    svg.selectAll('*').remove()

    const g = svg.append('g')
    svg.call(
      d3.zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.25, 4])
        .on('zoom', event => g.attr('transform', event.transform))
    )

    svg.append('defs').append('marker')
      .attr('id', 'arrow')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', NODE_RADIUS + 10)
      .attr('refY', 0)
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', '#C7C7CC')

    const simNodes: AnyNode[] = nodes.map(n => ({ ...n }))
    const nodeById = new Map(simNodes.map((n: AnyNode) => [n.id, n]))

    const simLinks: SimLink[] = edges
      .filter(e => nodeById.has(e.sourceNodeId) && nodeById.has(e.targetNodeId))
      .map(e => ({ id: e.id, source: nodeById.get(e.sourceNodeId), target: nodeById.get(e.targetNodeId), label: e.label }))

    const sim = d3.forceSimulation(simNodes)
      .force('link', d3.forceLink(simLinks).id((d: AnyNode) => d.id).distance(80))
      .force('charge', d3.forceManyBody().strength(-200))
      .force('center', d3.forceCenter(w / 2, h / 2))
      .force('collision', d3.forceCollide(NODE_RADIUS * 2.5))

    const link = g.append('g').selectAll('line')
      .data(simLinks)
      .join('line')
      .attr('stroke', '#E5E5EA')
      .attr('stroke-width', 1.5)
      .attr('marker-end', 'url(#arrow)')

    const linkLabel = g.append('g').selectAll('text')
      .data(simLinks)
      .join('text')
      .attr('font-size', '10')
      .attr('fill', '#8E8E93')
      .attr('text-anchor', 'middle')
      .text((d: SimLink) => d.label)

    const node = g.append('g').selectAll('g')
      .data(simNodes)
      .join('g')
      .attr('cursor', 'pointer')
      .on('click', (_event: MouseEvent, d: AnyNode) => onNodeClick(d.id))
      .call(
        d3.drag<SVGGElement, AnyNode>()
          .on('start', (event: AnyNode, d: AnyNode) => { if (!event.active) sim.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y })
          .on('drag', (event: AnyNode, d: AnyNode) => { d.fx = event.x; d.fy = event.y })
          .on('end', (event: AnyNode, d: AnyNode) => { if (!event.active) sim.alphaTarget(0); d.fx = null; d.fy = null })
      )

    node.append('circle')
      .attr('r', NODE_RADIUS)
      .attr('fill', (d: AnyNode) => NODE_COLORS[d.type as NodeType] ?? '#8E8E93')
      .attr('stroke', (d: AnyNode) => d.id === selectedNodeId ? '#0071E3' : d.type === 'ProofRef' ? '#C7C7CC' : 'transparent')
      .attr('stroke-width', (d: AnyNode) => d.id === selectedNodeId ? 3 : 1)

    node.append('text')
      .attr('dy', NODE_RADIUS + 12)
      .attr('text-anchor', 'middle')
      .attr('font-size', '11')
      .attr('fill', '#1D1D1F')
      .attr('font-family', 'Inter, sans-serif')
      .text((d: AnyNode) => d.label.length > 16 ? d.label.slice(0, 15) + '...' : d.label)

    sim.on('tick', () => {
      link
        .attr('x1', (d: SimLink) => (d.source.x ?? 0) as number)
        .attr('y1', (d: SimLink) => (d.source.y ?? 0) as number)
        .attr('x2', (d: SimLink) => (d.target.x ?? 0) as number)
        .attr('y2', (d: SimLink) => (d.target.y ?? 0) as number)

      linkLabel
        .attr('x', (d: SimLink) => (((d.source.x ?? 0) + (d.target.x ?? 0)) / 2) as number)
        .attr('y', (d: SimLink) => (((d.source.y ?? 0) + (d.target.y ?? 0)) / 2) as number)

      node.attr('transform', (d: AnyNode) => `translate(${d.x ?? 0},${d.y ?? 0})`)
    })

    return () => { sim.stop() }
  }, [nodes, edges, selectedNodeId, dimensions, onNodeClick])

  return (
    <svg
      ref={svgRef}
      width={dimensions.w}
      height={dimensions.h}
      className="w-full h-full bg-surface-container-low rounded-md"
      role="img"
      aria-label="Graphe de parcours interactif"
    />
  )
}