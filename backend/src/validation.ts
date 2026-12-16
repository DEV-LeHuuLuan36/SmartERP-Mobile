export const stringValue = (value: unknown, field: string, maxLength = 255): string => {
  if (typeof value !== 'string') throw new Error(`${field} không hợp lệ.`);
  const normalized = value.trim();
  if (!normalized || normalized.length > maxLength) throw new Error(`${field} không hợp lệ.`);
  return normalized;
};

export const optionalString = (value: unknown, maxLength = 1000): string => {
  if (value == null) return '';
  if (typeof value !== 'string') throw new Error('Dữ liệu văn bản không hợp lệ.');
  return value.trim().slice(0, maxLength);
};

export const positiveInteger = (value: unknown, field: string): number => {
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) throw new Error(`${field} phải là số nguyên lớn hơn 0.`);
  return parsed;
};

export const coordinate = (value: unknown, field: string): number => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || Math.abs(parsed) > (field === 'latitude' ? 90 : 180)) {
    throw new Error(`${field} không hợp lệ.`);
  }
  return parsed;
};
