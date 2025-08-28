export const formatDateTime = (date: Date): string => {
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

export const parseDateTime = (value: string): Date => {
  return new Date(value);
};

export const addHours = (date: Date, hours: number): Date => {
  return new Date(date.getTime() + hours * 3600 * 1000);
};

export const getDurationHours = (from: Date, to: Date): number => {
  return Math.round((to.getTime() - from.getTime()) / (3600 * 1000));
};
