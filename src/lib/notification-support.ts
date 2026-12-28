export type NotificationSupport =
  | "unsupported"
  | "default"
  | "granted"
  | "denied";

export function notificationSupport(
  notification: { permission: NotificationPermission } | undefined,
): NotificationSupport {
  if (!notification) return "unsupported";
  return notification.permission;
}

export function notificationStateMessage(state: NotificationSupport) {
  if (state === "granted") return "Browser notifications are allowed.";
  if (state === "denied") {
    return "Browser notifications are blocked. Allow site notifications to enable alerts.";
  }
  if (state === "default") {
    return "Browser notification permission has not been chosen.";
  }
  return "This browser does not support notifications.";
}
