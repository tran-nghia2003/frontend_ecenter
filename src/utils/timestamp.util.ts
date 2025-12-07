import dayjs from "dayjs";

/**
 * Parse timestamp từ backend (đã lưu với UTC+7 trong PostgreSQL).
 * Khi backend serialize Date thành JSON, nó trả về ISO string với Z (UTC).
 * Nhưng giá trị thực tế trong DB đã là UTC+7, nên cần trừ đi 7 giờ để hiển thị đúng.
 */
export function parseVietnamTimestamp(
  timestamp: string | Date | null | undefined
): dayjs.Dayjs | null {
  if (!timestamp) return null;

  const date = dayjs(timestamp);
  if (!date.isValid()) return null;

  // Trừ đi 7 giờ vì timestamp trong DB đã là UTC+7 nhưng được serialize như UTC
  return date.subtract(7, "hour");
}

/**
 * Format timestamp từ backend để hiển thị (DD/MM/YYYY HH:mm)
 */
export function formatVietnamTimestamp(
  timestamp: string | Date | null | undefined
): string {
  const parsed = parseVietnamTimestamp(timestamp);
  if (!parsed) return "-";
  return parsed.format("DD/MM/YYYY HH:mm");
}

/**
 * Format timestamp từ backend để hiển thị đầy đủ (DD/MM/YYYY HH:mm:ss)
 */
export function formatVietnamTimestampFull(
  timestamp: string | Date | null | undefined
): string {
  const parsed = parseVietnamTimestamp(timestamp);
  if (!parsed) return "-";
  return parsed.format("DD/MM/YYYY HH:mm:ss");
}

/**
 * Format timestamp từ backend để hiển thị chỉ giờ (HH:mm)
 */
export function formatVietnamTimeOnly(
  timestamp: string | Date | null | undefined
): string {
  const parsed = parseVietnamTimestamp(timestamp);
  if (!parsed) return "--:--";
  return parsed.format("HH:mm");
}

/**
 * Format timestamp từ backend để hiển thị chỉ ngày (DD/MM/YYYY)
 */
export function formatVietnamDateOnly(
  timestamp: string | Date | null | undefined
): string {
  const parsed = parseVietnamTimestamp(timestamp);
  if (!parsed) return "-";
  return parsed.format("DD/MM/YYYY");
}
