// Player Avatar: customizable Casino Boss walking the floor.
import { Mover } from './entities.js';
import { findPath, toNodes, walkable } from './pathfinding.js';
import { GameState, GRID } from './state.js';
import { sfx } from './sound.js';
import { perform } from './bossact.js';

export const bossHooks = { say: () => {} }; // set by main.js: a toast

export const BOSS_ARCHETYPES = [
  { id: 'boss', name: 'The Casino Boss', role: 'Managing Partner', blurb: 'Tailored 3-piece charcoal suit, gold Albert watch chain, brass crest badge.' },
  { id: 'crooner', name: 'The Crooner', role: 'Rat Pack Legend', blurb: 'Midnight tux, satin shawl lapels, red pocket square, gold watch, spectator shoes.' },
  { id: 'starlet', name: 'The Starlet', role: 'Hollywood Bombshell', blurb: 'Ruby silk gown, plush white mink fur stole, pearl necklace, stiletto heels.' },
  { id: 'tycoon', name: 'Big Tex', role: 'High-Stakes Tycoon', blurb: 'Western leisure suit, 10-gallon Stetson hat, turquoise bolo tie, gold rodeo buckle.' },
  { id: 'card_sharp', name: 'The Ace', role: 'Master Card Sharp', blurb: 'Pinstripe vest, sleeve garters, tilted fedora with feather, pencil mustache.' },
  { id: 'socialite', name: 'The Contessa', role: 'High Society Aristocrat', blurb: 'Emerald silk gown, towering beehive updo, opera gloves, cat-eye shades.' },
  { id: 'mogul', name: 'The Mogul', role: 'Super Whale', blurb: 'Burgundy crushed-velvet smoking jacket, satin shawl collar, dark shades indoors.' },
  { id: 'tourist', name: 'Lucky Lou', role: 'Floor Regular', blurb: 'Vintage cabana bowling shirt, translucent green poker visor, rangefinder camera.' },
  { id: 'showgirl', name: 'The Showgirl', role: 'Jubilee Star', blurb: 'Towering feather fan headdress, gold crystal bustier, silver heels.' },
  { id: 'magician', name: 'The Illusionist', role: 'The Great Mystico', blurb: 'Silk top hat, satin-lined crimson cape, white bow tie, handlebar mustache.' },
  { id: 'elvis', name: 'The King', role: 'Rockabilly Legend', blurb: 'High-collar bolero jacket, gold aviator shades, gold belt buckle.' },
  { id: 'spy', name: 'The Secret Agent', role: 'Agent 007', blurb: 'Charcoal trenchcoat, dark shades, leather briefcase, stealth demeanor.' },
  { id: 'madam', name: 'Madame Ruby', role: 'Floor Matron', blurb: 'Velvet blazer, satin lapels, Jackie O pillbox hat with brooch, pearl choker.' },
  { id: 'dice_roller', name: 'Hot Hands Johnny', role: 'Craps Legend', blurb: 'Rolled-up dice bowling shirt, lucky green dice pouch on belt, trilby hat.' },
  { id: 'bouncer', name: 'Big Bruno', role: 'The Enforcer', blurb: 'Broad-shouldered double-breasted suit, flat-top haircut, dark shades.' },
  { id: 'waitress', name: 'Stardust Sherry', role: 'Starlite Waitress', blurb: 'Starlite cocktail bustier, pillbox fascinator, round brass cocktail tray.' },
  { id: 'mob_boss', name: 'Don Salvatore', role: 'The Syndicate Kingpin', blurb: 'Pinstripe double-breasted suit, red rose boutonniere, white silk tie, dark fedora, cigar.' },
  { id: 'jazz_sax', name: 'Cool Cat Dizzy', role: 'Vegas Jazz Legend', blurb: 'Maroon velvet blazer, black turtleneck, tilted beret, dark sunglasses, brass saxophone.' },
  { id: 'duster_cowboy', name: 'High Plains Drifter', role: 'Frontier Gambler', blurb: 'Full-length leather duster coat, 10-gallon Stetson, red bandana, cowboy boots.' },
  { id: 'heiress', name: 'Gloria von Ritz', role: 'Monaco Heiress', blurb: 'Pastel pink Chanel tweed suit, wide picture hat, pearl choker, designer handbag, high heels.' },
  { id: 'champagne_hostess', name: 'Colette', role: 'VIP Lounge Hostess', blurb: 'Midnight cocktail gown, gold silk sash, chilled champagne bottle, hair chignon.' },
  { id: 'pit_boxman', name: 'The Floor Eye', role: 'Chief Boxman', blurb: 'Pinstripe vest, emerald croupier visor, black arm garters, rattan dice stick.' },
  { id: 'matador', name: 'El Gallo', role: 'Flamenco High Roller', blurb: 'Traje de luces turquoise jacket, gold bullion epaulettes, black montera hat, crimson sash.' },
  { id: 'adventurer', name: 'Lord Sterling', role: 'World Explorer', blurb: 'Khaki belted safari jacket, cork pith helmet, leather binocular strap, expedition boots.' },
];

