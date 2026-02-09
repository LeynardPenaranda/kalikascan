export function formatDate(dateInput?: string | number | Date | null) {
  if (!dateInput) return "—";

  const date = new Date(dateInput);

  if (isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-PH", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}
