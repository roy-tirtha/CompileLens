export type World = { x: number; y: number; z?: number }
export type Point = { x: number; y: number }

const COS_30 = Math.sqrt(3) / 2

export const project = ({ x, y, z = 0 }: World): Point => ({
  x: (x - y) * COS_30,
  y: (x + y) / 2 - z,
})

const toSvgPoints = (...vertices: World[]) =>
  vertices.map(project).map(({ x, y }) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')

export function cuboid(x: number, y: number, w: number, d: number, height: number, z = 0) {
  const a = { x, y, z: z + height }
  const b = { x: x + w, y, z: a.z }
  const c = { x: b.x, y: y + d, z: a.z }
  const e = { x, y: c.y, z: a.z }
  return {
    top: toSvgPoints(a, b, c, e),
    left: toSvgPoints(e, c, { ...c, z }, { ...e, z }),
    right: toSvgPoints(b, c, { ...c, z }, { ...b, z }),
    bevel: `M ${project(e).x.toFixed(2)} ${project(e).y.toFixed(2)} L ${project(c).x.toFixed(2)} ${project(c).y.toFixed(2)} L ${project(b).x.toFixed(2)} ${project(b).y.toFixed(2)}`,
    ridge: `M ${project(a).x.toFixed(2)} ${project(a).y.toFixed(2)} L ${project(b).x.toFixed(2)} ${project(b).y.toFixed(2)}`,
    center: project({ x: x + w / 2, y: y + d / 2, z: z + height }),
  }
}

export function isoShadow(x: number, y: number, w: number, d: number, offset = 6) {
  return toSvgPoints(
    { x: x + offset, y: y + offset, z: 0 },
    { x: x + w + offset, y: y + offset, z: 0 },
    { x: x + w + offset, y: y + d + offset, z: 0 },
    { x: x + offset, y: y + d + offset, z: 0 },
  )
}
