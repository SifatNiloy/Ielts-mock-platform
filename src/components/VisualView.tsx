"use client";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ChartSpec } from "@/lib/types";
import { MapView } from "./MapView";

const COLORS = ["#3d3fd1", "#c2410c", "#0e7490", "#be185d", "#4d7c0f", "#7c3aed"];

/** Renders an IELTS Writing Task 1 visual (graph, chart, table, process or map). */
export function VisualView({ spec }: { spec: ChartSpec }) {
  const data = (spec.categories ?? []).map((c, i) => {
    const row: Record<string, string | number> = { name: c };
    for (const s of spec.series ?? []) row[s.name] = s.values[i];
    return row;
  });
  return (
    <figure className="my-4 border border-exam-line bg-white p-4 font-sans text-[#111]">
      <figcaption className="mb-3 text-center text-sm font-bold">{spec.title}</figcaption>
      {spec.type === "line" && (
        <div className="h-72">
          <ResponsiveContainer>
            <LineChart data={data} margin={{ top: 8, right: 16, left: 4, bottom: 18 }}>
              <CartesianGrid stroke="#e3e6ee" strokeDasharray="3 3" />
              <XAxis dataKey="name" label={{ value: spec.xLabel, position: "insideBottom", offset: -12, fontSize: 12 }} tick={{ fontSize: 12 }} />
              <YAxis label={{ value: spec.yLabel, angle: -90, position: "insideLeft", fontSize: 12 }} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend verticalAlign="top" height={28} />
              {(spec.series ?? []).map((s, i) => (
                <Line key={s.name} type="linear" dataKey={s.name} stroke={COLORS[i % COLORS.length]} strokeWidth={2.2} dot={{ r: 3 }} isAnimationActive={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      {spec.type === "bar" && (
        <div className="h-72">
          <ResponsiveContainer>
            <BarChart data={data} margin={{ top: 8, right: 16, left: 4, bottom: 18 }}>
              <CartesianGrid stroke="#e3e6ee" strokeDasharray="3 3" />
              <XAxis dataKey="name" label={{ value: spec.xLabel, position: "insideBottom", offset: -12, fontSize: 12 }} tick={{ fontSize: 12 }} />
              <YAxis label={{ value: spec.yLabel, angle: -90, position: "insideLeft", fontSize: 12 }} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Legend verticalAlign="top" height={28} />
              {(spec.series ?? []).map((s, i) => (
                <Bar key={s.name} dataKey={s.name} fill={COLORS[i % COLORS.length]} isAnimationActive={false} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
      {spec.type === "pie" && (
        <div className="h-72">
          <ResponsiveContainer>
            <PieChart>
              <Pie data={spec.slices ?? []} dataKey="value" nameKey="label" outerRadius="75%" label={(e) => `${e.name} ${e.value}${spec.unit ?? ""}`} isAnimationActive={false}>
                {(spec.slices ?? []).map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
      {spec.type === "table" && spec.table && (
        <div className="overflow-x-auto">
          <table className="mx-auto min-w-[60%] border-collapse text-sm">
            <thead>
              <tr>
                {spec.table.headers.map((h, i) => (
                  <th key={i} className="border border-line-strong bg-bg px-3 py-1.5 text-left font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {spec.table.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j} className="border border-line-strong px-3 py-1.5 tabular-nums">
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {spec.type === "process" && (
        <ol className="mx-auto flex max-w-xl flex-col items-stretch gap-1">
          {(spec.steps ?? []).map((s, i, arr) => (
            <li key={i} className="flex flex-col items-center">
              <div className="flex w-full items-center gap-3 rounded-lg border border-line-strong bg-bg px-3 py-2 text-sm">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-semibold text-white">{i + 1}</span>
                {s}
              </div>
              {i < arr.length - 1 && <span aria-hidden className="text-lg leading-none text-faint">↓</span>}
            </li>
          ))}
        </ol>
      )}
      {spec.type === "map" && spec.map && <MapView map={{ ...spec.map, title: undefined }} />}
    </figure>
  );
}
