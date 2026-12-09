// Chromium trace/profile formats; durations and shallow heap sizes are observations, not benchmarks.
function record(value: unknown): Record<string, any> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Capture must contain a JSON object.")
  return value as Record<string, any>
}

export function analyzeTrace(value: unknown, limit = 100) {
  const trace = record(value)
  if (!Array.isArray(trace.traceEvents)) throw new Error("Select a trace file returned by trace.stop.")
  const events = new Map<string, { name: string; count: number; totalMs: number; maxMs: number }>()
  let longTasks = 0, blocking = 0
  for (const event of trace.traceEvents) {
    if (event?.ph !== "X" || typeof event.name !== "string" || !Number.isFinite(event.dur)) continue
    const ms = Math.max(0, event.dur / 1000)
    const entry = events.get(event.name) ?? { name: event.name.slice(0, 2048), count: 0, totalMs: 0, maxMs: 0 }
    entry.count++; entry.totalMs += ms; entry.maxMs = Math.max(entry.maxMs, ms)
    events.set(event.name, entry)
    if (/^(RunTask|ThreadControllerImpl::RunTask)$/.test(event.name) && ms > 50) { longTasks++; blocking += ms - 50 }
  }
  return {
    metrics: [
      { name: "recordedEvents", value: trace.traceEvents.length, unit: "count" },
      { name: "longTasks", value: longTasks, unit: "count" },
      { name: "longTaskBlocking", value: blocking, unit: "ms" },
    ],
    events: [...events.values()].sort((a, b) => b.totalMs - a.totalMs).slice(0, limit),
    insights: ["Trace durations can overlap. This capture does not calculate LCP, INP, CLS or Lighthouse performance scores."],
  }
}

export function analyzeCpu(value: unknown, limit = 100) {
  const cpu = record(value)
  if (!Array.isArray(cpu.nodes) || !Number.isFinite(cpu.startTime) || !Number.isFinite(cpu.endTime))
    throw new Error("Select a CPU profile returned by cpu.stop.")
  const times = new Map<number, number>()
  for (const [index, id] of (cpu.samples ?? []).entries())
    times.set(id, (times.get(id) ?? 0) + (Number(cpu.timeDeltas?.[index]) || 0) / 1000)
  return {
    durationMs: Math.max(0, (cpu.endTime - cpu.startTime) / 1000),
    functions: cpu.nodes.map((node: any) => ({
      name: String(node.callFrame?.functionName ?? "").slice(0, 2048),
      url: String(node.callFrame?.url ?? "").slice(0, 100_000),
      line: Math.max(0, (Number(node.callFrame?.lineNumber) || 0) + 1),
      selfMs: times.get(node.id) ?? 0,
    })).filter((node: any) => node.selfMs > 0).sort((a: any, b: any) => b.selfMs - a.selfMs).slice(0, limit),
  }
}

export function parseHeap(value: unknown) {
  const heap = record(value)
  const meta = heap.snapshot?.meta
  if (!Array.isArray(meta?.node_fields) || !Array.isArray(meta?.edge_fields) || !Array.isArray(heap.nodes) ||
      !Array.isArray(heap.edges) || !Array.isArray(heap.strings)) throw new Error("Select a complete V8 heap snapshot.")
  const fields: string[] = meta.node_fields, edges: string[] = meta.edge_fields
  const width = fields.length, edgeWidth = edges.length
  const index = { id: fields.indexOf("id"), name: fields.indexOf("name"), type: fields.indexOf("type"),
    size: fields.indexOf("self_size"), count: fields.indexOf("edge_count"), to: edges.indexOf("to_node"),
    edgeType: edges.indexOf("type"), edgeName: edges.indexOf("name_or_index") }
  if (!width || !edgeWidth || Object.values(index).some(i => i < 0) || heap.nodes.length % width || heap.edges.length % edgeWidth)
    throw new Error("Heap snapshot layout is incomplete.")
  const types = meta.node_types[index.type], edgeTypes = meta.edge_types[index.edgeType]
  if (!Array.isArray(types) || !Array.isArray(edgeTypes)) throw new Error("Heap type table is invalid.")
  const node = (offset: number) => ({
    id: heap.nodes[offset + index.id] as number,
    name: String(heap.strings[heap.nodes[offset + index.name]] ?? "").slice(0, 100_000),
    type: String(types[heap.nodes[offset + index.type]] ?? "unknown"),
    selfBytes: heap.nodes[offset + index.size] as number,
    edgeCount: heap.nodes[offset + index.count] as number,
  })
  const classes = new Map<string, { name: string; count: number; bytes: number }>()
  let selfBytes = 0, edgeTotal = 0
  for (let offset = 0; offset < heap.nodes.length; offset += width) {
    const entry = node(offset)
    if (!Number.isSafeInteger(entry.edgeCount) || entry.edgeCount < 0 || !Number.isFinite(entry.selfBytes) || entry.selfBytes < 0)
      throw new Error("Heap node is invalid.")
    edgeTotal += entry.edgeCount
    selfBytes += entry.selfBytes
    const name = entry.name.slice(0, 2048)
    const group = classes.get(name) ?? { name, count: 0, bytes: 0 }
    group.count++; group.bytes += entry.selfBytes
    classes.set(name, group)
  }
  if (edgeTotal * edgeWidth !== heap.edges.length) throw new Error("Heap edge count is invalid.")
  for (let offset = index.to; offset < heap.edges.length; offset += edgeWidth) {
    const to = heap.edges[offset]
    if (!Number.isSafeInteger(to) || to < 0 || to >= heap.nodes.length || to % width) throw new Error("Heap edge target is invalid.")
  }
  return {
    classes,
    summary(limit = 100) { return { nodes: heap.nodes.length / width, edges: edgeTotal, selfBytes,
      classes: [...classes.values()].sort((a, b) => b.bytes - a.bytes).slice(0, limit) } },
    query(name = "", limit = 100) {
      const found = []
      for (let offset = 0; offset < heap.nodes.length; offset += width) {
        const item = node(offset)
        if (item.name.toLowerCase().includes(name.toLowerCase())) found.push(item)
      }
      return { nodes: found.sort((a, b) => b.selfBytes - a.selfBytes).slice(0, limit), truncated: found.length > limit }
    },
    object(id: number, limit = 100) {
      const target = heap.nodes.findIndex((value: number, offset: number) => offset % width === index.id && value === id) - index.id
      if (target < 0) throw new Error("Object ID does not belong to this heap snapshot; query this file again.")
      const references = [], retainers = []
      let edgeOffset = 0, truncated = false
      for (let offset = 0; offset < heap.nodes.length; offset += width) {
        for (let edge = 0; edge < heap.nodes[offset + index.count]; edge++, edgeOffset += edgeWidth) {
          const to = heap.edges[edgeOffset + index.to]
          if (offset !== target && to !== target) continue
          const type = edgeTypes[heap.edges[edgeOffset + index.edgeType]], raw = heap.edges[edgeOffset + index.edgeName]
          const name = String(type === "element" || type === "hidden" ? raw : heap.strings[raw] ?? "").slice(0, 100_000)
          if (offset === target) { if (references.length < limit) references.push({ name, node: node(to) }); else truncated = true }
          if (to === target && type !== "weak") { if (retainers.length < limit) retainers.push({ name, node: node(offset) }); else truncated = true }
        }
      }
      return { node: node(target), references, retainers, truncated }
    },
  }
}
