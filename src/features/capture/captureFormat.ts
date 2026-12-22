/** "Today · 7:42 pm" or "20 Nov 2026 · 7:42 pm", in the phone's locale. */
export function formatTakenAt(date: Date, now = new Date()): string {
  const time = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const sameDay = date.toDateString() === now.toDateString();
  const day = sameDay
    ? 'Today'
    : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  return `${day} · ${time}`;
}
