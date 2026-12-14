const DAY = 86_400_000;
const activity = new Set([
  "draft_created",
  "import_completed",
  "adjustment_applied",
  "export_completed",
]);
export const cohortEvents = [
  "landing_viewed",
  "signup_completed",
  "checkout_completed",
  ...activity,
];

type Event = {
  name: string;
  userId: string | null;
  anonymousId: string | null;
  createdAt: Date;
};

function conversion(converted: number, eligible: number) {
  return { converted, eligible, rate: eligible ? converted / eligible : null };
}

// Input is chronological. Retention cohorts are shifted back so each member
// has had a full day to return, even when the report covers just one day.
export function cohorts(events: Event[], since: number, now: number) {
  const visitors = new Set<string>();
  const signedUp = new Set<string>();
  const users = new Map<
    string,
    {
      signup: number;
      activated: boolean;
      paid: boolean;
      returned: Set<number>;
    }
  >();
  for (const { name, userId, anonymousId, createdAt } of events) {
    const time = createdAt.getTime();
    if (time > now) continue;
    if (name === "landing_viewed" && time >= since && anonymousId)
      visitors.add(anonymousId);
    if (!userId) continue;
    if (name === "signup_completed" && !users.has(userId)) {
      if (time >= since && anonymousId && visitors.has(anonymousId))
        signedUp.add(anonymousId);
      users.set(userId, {
        signup: time,
        activated: false,
        paid: false,
        returned: new Set(),
      });
    }
    const user = users.get(userId);
    if (!user) continue;
    if (name === "draft_created" || name === "import_completed")
      user.activated = true;
    if (name === "checkout_completed") user.paid = true;
    if (activity.has(name))
      user.returned.add(Math.floor((time - user.signup) / DAY));
  }
  const all = [...users.values()];
  const recent = all.filter((user) => user.signup >= since);
  function retention(day: number) {
    const offset = (day + 1) * DAY;
    const eligible = all.filter(
      ({ signup }) => signup >= since - offset && signup <= now - offset,
    );
    return conversion(
      eligible.filter((user) => user.returned.has(day)).length,
      eligible.length,
    );
  }
  return {
    visitorToSignup: conversion(signedUp.size, visitors.size),
    signupToDraft: conversion(
      recent.filter((user) => user.activated).length,
      recent.length,
    ),
    signupToPaid: conversion(
      recent.filter((user) => user.paid).length,
      recent.length,
    ),
    retention: { d7: retention(7), d30: retention(30) },
  };
}
