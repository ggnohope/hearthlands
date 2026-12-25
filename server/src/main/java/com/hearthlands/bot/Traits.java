package com.hearthlands.bot;

/**
 * The numbers behind a level. Values are in victory points: what a settlement gives is 1 plus what
 * its production is worth.
 */
record Traits(
        /* What one pip of production is worth early in the game. */
        double pip,
        /* What waiting one more round for a plan costs. */
        double round,
        /* What a card bought from the development deck is worth. */
        double devCard,
        /* How far values are misjudged, 0 for never. */
        double noise,
        /* How often a turn is ended early, with things left to do. */
        double careless,
        /* How often a turn may include an offer to the others. */
        double talkative,
        /* What a trade with another player must be worth before it is taken. */
        double margin) {

    static final Traits NORMAL = new Traits(0.13, 0.25, 0.85, 0, 0, 0.5, 0.08);
    static final Traits EASY = new Traits(0.07, 0.15, 0.8, 0.8, 0.3, 0, 0);

    static Traits of(Level level) { return level == Level.EASY ? EASY : NORMAL; }

    boolean simple() { return noise > 0; }
}
