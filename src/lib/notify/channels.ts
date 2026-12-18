/**
 * Which channels a notification type may use, and which preference controls it.
 * Essential messages (assignments, account approval) always reach the person by email,
 * even if optional emails are switched off; push still respects the push switch.
 */
export type NotificationType =
  | "new_request_nearby"
  | "allocation"
  | "allocation_cancelled"
  | "interest_confirmed"
  | "not_selected"
  | "volunteer_withdrawal"
  | "mention"
  | "comment_reply"
  | "direct_message"
  | "announcement"
  | "urgent_request"
  | "assignment_reminder"
  | "completion_update"
  | "account_approved"
  | "system"
  | "new_offer";

type Pref =
  | "new_requests"
  | "urgent_requests"
  | "mentions"
  | "direct_messages"
  | "announcements"
  | "reminders";

export const TYPE_RULES: Record<
  NotificationType,
  { pref: Pref | null; essential: boolean; email: boolean; push: boolean }
> = {
  allocation: { pref: null, essential: true, email: true, push: true },
  allocation_cancelled: {
    pref: null,
    essential: true,
    email: true,
    push: true,
  },
  account_approved: { pref: null, essential: true, email: true, push: false },
  assignment_reminder: {
    pref: "reminders",
    essential: false,
    email: true,
    push: true,
  },
  new_request_nearby: {
    pref: "new_requests",
    essential: false,
    email: true,
    push: true,
  },
  urgent_request: {
    pref: "urgent_requests",
    essential: false,
    email: true,
    push: true,
  },
  mention: { pref: "mentions", essential: false, email: true, push: true },
  comment_reply: {
    pref: "mentions",
    essential: false,
    email: false,
    push: true,
  },
  direct_message: {
    pref: "direct_messages",
    essential: false,
    email: true,
    push: true,
  },
  announcement: {
    pref: "announcements",
    essential: false,
    email: true,
    push: true,
  },
  volunteer_withdrawal: {
    pref: null,
    essential: true,
    email: true,
    push: true,
  },
  interest_confirmed: {
    pref: null,
    essential: false,
    email: false,
    push: false,
  },
  not_selected: { pref: null, essential: false, email: true, push: false },
  completion_update: { pref: null, essential: false, email: true, push: false },
  system: { pref: null, essential: false, email: false, push: false },
  // Coordinators: a volunteer offered to help (bell + phone push, no email).
  new_offer: { pref: null, essential: false, email: false, push: true },
};

export type Prefs = { email_enabled: boolean; push_enabled: boolean } & Record<
  Pref,
  boolean
>;

export const DEFAULT_PREFS: Prefs = {
  email_enabled: true,
  push_enabled: true,
  new_requests: true,
  urgent_requests: true,
  mentions: true,
  direct_messages: true,
  announcements: true,
  reminders: true,
};

export function channelsFor(
  type: string,
  prefs: Prefs,
  announcementChannels?: string[],
): { email: boolean; push: boolean } {
  const rule = TYPE_RULES[type as NotificationType] ?? TYPE_RULES.system;
  const topicOn = rule.pref ? prefs[rule.pref] : true;
  let email = rule.email && topicOn && (rule.essential || prefs.email_enabled);
  let push = rule.push && topicOn && prefs.push_enabled;
  if (type === "announcement" && announcementChannels) {
    email = email && announcementChannels.includes("email");
    push = push && announcementChannels.includes("push");
  }
  return { email, push };
}
