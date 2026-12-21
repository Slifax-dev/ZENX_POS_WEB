// Dates that matter (subscription days, business day, day close) come from the
// server clock in the store's timezone, so a wrong or changed device clock has
// no effect. The backend sends both with every authenticated response.
// The device's own timezone is never used: devices are often set to the wrong zone.
// Until the server says otherwise, the store's zone is the platform default.
const DEFAULT_TIME_ZONE = 'Asia/Kolkata';
let offsetMs = 0;
let storeTimeZone = DEFAULT_TIME_ZONE;

export const syncServerClock = ({ serverTime, timeZone } = {}) => {
  const server = Date.parse(serverTime);
  if (!Number.isNaN(server)) offsetMs = server - Date.now();
  if (typeof timeZone === 'string' && timeZone) storeTimeZone = timeZone;
};

export const serverNow = () => new Date(Date.now() + offsetMs);

// Date and time of a moment on the store's wall clock. Engines without timezone data
// use India's fixed +05:30 (the platform default), never the device's zone.
const storeParts = moment => {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: storeTimeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit',
      day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(moment);
    const part = type => Number(parts.find(item => item.type === type)?.value);
    if (part('year') && part('month') && part('day')) {
      return {
        year: part('year'), month: part('month'), day: part('day'),
        hour: part('hour') % 24, minute: part('minute'), second: part('second'),
      };
    }
  } catch {
    // Falls through to the fixed offset below.
  }
  const india = new Date(moment.getTime() + 330 * 60_000);
  return {
    year: india.getUTCFullYear(), month: india.getUTCMonth() + 1, day: india.getUTCDate(),
    hour: india.getUTCHours(), minute: india.getUTCMinutes(), second: india.getUTCSeconds(),
  };
};

const pad = value => String(value).padStart(2, '0');

// A moment as DD-MM-YYYY on the store's calendar: the date the server files a bill
// under, whatever zone the device is set to. DD-MM-YYYY text passes through unchanged.
export const businessDateText = value => {
  if (typeof value === 'string' && /^\d{2}-\d{2}-\d{4}$/.test(value.trim())) return value.trim();
  const moment = new Date(value);
  if (Number.isNaN(moment.getTime())) return null;
  const { year, month, day } = storeParts(moment);
  return `${pad(day)}-${pad(month)}-${year}`;
};

// A moment as DD-MM-YYYY HH:MM on the store's wall clock (server time by default).
export const businessDateTimeText = (value = serverNow()) => {
  const moment = new Date(value);
  if (Number.isNaN(moment.getTime())) return '';
  const { year, month, day, hour, minute } = storeParts(moment);
  return `${pad(day)}-${pad(month)}-${year} ${pad(hour)}:${pad(minute)}`;
};

// The store's current date and time (server clock) as a local Date whose fields read
// the store's wall clock, so pickers and getDate()/getHours() code need no changes.
// Use it wherever code would otherwise call new Date() for "now".
export const businessNow = () => businessMoment(serverNow());

// Any moment (for example a timestamp from the API) as a local Date whose fields read the
// store's wall clock, for display with toLocaleString()/getHours(). Null if unparseable.
export const businessMoment = value => {
  const moment = new Date(value);
  if (Number.isNaN(moment.getTime())) return null;
  const { year, month, day, hour, minute, second } = storeParts(moment);
  return new Date(year, month - 1, day, hour, minute, second);
};

// Today's date on the store's calendar, as local midnight so existing
// getDate()/getMonth() formatting keeps working.
export const businessToday = () => {
  const { year, month, day } = storeParts(serverNow());
  return new Date(year, month - 1, day);
};

