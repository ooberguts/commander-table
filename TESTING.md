# Commander Table 0.131.0 · Jumpstart fork

[Full 0.131.0 list](docs/JUMPSTART-0.131.md) · [Shared combat](#two-players-in-sidebar-and-grid-at-1366--768-and-1920--1080)

## Computer duel

1. Extract the ZIP and double-click **`index.html`**. Open **Play Jumpstart → Choose a first matchup → Both players**. Choose **Guided lesson** and **Play computer**. Confirm the two packs and help level carried over. To start entirely offline, open **`duel.html`** directly.
2. Tap Green and follow Landfall. Open **View 20 cards**, then play the default matchup. Drag a land into play. Undo it, replay it, reload and press **Resume**. Hover over a spell and check the highlighted lands. Open **i** on another land to see why it can’t be played.
3. Try Sidebar, Grid and Stage. Hide and show your hand. Change the playmat and card back under **☰**. Switch to **Light hints** and **Free play**, then back to **Guided moves**. The board should stay put.
4. Attack when a creature is ready. Open **Damage preview** before resolving damage. Compare the result with the game log. When defending, try dragging a blocker onto an attacker. Finish the duel and choose **Play again**.
5. Watch a blocked attack in which both creatures die. Check that both faces crack and break apart. Undo during the effect. The board should restore immediately with no fragments left. A creature returned to hand or exiled stays intact.
6. Open **☰**, enable **Sound effects** and compare **Quick** and **Off**. Switch to **Full**, enable reduced motion on the device and confirm that the moving effects stay off.
7. Start a solo **Venom + Cloud Wings** duel in Sidebar at 1366 × 768. Find **Midnight Assassin** in the Venom list or on the board. Open **Flying → Reach** and back out twice. Open **Deathtouch** with the keyboard. Reading either rule should leave the card in place. Try Grid at 1920 × 1080. Compare the brief entry and hover effects with **Off**.
8. In a computer duel, resolve damage with a flyer. Check that it flies toward its blocker or the player. With **Stampede**, attack with **Stampeding Rhino** into a 1/1. Watch 1 damage hit the blocker and 3 travel to the player. Try Undo during the effect. Both life totals and all creatures should return immediately.
9. On the manual Jumpstart table, open **Jumpstart guide → Try combat**. Pick Flying, Deathtouch and Trample in turn. Compare all three block choices. The 2/2 and 4/5 should let 4 and 1 Trample damage through respectively. **No block** should deal 6 directly. Close the guide and check that the actual table is untouched.
10. In **Try combat → Double strike**, block with the 1/1. Only the first slash lands. Try the 2/2, then **No block**. Two slashes land in both cases. With no block, you end at 18. In **Lifelink**, block with the 3/3. You stay at 20 and the opponent goes to 22. Check all 11 choices with motion on and compare with reduced motion.
11. In a computer duel, hover over a creature and compare its name, cost, ability badges and power/toughness with the enlarged card. Open a spell’s **i** button and check its short reminder against the full rules. Try Haste on the turn a creature arrives. The fiery trail should follow the attack.
12. Check **Use Scryfall art (online)**. Start or resume a duel and inspect **Midnight Assassin**. Its name, illustration, Creature type, both icons and 1/2 should fit. Press **i** and read the two abilities. In **☰**, turn online art off. The illustrations should return to local scenery and the game state should be unchanged.

Developers can run `node tests/test_duel_engine.cjs --all-pairs` with and without `--guided`. With Playwright available, `node tests/test_duel_browser.cjs` checks a complete offline game and rejects network requests. `node tests/test_jumpstart_abilities_browser.cjs` checks badge input, granted abilities and motion controls. `node tests/test_jumpstart_combat_browser.cjs` exercises all 11 effects, interruption and alternate layouts. `node tests/test_jumpstart_guide_browser.cjs` checks 33 practice decisions. `node tests/test_jumpstart_effects_browser.cjs` covers both tables, motion settings and cleanup.

For the full tabletop, double-click **`index.html`**. Stay online for card data, art and multiplayer.

## Solo in Sidebar at 1366 × 768

1. Open **Play Jumpstart**. Hover over **Blue**, then **Control**. Pin **Green**, open **Landfall** and choose **Browse Landfall packs**. Check that four Foundations lists appear.
2. Choose **Choose a first matchup → Both players**. Check for 40 cards and 16 lands. With **Guided lesson** selected, press **Practice solo**.
3. Follow the cyan highlights. Double-click the indicated lands, tap the highlighted sources, cast the creature and pass. When asked to aim, hover over the attacker, press **W** and click the stand-in. Adjust its life by the amount shown.
4. Right-click your card and select **Explain this card**. Open a definition, then follow a linked word. Escape should go back one definition. Open **Jumpstart guide → Try combat → Trample** and block with a 2/2. The example should show 16 life. Your table should be unchanged.
5. Change **Help** to **Light hints**. On your next turn try two lands, then **Undo**. Check that the reminder updates. Choose **Free play** and check that hints disappear. Starting **Guided lesson** again should ask for confirmation.

## Two players in Sidebar and Grid at 1366 × 768 and 1920 × 1080

1. Open separate browsers. Each player chooses **Play Jumpstart → Choose a first matchup → Both players**. One clicks **Host a game**. The other enters the five-character room code and clicks **Join**.
2. Pick different player colors, keep both hands and start. Check for 20 life each. In **Light hints** the reminder should only appear for the active player. Switch one table to Grid and pass the turn.
3. Use the same build in both browsers. Try code `learn_duelists+learn_venom` against `learn_stampede+learn_wings`. Choose **i** on a public creature on each screen. Read its keywords and check the stats against the card. Close it with Escape.
4. On the active turn use **Choose attackers**. Pick ready creatures and choose **Attack with…**. On the other screen pick an attacker and its blockers. Try a ground blocker on a flyer, then use Reach or leave it unblocked. Press **Confirm blocks** or **No blocks**.
5. Check the projected life totals in both browsers. Try **Change blocks** and confirm again. Choose **Show combat** on the attacking side. Look for the same numbered steps on both screens. With an unblocked Fencing Ace, check for two hits of 1 each.
6. Each player selects **Apply mine**. Check life, taps, Vigilance and deaths. Try Undo on one screen. In the next fight, try **Skip animation** on only one screen and **Handle manually**. Repeat in Stage.
7. Try the other two recommended decks and switch sides for a second game. Report the deck names, who went first, any mulligans and which cards mattered.

Developer checks include `node tests/test_jumpstart_reading_browser.cjs` for both face layouts and image fallbacks. Run `CT_JUMP_RELAY=1 node tests/test_jumpstart_multiplayer_browser.cjs` to create a temporary two-guest game on the real relay.

## Earlier checks for 0.129.0

1. Open a saved deck with a commander and choose Deck Builder. The commander should have a gold outline, a gold COMMANDER ribbon and a gold name, and sit first in the list. Try the Sort box: it should stay first.
2. Click or right-click the commander. The menu should show "Remove as commander (keep in deck)" and not "Set as commander". Choose it. The ribbon should go away and the card should now be in the deck as a normal card.
3. Click or right-click that card (or any legendary creature) and choose "Set as commander". The ribbon returns.
4. Right-click an ordinary card: the menu should show "Set as commander" and not "Remove as commander".
5. Start a game with the deck. Your commander should still be in the Command zone as before.

Earlier test items for 0.128.0 still apply:

1. Keep your hand and start the game. Open Reminders from the top bar. Move the panel by its title and collapse it. The button should stay in the bar.
2. Play two cards. Point at one, press W, then click the other card or an opponent's name. Check the line follows when you move a card, tap it, or switch layouts. Clear all should leave the Library accessible.
3. In Stage, pass a few turns. The newest turn should open and the previous one fold. Reopen an earlier turn and hover a card name for a preview. It should stay open while you change life.
4. Click minus ten times quickly, then plus ten times. Check that life returns to the starting total for everyone.
5. Try a three-player game full screen on a 14-inch laptop. In Grid and Sidebar, have both opponents play a creature and lands. Compare the bottom edges of their zones. Play an artifact into the narrow empty area and watch it expand.
6. Click Hide hand in each layout. The cards should slide down, leaving a thin strip at the bottom. Point at the strip: the hand rises, a bit larger. Move away: it drops. Reload the page: it should stay lowered. Show hand puts it back for good.
6a. With the hand hidden, the battlefield should be taller than with it shown, and the raised hand should be large and may cover the bottom of the zones.
6b. In Stage, drag the thin grip on the left edge of the game log column to the right: the log gets narrower and the boards beside it grow. Double-click the grip to reset.
6c. In Learn to play, reach the "Aim an arrow" step: a cyan arrow should be drawn from your creature toward the opponent. No card should slide across.
7. Compare Sidebar, Grid and Stage, especially the first creature and Library. Click an opponent to enlarge their board and return to yours.
8. Narrow the window. Scroll the toolbar sideways and check the menu stays at the right edge. Try both the new and Legacy looks.

- Scry, Surveil and Cascade: point at a card picture in the window. The enlarged card should appear and go away when you close the window. Hold V over a picture to magnify it.
- Put a creature with a +1/+1 counter on the battlefield and point at it: a gold "Current P/T" badge (for example 3/3) sits right under the enlarged card.

6d. **Opponent piles (Sidebar and Grid, two players).** Point at the top card of another player's Graveyard or Exile in their small board: it should show enlarged. Click it: that pile's list opens, and your view does not jump to their board.

6e. **Attached cards.** Put a creature on the battlefield and attach two or three Equipment to it. Point at each strip below it, one after another: the strip should get a bright dashed yellow outline (around the whole card) and show enlarged, and the others should stay where they are. Press and hold one: it comes to the front.
