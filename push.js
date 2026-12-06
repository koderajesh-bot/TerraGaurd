import "dotenv/config";
import * as webpushModule from "web-push";

const webpush =
  webpushModule.default?.default ||
  webpushModule.default ||
  webpushModule;

const publicKey = process.env.VAPID_PUBLIC_KEY;
const privateKey = process.env.VAPID_PRIVATE_KEY;
const subject = process.env.VAPID_SUBJECT;

export const isPushConfigured = Boolean(
  publicKey && privateKey && subject
);

if (isPushConfigured) {
  webpush.setVapidDetails(subject, publicKey, privateKey);
}

export function getVapidPublicKey() {
  return isPushConfigured ? publicKey : null;
}

export async function sendPushNotification(subscription, payload) {
  if (!isPushConfigured) {
    throw new Error("Web Push is not configured. Check backend/.env.");
  }

  try {
    await webpush.sendNotification(
      subscription,
      JSON.stringify(payload)
    );

    return { success: true, expired: false };
  } catch (error) {
    if (error.statusCode === 404 || error.statusCode === 410) {
      return { success: false, expired: true };
    }

    console.error("Push notification error:", error.message);
    return { success: false, expired: false };
  }
}