export class Boss extends Mover {
  constructor(sprite = 'boss') {
    super(3.5, 12.5); // Spawns near entrance walkway
    Object.assign(this, {
      id: 99999,
      kind: 'boss',
      isBoss: true,
      sprite,
      auraTimer: 0,
      greetCount: 0,
    });
  }

  setSprite(sprite) {
    this.sprite = sprite;
  }

  walkTo(tx, ty, quiet = false) {
    if (!quiet) this.errand = null; // the player sent him somewhere else
    if (!walkable(tx, ty)) return false;
    const path = findPath(this.tx, this.ty, [{ x: tx, y: ty }]);
    if (!path || !path.length) return false;
    this.path = toNodes(path);
    if (!quiet) { this.say('On my way', 'neutral', 1.6); sfx('click'); }
    return true;
  }

  // Walking over to a guest to do something for them (bossact.js); gives up after 40 minutes.
  runErrand() {
    const e = this.errand, g = e.guest;
    if (g.dead || g.state === 'LEAVING' || ++e.ticks > 40) { this.errand = null; this.say('Lost them', 'neutral', 1.6); return; }
    if (Math.hypot(g.x - this.x, g.y - this.y) < 1.7) {
      this.path = [];
      this.faceToward(g.x, g.y);
      this.errand = null;
      perform(g, e.act, bossHooks.say);
      return;
    }
    if (!this.path.length || e.ticks % 3 === 0) {
      const tx = Math.floor(g.x), ty = Math.floor(g.y);
      const near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].find(([dx, dy]) => walkable(tx + dx, ty + dy));
      if (near) this.walkTo(tx + near[0], ty + near[1], true);
    }
  }

  tickSim() {
    if (this.errand) this.runErrand();
    if ((this.auraTimer += 0.5) < 2) return;
    this.auraTimer = 0;

    const g = GameState;
    let greeted = false;
    for (const guest of g.guests) {
      if (guest.dead || guest.exiting || guest.vip) continue; // a high roller's mood is the host's job (the panel)
      const d = Math.hypot(guest.x - this.x, guest.y - this.y);
      if (d < 3.4) {
        guest.happiness = Math.min(100, guest.happiness + 2.5);
        guest.tilt = Math.max(0, guest.tilt - 6);
        guest.calm = 3;
        if (!greeted && Math.random() < 0.28 && !guest.thoughtBubble) {
          const quotes = ['Looking sharp, Boss!', 'Classy casino!', 'Best room in Vegas!', 'Love the atmosphere!'];
          guest.say(quotes[Math.floor(Math.random() * quotes.length)], 'good', 2.5);
          greeted = true;
          this.greetCount++;
        }
      }
    }
  }
}
