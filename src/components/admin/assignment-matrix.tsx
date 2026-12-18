import { BrandFrame, Section, Tile, line, serif, teal } from "@/components/admin/brand-sheet";
import type { BatchMember, ClassAssignment } from "@/lib/types";

/** Assignment columns per grid: fits portrait A4 with room for long names. More assignments continue in the next grid. */
const PER_PAGE = 12;

type Topic = { key: string; day: string; title: string };

const mark = {
  submitted: { text: "✓", color: "#166534", bg: "#dcfce7" },
  late: { text: "L", color: "#5b21b6", bg: "#ede9fe" },
  pending: { text: "✗", color: "#b91c1c", bg: "#fee2e2" },
} as const;

function shortDay(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!)).toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" });
}

/**
 * Whole-batch assignment status: one row per learner, one column per assignment,
 * so every student can find their row and see what is still pending.
 */
export function AssignmentMatrix({
  back,
  batchName,
  audience,
  period,
  generated,
  members,
  items,
}: {
  back: string;
  batchName: string;
  audience: string;
  period: string;
  generated: string;
  members: BatchMember[];
  items: ClassAssignment[];
}) {
  const topicMap = new Map<string, Topic>();
  for (const item of items) {
    const key = `${item.dueOn}|${item.title}`;
    if (!topicMap.has(key)) topicMap.set(key, { key, day: item.dueOn, title: item.title });
  }
  const topics = [...topicMap.values()].sort((a, b) => a.day.localeCompare(b.day) || a.title.localeCompare(b.title));
  const status = new Map(items.map((item) => [`${item.memberId}|${item.dueOn}|${item.title}`, item.status]));
  const people = [...members].sort((a, b) => a.fullName.localeCompare(b.fullName));
  const rows = people.map((member) => {
    let done = 0;
    let late = 0;
    let given = 0;
    for (const topic of topics) {
      const s = status.get(`${member.id}|${topic.key}`);
      if (!s) continue;
      given += 1;
      if (s === "submitted") done += 1;
      if (s === "late") late += 1;
    }
    return { member, done, late, given, pending: given - done - late, rate: given ? Math.round(((done + late) / given) * 100) : 0 };
  });
  const handed = rows.reduce((sum, row) => sum + row.done + row.late, 0);
  const given = rows.reduce((sum, row) => sum + row.given, 0);
  const chunks: Topic[][] = [];
  for (let i = 0; i < topics.length; i += PER_PAGE) chunks.push(topics.slice(i, i + PER_PAGE));
  const th = "border px-1 py-1.5 text-[0.62rem] font-semibold text-white";
  const td = "border px-1 py-1 text-center text-[0.72rem]";

  return (
    <BrandFrame
      back={back}
      kicker="ASSIGNMENT STATUS · WHOLE BATCH"
      generated={generated}
      label={audience}
      title={batchName}
      subtitle={`${period} • ${people.length} ${audience.toLowerCase()} • ${topics.length} assignments`}
      footer={`Skilvantage • ${batchName} • Assignment status for every ${audience === "Students" ? "student" : "learner"}`}
    >
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Tile label="Assignments" value={String(topics.length)} tint="teal" />
        <Tile label={audience} value={String(people.length)} tint="navy" />
        <Tile label="Handed in" value={given ? `${Math.round((handed / given) * 100)}%` : "—"} tint="green" />
        <Tile label="Still pending" value={String(given - handed)} tint="teal" />
      </div>

      <p className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs" style={serif}>
        <span className="font-semibold">Key:</span>
        {(["submitted", "late", "pending"] as const).map((key) => (
          <span key={key} className="inline-flex items-center gap-1.5">
            <span className="inline-grid size-5 place-items-center rounded text-[0.7rem] font-bold" style={{ color: mark[key].color, background: mark[key].bg }}>{mark[key].text}</span>
            {key === "submitted" ? "Submitted" : key === "late" ? "Late submission" : "Not submitted"}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5"><span className="inline-grid size-5 place-items-center rounded border text-[0.7rem]" style={{ borderColor: line }}>–</span>Not given (joined later)</span>
      </p>

      {topics.length === 0 ? <p className="mt-6 text-sm">No assignments given in this period.</p> : (
        <Section title="Each student at a glance">
          <table className="mt-1 w-full table-fixed border-collapse" style={{ ...serif, borderColor: line }}>
            <colgroup>
              <col style={{ width: "6%" }} />
              <col style={{ width: "40%" }} />
              <col style={{ width: "10%" }} />
              <col style={{ width: "11%" }} />
              <col style={{ width: "11%" }} />
              <col style={{ width: "11%" }} />
              <col style={{ width: "11%" }} />
            </colgroup>
            <thead style={{ display: "table-header-group" }}>
              <tr style={{ background: "#075e59" }}>
                {["#", audience === "Students" ? "Student" : "Name", "Given", "Submitted", "Late", "Pending", "Done %"].map((head, i) => (
                  <th key={head} className={`${th} ${i === 1 ? "text-left" : ""}`} style={{ borderColor: "#0b6e67" }}>{head}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={row.member.id} className="break-inside-avoid" style={{ background: index % 2 ? "#f7fbfa" : "white" }}>
                  <td className={`${td} text-[#5d6f68]`} style={{ borderColor: line }}>{index + 1}</td>
                  <td className="border px-2 py-1 text-[0.72rem] leading-tight font-semibold break-words" style={{ borderColor: line, color: teal }}>{row.member.fullName}</td>
                  <td className={td} style={{ borderColor: line }}>{row.given}</td>
                  <td className={td} style={{ borderColor: line, color: "#166534" }}>{row.done}</td>
                  <td className={td} style={{ borderColor: line, color: "#5b21b6" }}>{row.late}</td>
                  <td className={`${td} font-semibold`} style={{ borderColor: line, color: row.pending ? "#b91c1c" : "#166534" }}>{row.pending}</td>
                  <td className={`${td} font-semibold`} style={{ borderColor: line, background: !row.given ? undefined : row.rate >= 80 ? "#dcfce7" : row.rate >= 50 ? "#fef9c3" : "#fee2e2" }}>{row.given ? `${row.rate}%` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      {chunks.map((chunk, part) => {
        const start = part * PER_PAGE;
        return (
          <Section key={part} title={chunks.length > 1 ? `Assignment status · ${start + 1}–${start + chunk.length} of ${topics.length}` : "Assignment status"}>
            <div className="overflow-x-auto print:overflow-visible">
              <table className="w-full table-fixed border-collapse" style={{ ...serif, borderColor: line }}>
                <colgroup>
                  <col style={{ width: "6%" }} />
                  <col style={{ width: "34%" }} />
                  {Array.from({ length: PER_PAGE }, (_, i) => <col key={i} style={{ width: `${60 / PER_PAGE}%` }} />)}
                </colgroup>
                <thead style={{ display: "table-header-group" }}>
                  <tr style={{ background: "#075e59" }}>
                    <th className={th} style={{ borderColor: "#0b6e67" }}>#</th>
                    <th className={`${th} text-left`} style={{ borderColor: "#0b6e67" }}>{audience === "Students" ? "Student" : "Name"}</th>
                    {chunk.map((topic, index) => (
                      <th key={topic.key} className={th} style={{ borderColor: "#0b6e67" }} title={topic.title}>
                        {start + index + 1}
                        <span className="block text-[0.5rem] font-normal opacity-80">{shortDay(topic.day)}</span>
                      </th>
                    ))}
                    {Array.from({ length: PER_PAGE - chunk.length }, (_, j) => <th key={`pad-${j}`} className={th} style={{ borderColor: "#0b6e67" }} />)}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={row.member.id} className="break-inside-avoid" style={{ background: index % 2 ? "#f7fbfa" : "white" }}>
                      <td className={`${td} text-[#5d6f68]`} style={{ borderColor: line }}>{index + 1}</td>
                      <td className="border px-2 py-1 text-[0.72rem] leading-tight font-semibold break-words" style={{ borderColor: line, color: teal }}>{row.member.fullName}</td>
                      {[...chunk, ...Array.from({ length: PER_PAGE - chunk.length }, () => null)].map((topic, j) => {
                        if (!topic) return <td key={`pad-${j}`} className="border" style={{ borderColor: line, background: "#fafcfc" }} />;
                        const s = status.get(`${row.member.id}|${topic.key}`);
                        const look = s === "submitted" || s === "late" || s === "pending" ? mark[s] : null;
                        return (
                          <td key={topic.key} className={`${td} font-bold`} style={{ borderColor: line, color: look?.color || "#9aa8a6", background: look?.bg }}>
                            {look ? look.text : "–"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        );
      })}

      {topics.length ? (
        <Section title="Assignment list">
          <ol className="mt-2 grid gap-x-6 gap-y-1 text-[0.78rem] sm:grid-cols-2 print:grid-cols-2" style={serif}>
            {topics.map((topic, index) => (
              <li key={topic.key} className="flex gap-2 break-inside-avoid">
                <span className="w-6 shrink-0 text-right font-bold" style={{ color: teal }}>{index + 1}.</span>
                <span className="w-14 shrink-0 text-[#5d6f68]">{shortDay(topic.day)}</span>
                <span>{topic.title}</span>
              </li>
            ))}
          </ol>
        </Section>
      ) : null}
    </BrandFrame>
  );
}
