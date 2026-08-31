import { generateId } from "../utils/crypto";

const NOTIFICATIONS_STORAGE_KEY = "echoshield_notifications";

const DEFAULT_NOTIFICATIONS = [
  {
    id: "notif_1",
    title: "Security Clearance Active",
    message: "EchoShield forensic platform initialized and authenticated.",
    type: "INFO",
    read: false,
    created_at: new Date().toISOString(),
  },
  {
    id: "notif_2",
    title: "Chain of Custody Module Live",
    message: "SHA-256 cryptographic integrity verification active.",
    type: "SUCCESS",
    read: false,
    created_at: new Date(Date.now() - 3600000).toISOString(),
  },
];

function getLocalNotifications() {
  try {
    const raw = localStorage.getItem(NOTIFICATIONS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : DEFAULT_NOTIFICATIONS;
  } catch {
    return DEFAULT_NOTIFICATIONS;
  }
}

function saveLocalNotifications(list) {
  try {
    localStorage.setItem(NOTIFICATIONS_STORAGE_KEY, JSON.stringify(list));
  } catch (e) {
    console.error("Failed to save notifications", e);
  }
}

export const notificationService = {
  getNotifications() {
    return getLocalNotifications();
  },

  getUnreadCount() {
    const list = getLocalNotifications();
    return list.filter((n) => !n.read).length;
  },

  markAsRead(id) {
    const list = getLocalNotifications();
    const idx = list.findIndex((n) => n.id === id);
    if (idx >= 0) {
      list[idx].read = true;
      saveLocalNotifications(list);
    }
    return list;
  },

  markAllAsRead() {
    const list = getLocalNotifications().map((n) => ({ ...n, read: true }));
    saveLocalNotifications(list);
    return list;
  },

  addNotification({ title, message, type = "INFO" }) {
    const newNotif = {
      id: generateId("notif"),
      title,
      message,
      type,
      read: false,
      created_at: new Date().toISOString(),
    };
    const list = getLocalNotifications();
    list.unshift(newNotif);
    saveLocalNotifications(list);
    return newNotif;
  },
};

export default notificationService;
