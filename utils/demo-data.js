const MASTER_TIME_ZONE = "Europe/Moscow";
const SLOT_STEP_SECONDS = 30 * 60;

export const demoServices = [
  { id: 1, name: "Маникюр классический", description: "Обработка и уход", price: "1500.00", duration_minutes: 60, is_active: true, sort_order: 1 },
  { id: 2, name: "Покрытие гель-лак", description: "Стойкое покрытие", price: "2500.00", duration_minutes: 90, is_active: true, sort_order: 2 },
  { id: 3, name: "Дизайн ногтей", description: "Акцентный дизайн", price: "500.00", duration_minutes: 30, is_active: true, sort_order: 3 },
];

export const demoWorkingHours = Array.from({ length: 7 }, (_, weekday) => ({
  weekday,
  start_time: "10:00:00",
  end_time: "20:00:00",
  break_start: weekday > 0 && weekday < 6 ? "14:00:00" : null,
  break_end: weekday > 0 && weekday < 6 ? "15:00:00" : null,
  is_working_day: weekday > 0 && weekday < 6,
}));

const bookings = [];
let demoSeeded = false;

function dateWithOffset(offset) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: MASTER_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const date = new Date(`${today}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  while ([0, 6].includes(date.getUTCDay())) {
    date.setUTCDate(date.getUTCDate() + (offset < 0 ? -1 : 1));
  }
  return date;
}

function seedDemoBookings() {
  if (demoSeeded) return;
  demoSeeded = true;
  const examples = [
    { days: -27, time: "10:00", serviceId: 1, userId: "1000000001", firstName: "Анна", status: "completed" },
    { days: -19, time: "15:00", serviceId: 1, userId: "1000000001", firstName: "Анна", status: "completed" },
    { days: -13, time: "11:00", serviceId: 2, userId: "1000000002", firstName: "Мария", status: "completed" },
    { days: -8, time: "16:00", serviceId: 1, userId: "1000000001", firstName: "Анна", status: "completed" },
    { days: -4, time: "17:00", serviceId: 3, userId: "1000000003", firstName: "Елена", status: "completed" },
    { days: -16, time: "12:00", serviceId: 2, userId: "1000000002", firstName: "Мария", status: "cancelled" },
    { days: -10, time: "13:00", serviceId: 1, userId: "1000000003", firstName: "Елена", status: "no_show" },
    { days: 1, time: "10:00", serviceId: 1, userId: "1000000001", firstName: "Анна", status: "confirmed" },
    { days: 3, time: "12:00", serviceId: 2, userId: "1000000002", firstName: "Мария", status: "confirmed" },
    { days: 5, time: "16:00", serviceId: 3, userId: "1000000003", firstName: "Елена", status: "pending" },
  ];

  for (const example of examples) {
    const service = demoServices.find((item) => item.id === example.serviceId);
    const date = dateWithOffset(example.days);
    const [hour, minute] = example.time.split(":").map(Number);
    const startsAt = localTimeToUtc(
      { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() },
      hour * 3600 + minute * 60,
    );
    const endsAt = new Date(startsAt.getTime() + service.duration_minutes * 60000);
    bookings.push({
      id: bookings.length + 1,
      user_id: Number(example.userId),
      first_name: example.firstName,
      telegram_user_id: example.userId,
      service_id: service.id,
      service_name: service.name,
      service_price: service.price,
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      status: example.status,
      comment: "Демо-пример для показа журнала и аналитики",
      created_at: startsAt.toISOString(),
    });
  }
}

function parseDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) return null;
  return { year, month, day, weekday: date.getUTCDay(), value };
}

function localTimeToUtc(date, seconds) {
  const hour = Math.floor(seconds / 3600);
  const minute = Math.floor((seconds % 3600) / 60);
  const second = seconds % 60;
  // The demo studio uses Moscow time (UTC+3); this region has no DST changes.
  return new Date(Date.UTC(date.year, date.month - 1, date.day, hour - 3, minute, second));
}

export function getDemoSlots(dateValue, serviceId, now = Date.now()) {
  seedDemoBookings();
  const date = parseDate(dateValue);
  const service = demoServices.find((item) => item.id === Number(serviceId));
  const hours = date && demoWorkingHours[date.weekday];
  if (!date || !service || !hours?.is_working_day) return [];

  const durationSeconds = service.duration_minutes * 60;
  const slots = [];
  for (let start = 10 * 3600; start <= 20 * 3600 - durationSeconds; start += SLOT_STEP_SECONDS) {
    const end = start + durationSeconds;
    if (start < 15 * 3600 && end > 14 * 3600) continue;
    const startsAt = localTimeToUtc(date, start);
    const endsAt = new Date(startsAt.getTime() + durationSeconds * 1000);
    if (startsAt.getTime() <= now) continue;
    if (bookings.some((booking) =>
      ["pending", "confirmed"].includes(booking.status) &&
      startsAt.getTime() < new Date(booking.ends_at).getTime() &&
      endsAt.getTime() > new Date(booking.starts_at).getTime()
    )) continue;
    slots.push({
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      local_time: `${String(Math.floor(start / 3600)).padStart(2, "0")}:${String(Math.floor((start % 3600) / 60)).padStart(2, "0")}`,
    });
  }
  return slots;
}

export function createDemoBooking({ userId, firstName, serviceId, startsAt, comment = null }) {
  seedDemoBookings();
  const service = demoServices.find((item) => item.id === Number(serviceId));
  if (!service) return null;
  const slot = getDemoSlots(new Intl.DateTimeFormat("en-CA", { timeZone: MASTER_TIME_ZONE }).format(new Date(startsAt)), serviceId)
    .find((item) => item.starts_at === new Date(startsAt).toISOString());
  if (!slot) return null;

  const booking = {
    id: bookings.length + 1,
    user_id: Number(userId),
    first_name: firstName,
    telegram_user_id: String(userId),
    service_id: service.id,
    service_name: service.name,
    service_price: service.price,
    starts_at: slot.starts_at,
    ends_at: slot.ends_at,
    status: "pending",
    comment,
    created_at: new Date().toISOString(),
  };
  bookings.push(booking);
  return booking;
}

export function getDemoBookings(userId) {
  seedDemoBookings();
  return bookings.filter((booking) => String(booking.user_id) === String(userId));
}

export function getDemoAdminBookings() {
  seedDemoBookings();
  return bookings.filter((booking) => ["pending", "confirmed"].includes(booking.status) && new Date(booking.starts_at) > new Date());
}

export function getAllDemoBookings() {
  seedDemoBookings();
  return [...bookings].sort((left, right) => new Date(right.starts_at) - new Date(left.starts_at));
}

export function updateDemoBooking(bookingId, status) {
  const booking = bookings.find((item) => item.id === bookingId);
  if (!booking) return null;
  if (status === "confirmed" && booking.status !== "pending") return null;
  if (status === "cancelled" && !["pending", "confirmed"].includes(booking.status)) return null;
  booking.status = status;
  return { ...booking };
}
