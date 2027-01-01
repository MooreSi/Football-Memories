/** What a name is kept under: a shirt lasts, but the app's own number for an unread shirt is that run's alone.
 *  On its own so that the server's counting bundle can use it without React (spec 2580). */
export const nameKey = (player: string, run: string): string => player.startsWith("x") ? `${player}@${run}` : player;
