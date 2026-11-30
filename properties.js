// The casinos in the chain. Each one is baked whole in Blender (tools/art/room.py PROPERTIES must match):
// its grid size, rooms (opened in order), doorways, blocked areas (stage, pool, DJ riser) and front doors.
// Room flags: highLimit (whales favor its games), comfort (amenities leave guests happier), holds (the most
// guests its own furniture can add to the building's cap: its visitors are a long walk from the tables).
// minimums: the bet a game opens at in this casino, where the catalog's would be small change to the crowd.
// crowd: how big a crowd the building draws and holds, against the first casino's (80 guests at once). It
// scales arrivals, the guest cap and how much litter the floor carries before anyone minds.

const MINIMUMS = { craps_table: 150, big_wheel: 50 }; // against $60 and $25 downtown

export const PROPERTIES = {
  empire: {
    name: 'Casino Empire', short: 'Empire', grid: 24, sheet: 'room', cost: 0,
    blurb: 'Where it started: a downtown joint on the Strip',
    rooms: [
      { id: 'main', name: 'Main Floor', x: 0, y: 12, w: 24, h: 12 },
      { id: 'gold', name: 'Gold Room', x: 12, y: 0, w: 12, h: 12, cost: 50000, highLimit: true, blurb: 'High-limit room: whales and high rollers favor its games' },
      { id: 'lounge', name: 'Velvet Lounge', x: 0, y: 6, w: 12, h: 6, cost: 100000, comfort: true, blurb: 'Drinks and sofas here leave guests happier' },
      { id: 'showroom', name: 'Showroom', x: 0, y: 0, w: 12, h: 6, cost: 150000, blurb: 'A stage for the late show: more guests from 8 PM to 11 PM' },
    ],
    stage: { x: 2, y: 0, w: 8, h: 2 },
    blocks: [{ x: 2, y: 0, w: 8, h: 2, label: 'That is the stage' }],
    doors: [[17, 11, 17, 12], [18, 11, 18, 12], [5, 11, 5, 12], [6, 11, 6, 12], // main floor to Gold Room and Lounge
      [11, 8, 12, 8], [11, 9, 12, 9], [5, 5, 5, 6], [6, 5, 6, 6]], // Gold Room to Lounge, Lounge to Showroom
    entrance: { x: 12, y: 23 },
  },
  oasis: {
    name: 'The Oasis', short: 'Oasis', grid: 32, sheet: 'room_oasis', cost: 750000, crowd: 1.5,
    blurb: 'A desert resort for 120 guests, 160 with its sportsbook and pool deck furnished, and a high-limit salon',
    unlock: { goal: 'win', text: 'Win the game first' },
    rooms: [
      { id: 'main', name: 'Casino Floor', x: 0, y: 16, w: 32, h: 16 },
      { id: 'sportsbook', name: 'Sportsbook', x: 0, y: 0, w: 12, h: 16, cost: 150000, holds: 10, blurb: 'A race every hour. Ticket windows make room for 10 more guests' },
      { id: 'salon', name: 'High-Limit Salon', x: 12, y: 0, w: 8, h: 16, cost: 300000, highLimit: true, blurb: 'Whales favor its games' },
      { id: 'pool', name: 'Pool Deck', x: 20, y: 0, w: 12, h: 16, cost: 500000, comfort: true, holds: 30, blurb: 'A day in the sun. Chairs and cabanas make room for 30 more guests' },
    ],
    stage: null, minimums: MINIMUMS,
    blocks: [{ x: 23, y: 3, w: 6, h: 6, label: 'That is the pool' }],
    doors: [[5, 15, 5, 16], [6, 15, 6, 16], [15, 15, 15, 16], [16, 15, 16, 16], [25, 15, 25, 16], [26, 15, 26, 16],
      [11, 7, 12, 7], [11, 8, 12, 8], [19, 7, 20, 7], [19, 8, 20, 8]],
    entrance: { x: 16, y: 31 },
  },
  meridian: {
    name: 'The Grand Meridian', short: 'Meridian', grid: 40, sheet: 'room_meridian', cost: 4000000, crowd: 2,
    blurb: 'A resort tower with room for 160 guests: hotel lobby, nightclub and a penthouse salon',
    unlock: { busy: 24, worth: 8000000, owns: 'oasis', text: 'Own The Oasis and log 24 busy hours at 4.0 stars there, with an $8,000,000 net worth' },
    rooms: [
      { id: 'main', name: 'Casino Floor', x: 0, y: 20, w: 40, h: 20 },
      { id: 'lobby', name: 'Hotel Lobby', x: 0, y: 0, w: 14, h: 20, cost: 400000, comfort: true, blurb: 'A front desk turns guests into hotel guests' },
      { id: 'club', name: 'Nightclub', x: 14, y: 0, w: 14, h: 20, cost: 800000, blurb: 'A DJ, a dance floor and bottle service after 10 PM' },
      { id: 'penthouse', name: 'Penthouse Salon', x: 28, y: 0, w: 12, h: 20, cost: 1500000, highLimit: true, blurb: '$5,000 baccarat for the biggest whales' },
    ],
    stage: null, minimums: MINIMUMS,
    blocks: [{ x: 18, y: 0, w: 6, h: 2, label: 'That is the DJ riser' }],
    doors: [[6, 19, 6, 20], [7, 19, 7, 20], [20, 19, 20, 20], [21, 19, 21, 20], [33, 19, 33, 20], [34, 19, 34, 20],
      [13, 9, 14, 9], [13, 10, 14, 10], [27, 9, 28, 9], [27, 10, 28, 10]],
    entrance: { x: 20, y: 39 },
  },
};
export const PROPERTY_ORDER = ['empire', 'oasis', 'meridian'];
