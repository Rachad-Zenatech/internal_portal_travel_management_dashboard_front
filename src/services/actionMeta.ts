export interface ActionMeta {
  title: string;
  subtitle: string;
}

const ACRONYMS: Record<string, string> = {
  ai: "AI",
  api: "API",
  navan: "Navan",
  oauth: "OAuth",
  rbac: "RBAC",
};

const ACTION_VERBS: Record<string, { gerund: string; detail: string }> = {
  approve: { gerund: "Approving", detail: "Recording approval for" },
  cancel: { gerund: "Canceling", detail: "Canceling" },
  disburse: { gerund: "Disbursing", detail: "Processing disbursement for" },
  reject: { gerund: "Rejecting", detail: "Recording rejection for" },
  search: { gerund: "Searching", detail: "Searching" },
  sync: { gerund: "Syncing", detail: "Synchronizing" },
  upload: { gerund: "Uploading", detail: "Uploading" },
};

function isIdSegment(segment: string): boolean {
  if (!segment) return true;
  if (/^\d+$/.test(segment)) return true;
  if (/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(segment)) return true;
  if (/^[0-9a-f]{24}$/i.test(segment)) return true;
  return false;
}

function singularize(word: string): string {
  if (word.endsWith("ies") && word.length > 4) return `${word.slice(0, -3)}y`;
  if (word.endsWith("ses") || word.endsWith("xes") || word.endsWith("ches") || word.endsWith("shes")) {
    return word.slice(0, -2);
  }
  if (word.endsWith("s") && !word.endsWith("ss") && !word.endsWith("us") && word.length > 3) {
    return word.slice(0, -1);
  }
  return word;
}

