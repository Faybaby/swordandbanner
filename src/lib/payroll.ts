// Kept in sync across the static example, number inputs and interactive calculator.
export const mapExample = { current_silver: 524, troop_count: 15, daily_pay: 16 };

export const fieldRules = {
  tier_count: { min: 0, step: 1, integer: true, blank: 0 },
  pay_level_mult: { min: 0.1, max: 3, step: 0.05, integer: false, blank: 1 },
  wage_buff_percent: { min: 0, max: 50, step: 1, integer: true, blank: 0 },
  daily_pay: { min: 0, step: 0.01, integer: false, blank: 0 },
  troop_count: { min: 0, step: 1, integer: true, blank: 0 },
  current_silver: { min: 0, step: 1, integer: true, blank: 0 },
  reserve_days: { min: 1, step: 1, integer: true, blank: "preset" },
  planned_one_time_costs: { min: 0, step: 1, integer: true, blank: 0 },
  food_units: { min: 0, step: 1, integer: true, blank: 0 },
};
