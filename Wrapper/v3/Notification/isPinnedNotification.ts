import { NotificationType } from "../../../../shared-types/notification.type";

// fixada = não pode ser lida/arquivada enquanto o prazo vale
export function isPinnedNotification(notification: NotificationType): boolean {
  if(!notification.pinned_until) return false;

  return new Date(notification.pinned_until).getTime() > Date.now();
}
