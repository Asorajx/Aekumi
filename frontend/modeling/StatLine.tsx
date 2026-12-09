/* =========================
   Stat line
   ========================= */

// A line of counts such as "5 elements, 3 relationships", with the numbers in bold so they stand out.
export default function StatLine({ text }: { text: string }) {
  return (
    <p className="panel-note">
      {text.split(/(\d+)/).map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part))}
    </p>
  )
}
