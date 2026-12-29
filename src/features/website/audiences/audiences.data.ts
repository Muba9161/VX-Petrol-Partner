export const AUDIENCES = [
  {
    id: "owner",
    name: "Owner",
    text: "Everything about every outlet: business details, documents, billing, team and the public listing.",
    points: ["All outlets", "Billing", "Documents"],
    image: "/assets/website/owner.webp",
    imageAlt: "The owner of a petrol pump reading papers at his office desk, the pumps lit up outside the window",
  },
  {
    id: "general-manager",
    name: "General manager",
    text: "Runs the outlets day to day with the owner’s view, except changing the billing or the business itself.",
    points: ["Team and invites", "Shifts", "Fuel status"],
    image: "/assets/website/team.webp",
    imageAlt: "A manager with a tablet and two attendants standing on the forecourt in the evening",
  },
  {
    id: "outlet-manager",
    name: "Outlet manager",
    text: "Looks after the outlets given to them: people, shifts, machines and fuel status.",
    points: ["Own outlets only", "Leave approvals", "Maintenance tickets"],
    image: "/assets/website/manager.webp",
    imageAlt: "A manager showing two attendants something on a tablet beside the pump",
  },
  {
    id: "attendant",
    name: "Attendant",
    text: "A simple phone screen for attendance, the daily checklist and the shift.",
    points: ["Attendance", "Checklist", "Phone friendly"],
    image: "/assets/website/attendant.webp",
    imageAlt: "A petrol pump attendant using her phone beside the pump",
  },
] as const;
