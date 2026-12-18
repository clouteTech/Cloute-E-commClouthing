// The store works in Indian Standard Time, whatever the server's own time zone is.
const IST_OFFSET = 330 * 60_000;

/** yyyy-MM-dd of an instant, in IST. */
export const istDay = (value) => new Date(new Date(value).getTime() + IST_OFFSET).toISOString().slice(0, 10);

export const addDays = (value, days) => new Date(new Date(value).getTime() + days * 86_400_000).toISOString();

export const daysBetween = (from, to) => Math.round((Date.parse(istDay(to)) - Date.parse(istDay(from))) / 86_400_000);

/** True only for a real calendar date written as yyyy-MM-dd. */
export const isDay = (value) =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;

/** The same IST time of day on another date. */
export function moveToDay(instant, day) {
  const time = new Date(new Date(instant).getTime() + IST_OFFSET).toISOString().slice(10);
  return new Date(Date.parse(`${day}${time}`) - IST_OFFSET).toISOString();
}
