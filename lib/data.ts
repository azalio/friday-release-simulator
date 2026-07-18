export interface ScaleInfo {
  id: string;
  label: string;
  icon: string;
  startValue: number;
  description: string;
}

export interface CardOption {
  text: string;
  effects: { risk: number; cost: number; noise: number; burnout: number };
  next?: string;
}

export interface EventCardData {
  id: string;
  character: string;
  text: string;
  left: CardOption;
  right: CardOption;
  timeMinutes: number;
  once?: boolean;
  weight?: number;
  tags?: string[];
  next?: string;
}

export const GAME_INFO = {
  title: "Friday Release Simulator",
  subtitle: "Friday, 5:40 PM",
  description:
    "You are the on-call engineer. A release just went live on Friday evening. Balance the team's tension and survive until Monday.",
  goal: "Survive until Monday at 10:00 AM",
} as const;

export const GAME_TIME = {
  startLabel: "Fri",
  startHour: 17,
  startMinute: 40,
  startDay: 5,
  winDay: 1,
  winHour: 10,
  winMinute: 0,
} as const;

export const SCALE_IDS = ["risk", "cost", "noise", "burnout"] as const;
export type ScaleId = (typeof SCALE_IDS)[number];

export const SCALES: ScaleInfo[] = [
  {
    id: "risk",
    label: "Production",
    icon: "🔥",
    startValue: 60,
    description: "Likelihood of production issues",
  },
  {
    id: "cost",
    label: "Money",
    icon: "💸",
    startValue: 50,
    description: "Cloud infrastructure budget",
  },
  {
    id: "noise",
    label: "Customers",
    icon: "📣",
    startValue: 50,
    description: "Volume of customer complaints",
  },
  {
    id: "burnout",
    label: "Team",
    icon: "🪫",
    startValue: 50,
    description: "Team fatigue level",
  },
];

const SCALE_FEEDBACK_PHRASES: Record<string, { up: string; down: string }> = {
  risk: {
    up: "production is less stable",
    down: "production is stable",
  },
  cost: {
    up: "spending is increasing",
    down: "the budget is protected",
  },
  noise: {
    up: "customers are unhappy",
    down: "customers are satisfied",
  },
  burnout: {
    up: "the team is getting tired",
    down: "the team can breathe",
  },
};

export function getFeedbackText(effects: {
  risk: number;
  cost: number;
  noise: number;
  burnout: number;
}): string {
  const changes = (Object.keys(SCALE_FEEDBACK_PHRASES) as ScaleId[])
    .map((id) => ({
      id,
      delta: effects[id],
    }))
    .filter((c) => c.delta !== 0)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  if (changes.length === 0) return "Stable";

  const top = changes.slice(0, 2);
  const phrases = top.map((c) => {
    const phrase =
      c.delta > 0
        ? SCALE_FEEDBACK_PHRASES[c.id].up
        : SCALE_FEEDBACK_PHRASES[c.id].down;
    return phrase;
  });

  if (phrases.length === 1) {
    return phrases[0].charAt(0).toUpperCase() + phrases[0].slice(1);
  }

  const firstGood = top[0].delta < 0;
  const secondGood = top[1].delta < 0;

  const conjunction = firstGood !== secondGood ? ", but " : " and ";

  return (
    phrases[0].charAt(0).toUpperCase() +
    phrases[0].slice(1) +
    conjunction +
    phrases[1]
  );
}
