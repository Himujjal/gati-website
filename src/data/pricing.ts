/**
 * Pricing plan data — shared by the homepage pricing section and /pricing/ so
 * both render the same `PricingCard` markup, copy and billing values.
 */

export type PricingFeatureIcon =
  | "users"
  | "database"
  | "sparkle"
  | "check"
  | "grid"
  | "infinity";

export interface PricingFeature {
  icon: PricingFeatureIcon;
  /** Feature label HTML string (supports `<strong>` emphasis). */
  html: string;
}

export interface PricingBillingPeriod {
  amount: string;
  period: string;
}

export interface PricingBilling {
  monthly: PricingBillingPeriod;
  annual: PricingBillingPeriod;
}

export interface PricingPlan {
  kicker?: string;
  title: string;
  /** Plan icon shown in the top-left tile (suite card treatment). */
  icon: PricingFeatureIcon;
  /** Initial (annual) amount shown before any billing toggle interaction. */
  price: string;
  /** Initial (annual) period shown before any billing toggle interaction. */
  period?: string;
  /** Monthly/annual values driving the [data-plan-toggle] billing switch. */
  billing?: PricingBilling;
  features: PricingFeature[];
  ctaLabel: string;
  ctaHref: string;
  featured?: boolean;
}

export const pricingPlans: PricingPlan[] = [
  {
    title: "Duo",
    icon: "users",
    price: "Free",
    ctaLabel: "Start free",
    ctaHref: "https://app.usegati.com/sign-up",
    features: [
      { icon: "users", html: "<strong>Up to 2 users</strong> (per workspace)" },
      { icon: "database", html: "<strong>1 GB storage</strong>" },
      { icon: "sparkle", html: "<strong>Optional AI with your own provider key</strong>" },
      { icon: "check", html: "Chat, Tasks, Docs, Sheets, Files" },
    ],
  },
  {
    kicker: "For growing teams",
    title: "Team",
    icon: "users",
    price: "$20",
    period: "/mo, billed yearly ($240)",
    billing: {
      monthly: { amount: "$25", period: "/ month, billed monthly" },
      annual: { amount: "$20", period: "/mo, billed yearly ($240)" },
    },
    featured: true,
    ctaLabel: "Choose Team",
    ctaHref: "https://app.usegati.com/sign-up",
    features: [
      { icon: "users", html: "<strong>Up to 25 users</strong> (per workspace)" },
      { icon: "database", html: "<strong>50 GB storage</strong>" },
      { icon: "sparkle", html: "<strong>3,000 AI actions/mo</strong>" },
      { icon: "grid", html: "All Core modules + upcoming Loom, Notes &amp; Dictation" },
    ],
  },
  {
    title: "Unlimited",
    icon: "infinity",
    price: "$80",
    period: "/mo, billed yearly ($960)",
    billing: {
      monthly: { amount: "$100", period: "/ month, billed monthly" },
      annual: { amount: "$80", period: "/mo, billed yearly ($960)" },
    },
    ctaLabel: "Choose Unlimited",
    ctaHref: "https://app.usegati.com/sign-up",
    features: [
      { icon: "infinity", html: "<strong>Unlimited users</strong> (per workspace)" },
      { icon: "database", html: "<strong>250 GB storage</strong>" },
      { icon: "sparkle", html: "<strong>Unlimited AI</strong>" },
      { icon: "grid", html: "All Core modules + upcoming Loom, Notes &amp; Dictation" },
    ],
  },
];
