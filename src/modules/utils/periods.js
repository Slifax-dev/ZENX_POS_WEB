import { businessToday } from '../../utils/serverClock';
import { textFromDate } from '../purchase/api';

export const CUSTOM_PERIOD = 'Custom dates';

// Ready date ranges (DD-MM-YYYY), so report dates need not be typed.
export const periods = () => {
  const today = businessToday(), year = today.getFullYear(), month = today.getMonth(), day = today.getDate();
  const range = (label, from, to) => ({ label, fromDate: textFromDate(from), toDate: textFromDate(to) });
  return [
    range('Today', today, today),
    range('Yesterday', new Date(year, month, day - 1), new Date(year, month, day - 1)),
    range('Last 7 days', new Date(year, month, day - 6), today),
    range('This month', new Date(year, month, 1), today),
    range('Last month', new Date(year, month - 1, 1), new Date(year, month, 0)),
  ];
};

export const periodOf = (fromDate, toDate) =>
  periods().find(item => item.fromDate === fromDate && item.toDate === toDate)?.label || CUSTOM_PERIOD;

export const periodOptions = () =>
  [...periods().map(item => item.label), CUSTOM_PERIOD].map(label => ({ value: label, label }));
