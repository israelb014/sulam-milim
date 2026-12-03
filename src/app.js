// Shared runtime context between screens.
export const ctx = {
  room: null,      // active Room (multiplayer)
  game: null,      // active Game
  playSpec: null,  // what /play is playing (set by the screen that navigates there)
};
