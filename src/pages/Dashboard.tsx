import { Pie, PieChart, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { FolderGit2, ScanLine, ShieldAlert, OctagonAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { Load, Empty, Badge } from "../components/ui";
import { useData } from "../hooks/useData";
import { api } from "../services/api";
import { date } from "../utils";
import { Cards } from "./Projects";
const colors = ["#fc6685", "#fa995b", "#9372ff", "#568cff", "#35cebb"];
export default function Dashboard() {
  const q = useData("stats", api.stats);
  return (
    <>
      <header>
        <h1>Dashboard</h1>
        <Link className="primary" to="/analysis">
          Code analysis →
        </Link>
      </header>
      <Load q={q}>
        {(s) => {
          const distribution = Object.entries(
            s.violationDistribution ?? {},
          ).map(([name, value]) => ({ name, value }));
          return (
            <div className="grid gap-6">
              <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[FolderGit2, ScanLine, ShieldAlert, OctagonAlert].map(
                  (Icon, i) => (
                    <section key={i} className="card">
                      <Icon className="text-violet-400 mb-4" />
                      <p>
                        {
                          [
                            "Total projects",
                            "Total analyses",
                            "Total violations",
                            "Critical violations",
                          ][i]
                        }
                      </p>
                      <h1>
                        {[
                          s.totalProjects,
                          s.totalAnalyses,
                          s.totalViolations,
                          s.criticalViolations,
                        ][i] ?? "—"}
                      </h1>
                    </section>
                  ),
                )}
              </div>
              <div className="grid lg:grid-cols-2 gap-5">
                <section className="card">
                  <h2>Architecture health</h2>
                  {s.architectureHealth != null ? (
                    <>
                      <div className="text-5xl my-9 font-semibold">
                        {s.architectureHealth}%
                      </div>
                      <progress
                        className="w-full"
                        max={100}
                        value={s.architectureHealth}
                      />
                    </>
                  ) : (
                    <Empty>No health score yet</Empty>
                  )}
                </section>
                <section className="card">
                  <h2>Violation distribution</h2>
                  {distribution.some((v) => v.value) ? (
                    <div className="flex items-center flex-wrap gap-5">
                      <ResponsiveContainer width="55%" height={190}>
                        <PieChart>
                          <Pie
                            data={distribution}
                            dataKey="value"
                            innerRadius="63%"
                            stroke="none"
                            paddingAngle={3}
                          >
                            {distribution.map((d, i) => (
                              <Cell key={d.name} fill={colors[i % 5]} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                      <div>
                        {distribution.map((d, i) => (
                          <div key={d.name} style={{ color: colors[i % 5] }}>
                            {d.name} · {d.value}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <Empty>No violation data</Empty>
                  )}
                </section>
              </div>
              <h2>Recent projects</h2>
              <Cards items={s.recentProjects} />
              <section className="card">
                <h2>Recent analysis activity</h2>
                {s.recentAnalyses?.length ? (
                  s.recentAnalyses.map((v) => (
                    <div
                      key={v.id}
                      className="flex flex-wrap gap-3 justify-between mt-5"
                    >
                      {v.projectName || v.id}
                      <p>{date(v.createdAt)}</p>
                      <Badge value={v.status} />
                    </div>
                  ))
                ) : (
                  <Empty>No recent activity</Empty>
                )}
              </section>
            </div>
          );
        }}
      </Load>
    </>
  );
}