function humanizeSegment(segment: string, singular = false): string {
  const parts = segment.replace(/[^a-zA-Z0-9_-]+/g, " ").split(/[-_\s]+/).filter(Boolean);
  return parts
    .map((part, idx) => {
      const lower = part.toLowerCase();
      if (ACRONYMS[lower]) return ACRONYMS[lower];
      const word = singular && idx === parts.length - 1 ? singularize(lower) : lower;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

function crud(method: string, singular: string, creatingSub: string, updatingSub: string, deletingSub: string): ActionMeta {
  if (method === "DELETE") return { title: `Deleting ${singular}`, subtitle: deletingSub };
  if (method === "POST") return { title: `Creating ${singular}`, subtitle: creatingSub };
  return { title: `Updating ${singular}`, subtitle: updatingSub };
}

function describeEndpointFallback(method: string, endpoint: string): ActionMeta {
  const cleanPath = endpoint.split("?")[0].replace(/^\/(?:api|ai|v\d+)\//i, "/");
  const segments = cleanPath.split("/").filter((s) => s && !isIdSegment(s));
  const last = segments[segments.length - 1]?.toLowerCase() || "";
  const prev = segments[segments.length - 2]?.toLowerCase() || "";
  const actionMatch = ACTION_VERBS[last];
  if (actionMatch && prev) {
    const noun = humanizeSegment(prev, true);
    return { title: `${actionMatch.gerund} ${noun}`, subtitle: `${actionMatch.detail} ${noun.toLowerCase()}...` };
  }
  const noun = humanizeSegment(last || prev || "trip", true);
  const nounLower = noun.toLowerCase();
  if (method === "DELETE") return { title: `Deleting ${noun}`, subtitle: `Removing ${nounLower}...` };
  if (method === "PUT" || method === "PATCH") return { title: `Updating ${noun}`, subtitle: `Saving changes to ${nounLower}...` };
  return { title: `Creating ${noun}`, subtitle: `Saving new ${nounLower}...` };
}

export function resolveActionMeta(
  method: string,
  endpoint: string,
  _body?: unknown,
  customLabel?: string,
  customSubtitle?: string
): ActionMeta {
  if (customLabel) {
    return { title: customLabel, subtitle: customSubtitle || "Please wait while your request is being processed..." };
  }

  const m = method.toUpperCase();
  const lower = endpoint.toLowerCase();

  // Authentication
  if (lower.includes("/auth/logout") || lower.includes("/logout")) {
    return { title: "Signing Out", subtitle: "Ending your session safely..." };
  }
  if (lower.includes("/auth/login") || lower.includes("/login")) {
    return { title: "Authenticating", subtitle: "Verifying your credentials..." };
  }

  // AI Travel Planner
  if (lower.includes("/ai-planner/auto-book")) {
    return { title: "Auto-Booking Travel", subtitle: "Submitting automated travel booking..." };
  }
  if (lower.includes("/ai-planner/chat")) {
    return { title: "Asking AI Travel Planner", subtitle: "Generating travel recommendations..." };
  }
  if (lower.includes("/ai-planner/conversations")) {
    return crud(m, "Planner Conversation", "Starting travel planner chat...", "Updating planner chat...", "Deleting planner conversation...");
  }

  // Flights & Sessions
  if (lower.includes("/flights/search")) return { title: "Searching Flights", subtitle: "Querying live flight availability and fares..." };
  if (lower.includes("/flights/save-option")) return { title: "Saving Flight Option", subtitle: "Bookmarking flight option for trip..." };
  if (lower.includes("/flights/sessions") && lower.includes("/cancel")) {
    return { title: "Canceling Flight Session", subtitle: "Closing active flight booking session..." };
  }
  if (lower.includes("/flights/sessions")) {
    return crud(m, "Flight Session", "Starting flight booking session...", "Updating flight session...", "Deleting flight session...");
  }

  // Receipts
  if (lower.includes("/receipts/batch-upload")) {
    return { title: "Uploading Receipts", subtitle: "Uploading and extracting batch travel receipts..." };
  }
  if (lower.includes("/receipts/upload-extract")) {
    return { title: "Extracting Receipt", subtitle: "Reading merchant, date, and totals from receipt..." };
  }
  if (lower.includes("/receipts/ai-refine")) {
    return { title: "Refining Receipt with AI", subtitle: "Re-analyzing receipt line items..." };
  }
  if (lower.includes("/receipts")) {
    return crud(m, "Travel Receipt", "Saving travel receipt...", "Updating travel receipt...", "Deleting travel receipt...");
  }

  // Stipends
  if (lower.includes("/stipends")) {
    if (lower.includes("/global-setup")) return { title: "Applying Stipend Setup", subtitle: "Configuring global event stipend rules..." };
    if (lower.includes("/approve")) return { title: "Approving Stipend", subtitle: "Recording stipend approval..." };
    if (lower.includes("/reject")) return { title: "Rejecting Stipend", subtitle: "Recording stipend rejection..." };
    if (lower.includes("/disburse")) return { title: "Disbursing Stipend", subtitle: "Recording stipend payout..." };
    return crud(m, "Travel Stipend", "Creating travel stipend...", "Updating travel stipend...", "Deleting travel stipend...");
  }

  // Vehicles & Ground Transport
  if (lower.includes("/vehicles")) {
    if (lower.includes("/assign-driver")) return { title: "Assigning Driver", subtitle: "Saving vehicle driver assignment..." };
    if (lower.includes("/assign-seat")) return { title: "Assigning Seat", subtitle: "Updating passenger seat assignment..." };
    if (lower.includes("/broadcast-departure")) return { title: "Broadcasting Departure", subtitle: "Notifying passengers of vehicle departure..." };
    if (lower.includes("/check-in")) return { title: "Checking In Passenger", subtitle: "Recording passenger boarding check-in..." };
    if (lower.includes("/scrape-specs")) return { title: "Fetching Vehicle Specs", subtitle: "Looking up vehicle specifications..." };
    return crud(m, "Vehicle", "Adding travel vehicle...", "Updating vehicle details...", "Removing vehicle...");
  }

  // Budgets, Events, Attendees, Bookings, Gear & Calendar
  if (lower.includes("/budget-line-items") || lower.includes("/line-items")) {
    return crud(m, "Budget Line Item", "Adding budget line item...", "Updating budget line item...", "Deleting budget line item...");
  }
  if (lower.includes("/budgets")) {
    return crud(m, "Travel Budget", "Creating travel budget...", "Saving travel budget...", "Deleting travel budget...");
  }
  if (lower.includes("/events") && lower.includes("/attendees")) {
    return crud(m, "Event Attendee", "Adding attendee to event...", "Updating attendee details...", "Removing attendee...");
  }
  if (lower.includes("/attendees")) {
    if (lower.includes("/flight")) return { title: "Updating Attendee Flight", subtitle: "Saving attendee flight itinerary..." };
    return crud(m, "Attendee", "Adding attendee...", "Updating attendee details...", "Removing attendee...");
  }
  if (lower.includes("/events")) {
    return crud(m, "Travel Event", "Creating travel event...", "Updating travel event...", "Deleting travel event...");
  }
  if (lower.includes("/bookings")) {
    return crud(m, "Travel Booking", "Creating travel booking...", "Updating travel booking...", "Canceling travel booking...");
  }
  if (lower.includes("/calendar/schedule")) {
    return crud(m, "Schedule Entry", "Adding calendar schedule entry...", "Updating schedule entry...", "Removing schedule entry...");
  }
  if (lower.includes("/drone-gear")) {
    return crud(m, "Drone Gear", "Adding drone gear item...", "Updating drone gear details...", "Removing drone gear item...");
  }
  if (lower.includes("/special-luggage")) {
    return crud(m, "Special Luggage", "Adding special luggage item...", "Updating special luggage...", "Removing special luggage...");
  }
  if (lower.includes("/special-coverages")) {
    return crud(m, "Special Coverage", "Adding special coverage...", "Updating special coverage...", "Removing special coverage...");
  }
  if (lower.includes("/executives") && lower.includes("/loyalty")) {
    return { title: "Updating Loyalty Program", subtitle: "Saving executive loyalty details..." };
  }
  if (lower.includes("/navan/sync")) {
    return { title: "Syncing Navan Travel", subtitle: "Pulling latest bookings and expenses from Navan..." };
  }
  if (lower.includes("/scraper/sync-booking")) {
    return { title: "Syncing Booking Details", subtitle: "Fetching updated booking confirmation..." };
  }

  // RBAC & Notifications
  if (lower.includes("/configuration/users") || lower.includes("/users")) {
    if (m === "DELETE") return { title: "Removing User", subtitle: "Updating user access records..." };
    if (m === "POST") return { title: "Creating User", subtitle: "Provisioning account and permissions..." };
    return { title: "Updating User", subtitle: "Saving user details and status..." };
  }
  if (lower.includes("/configuration/roles") || lower.includes("/roles")) {
    if (m === "DELETE") return { title: "Deleting Role", subtitle: "Removing role and attached rules..." };
    if (m === "POST") return { title: "Creating Role", subtitle: "Saving role definitions..." };
    return { title: "Updating Role", subtitle: "Saving role configuration..." };
  }
  if (lower.includes("/permission")) {
    return { title: "Updating Permissions", subtitle: "Synchronizing RBAC access controls..." };
  }
  if (lower.includes("/notifications")) {
    if (lower.includes("/read-all")) return { title: "Marking All as Read", subtitle: "Updating notifications..." };
    return { title: "Updating Notification", subtitle: "Saving notification status..." };
  }

  return describeEndpointFallback(m, endpoint);
}
