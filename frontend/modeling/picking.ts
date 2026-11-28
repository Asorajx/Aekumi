import { useEdges, useNodes } from '@xyflow/react'


/* =========================
   What is picked
   ========================= */

// Whether more than one box or line is picked. Then none of them shows its arrows, anchors or toolbar.
export function useSeveralPicked() {
  const nodes = useNodes()
  const edges = useEdges()
  return nodes.filter((n) => n.selected).length + edges.filter((e) => e.selected).length > 1
}
