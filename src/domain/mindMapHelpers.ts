import {
  MINDMAP_HEIGHT,
  MINDMAP_WIDTH,
  type MindMapNode,
  type MindMapState,
  makeId,
} from './board';

export function createCategoryNode(
  mindMap: MindMapState,
  label: string,
  color: string,
): MindMapState {
  const root = mindMap.nodes.find((n) => n.kind === 'root');
  const existingCats = mindMap.nodes.filter((n) => n.kind === 'category').length;
  const angle = existingCats * 1.45 - Math.PI * 0.72;
  const rx = 380;
  const ry = 230;
  const cx = root ? root.x + 60 : 720;
  const cy = root ? root.y + 10 : 390;
  const id = makeId('word');
  const node: MindMapNode = {
    id,
    kind: 'category',
    text: label,
    x: Math.max(40, Math.min(MINDMAP_WIDTH - 220, Math.round(cx + Math.cos(angle) * rx))),
    y: Math.max(90, Math.min(MINDMAP_HEIGHT - 120, Math.round(cy + Math.sin(angle) * ry))),
    scale: 1,
    color,
    parentId: root?.id ?? null,
  };
  const nextEdges = root
    ? [...mindMap.edges, { id: makeId('edge'), fromId: root.id, toId: id, color }]
    : mindMap.edges;
  return { nodes: [...mindMap.nodes, node], edges: nextEdges };
}

export function createNoteNode(mindMap: MindMapState, parentId: string): MindMapState {
  const parent = mindMap.nodes.find((n) => n.id === parentId);
  const siblings = mindMap.nodes.filter((n) => n.kind === 'note' && n.parentId === parentId).length;
  const angle = siblings * 0.85 - 0.5;
  const px = parent ? parent.x : 700;
  const py = parent ? parent.y : 400;
  const color = parent && parent.kind === 'category' ? parent.color : '#2d63e2';
  const id = makeId('note');
  const node: MindMapNode = {
    id,
    kind: 'note',
    text: '',
    x: Math.max(40, Math.min(MINDMAP_WIDTH - 230, Math.round(px + Math.cos(angle) * 240))),
    y: Math.max(90, Math.min(MINDMAP_HEIGHT - 110, Math.round(py + Math.sin(angle) * 145))),
    scale: 1,
    color,
    parentId,
  };
  return {
    nodes: [...mindMap.nodes, node],
    edges: [...mindMap.edges, { id: makeId('edge'), fromId: parentId, toId: id, color }],
  };
}
