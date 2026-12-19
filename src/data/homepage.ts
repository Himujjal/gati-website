export const suiteModules = [
  {
    id: "chat",
    href: "/products/chat/",
    title: "Chat",
    desc: "Give decisions a place to live and turn requests into tasks.",
    cta: "Explore Chat",
  },
  {
    id: "tasks",
    href: "/products/tasks/",
    title: "Projects & Tasks",
    desc: "See who owns each task and when it’s due without asking for another update.",
    cta: "Explore Tasks",
  },
  {
    id: "files",
    href: "/products/files/",
    title: "Files & Docs",
    desc: "Keep the brief and spreadsheet where the team can find them.",
    cta: "Explore Files",
  },
  {
    id: "email",
    href: "/products/email/",
    title: "Email",
    desc: "Handle team email in one shared inbox instead of forwarding it around.",
    cta: "See what’s planned",
    planned: true,
  },
  {
    id: "calendar",
    href: "/products/calendar/",
    title: "Calendar",
    desc: "Find a time that works without the scheduling back-and-forth.",
    cta: "See what’s planned",
    planned: true,
  },
  {
    id: "crm",
    href: "/products/crm/",
    title: "Customers",
    desc: "See who needs a follow-up next and what you last discussed.",
    cta: "See what’s planned",
    planned: true,
  },
];

export const faqItems: { question: string; answer: string }[] = [
  {
    question: "When does Gati launch — can I try it now?",
    answer:
      "The full release is scheduled for January 1, 2027. You can try the app at app.usegati.com while we’re still building it.",
  },
  {
    question: "What’s included in Gati today?",
    answer:
      "You can use Chat, Projects & Tasks, and Files with Docs and Sheets. Ask Gati is optional and available where it’s enabled. Calendar, Email, and Customers (CRM) are planned and aren’t in the public app yet.",
  },
  {
    question: "Does Gati work offline?",
    answer:
      "Yes. You can read work that’s already synced. Messages and supported changes wait to sync until you reconnect. AI replies and file transfers need a connection.",
  },
  {
    question: "Do I have to use or pay for AI?",
    answer:
      "No. AI is optional. On Duo, you can add your own AI provider key if your workspace allows it. Your provider may charge you directly, and Gati doesn’t add a markup to those charges.",
  },
  {
    question: "Who can see my work?",
    answer:
      "Only you can see your personal project. My Files is shared with the workspace by default. You can restrict folders, but the workspace owner can still see restricted root folders. Ask Gati answers using only what you can access.",
  },
];
