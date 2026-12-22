export type World = { x: number; y: number; z?: number }
export type Point = { x: number; y: number }

export const project = ({ x, y, z = 0 }: World): Point => ({
  x: (x - y) * Math.sqrt(3) / 2,
  y: (x + y) / 2 - z,
})

const points = (...vertices: World[]) => vertices.map(project).map(({ x, y }) => `${x},${y}`).join(' ')

export function cuboid(x: number, y: number, w: number, d: number, height: number, z = 0) {
  const a = { x, y, z: z + height }
  const b = { x: x + w, y, z: a.z }
  const c = { x: b.x, y: y + d, z: a.z }
  const e = { x, y: c.y, z: a.z }
  return {
    top: points(a, b, c, e),
    left: points(e, c, { ...c, z }, { ...e, z }),
    right: points(b, c, { ...c, z }, { ...b, z }),
  }
}
