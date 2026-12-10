// Fuelin trend answers for the Trends tests, shaped like the real ones Claire's phone saw on 10 Dec 2026.
export const NUTRITION = {
  score: { coverageLabel: 'based on 2 of 7 logged days' },
  macros: {
    protein: { avgLogged: 95, avgTarget: 135 },
    fat: { avgLogged: 25, avgTarget: 53 },
    carb: { avgLogged: 93, avgTarget: 153 },
    calories: {
      avgLogged: 988,
      avgTarget: 1633,
      series: [
        { date: '2026-12-08', label: 'Tue 8', logged: 1300, target: 1600 },
        { date: '2026-12-09', label: 'Wed 9', logged: 1100, target: 1650 },
        { date: '2026-12-10', label: 'Thu 10', logged: null, target: 1620 },
      ],
    },
  },
};

export const NO_WEIGH_INS = {
  note: 'No weigh-ins logged between Nov 6 and Dec 10. Last weigh-in: 68 kg on May 9.',
  unit: 'kg', periodStats: { change: null }, latestWeighIn: { date: '2026-05-09', weight: 68 }, goal: 64, series: [],
};

export const WEIGH_INS = {
  unit: 'kg', periodStats: { change: -0.6 }, latestWeighIn: { date: '2026-12-09', weight: 67.4 }, goal: 64,
  series: [{ date: '2026-12-05', weight: 68 }, { date: '2026-12-09', weight: 67.4 }],
};

export const NO_WELLBEING = {
  score: { current: null, coverageLabel: 'logged 0 of 7 days', series: [{ date: '2026-12-09', label: 'Wed 9', value: null }] },
};

export const WELLBEING = {
  score: {
    current: 72, coverageLabel: 'logged 2 of 7 days',
    series: [{ date: '2026-12-08', label: 'Tue 8', value: 70 }, { date: '2026-12-09', label: 'Wed 9', value: 74 }],
  },
};
