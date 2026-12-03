// The championship: three races, one per circuit, and a points table that carries between them.
// It is deliberately small — the race itself owns everything about a single lap — but it is what
// makes the game a season rather than one hot lap, and it is what the results board shows.

export const ROUND_CIRCUITS = ['meridian', 'cinder', 'hollow'];

/** What a finish is worth, by place: the field is six cars, so the last place still scores. */
export const RACE_POINTS = [12, 9, 7, 5, 4, 3];

export function createChampionship() {
  return {
    round: 0,
    /** Points per team index, carried across the rounds. */
    totals: [0, 0, 0, 0, 0, 0],
    /** One entry per race run: the circuit, the classification and the points it paid. */
    history: [],
  };
}

/** Award a finished race's points and remember the round. Returns the points paid, by team index. */
export function awardRound(championship, circuitId, race) {
  const standings = race.standings();
  const paid = [0, 0, 0, 0, 0, 0];
  standings.forEach((row, place) => {
    const points = RACE_POINTS[place] ?? 0;
    paid[row.car.index] = points;
    championship.totals[row.car.index] += points;
  });
  championship.history.push({
    circuitId,
    classification: standings.map((row) => ({ team: row.car.team.name, place: row.place, points: paid[row.car.index] })),
  });
  championship.round = championship.history.length;
  return paid;
}

/** The table as the results board draws it: points first, then the best finish of the season. */
export function championshipTable(championship, teams) {
  const rows = teams.map((team, index) => ({
    team,
    index,
    points: championship.totals[index],
  }));
  rows.sort((a, b) => b.points - a.points || a.index - b.index);
  return rows;
}

export const ROUNDS = ROUND_CIRCUITS.length;
