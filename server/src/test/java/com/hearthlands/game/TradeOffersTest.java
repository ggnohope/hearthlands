package com.hearthlands.game;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import static com.hearthlands.game.Bag.BRICK;
import static com.hearthlands.game.Bag.GRAIN;
import static com.hearthlands.game.Bag.ORE;
import static com.hearthlands.game.Bag.WOOL;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

/** A completed trade settles its whole negotiation: the offer it answered and the other answers to it. */
class TradeOffersTest {
    private static final int A = 0, B = 1, C = 2;
    private Game g;

    @BeforeEach
    void setUp() {
        g = new Game(new Settings(), 3, 7L);
        Stage st = new Stage(g, 7L);
        st.autoSetup();
        st.turn(A, "main");
        st.hand(A, BRICK, 3, WOOL, 3);
        st.hand(B, ORE, 3, GRAIN, 3);
        st.hand(C, ORE, 3, GRAIN, 3);
    }

    private int offer(int seat, Bag give, Bag get, Integer to, Integer replyTo) {
        Map<String, Object> a = new LinkedHashMap<>();
        a.put("type", "offer");
        a.put("give", give.toJson());
        a.put("get", get.toJson());
        if (to != null) a.put("to", to);
        if (replyTo != null) a.put("replyTo", replyTo);
        g.act(seat, a);
        return g.offers.get(g.offers.size() - 1).id;
    }

    private void respond(int seat, int id, boolean accept) {
        g.act(seat, Map.of("type", "respond", "id", id, "accept", accept));
    }

    private List<Integer> openIds() {
        return g.offers.stream().map(o -> o.id).toList();
    }

    @Test
    void acceptingACounterClosesTheOfferItAnswered() {
        int open = offer(A, Bag.of(BRICK, 1), Bag.of(ORE, 1), null, null);
        int counter = offer(B, Bag.of(ORE, 1), Bag.of(BRICK, 2), null, open);

        respond(A, counter, true);

        assertEquals(List.of(), openIds());
        assertEquals(1, g.players[A].hand.get(BRICK));
        assertEquals(1, g.players[A].hand.get(ORE));
    }

    @Test
    void acceptingACounterClosesTheOtherCountersToTheSameOffer() {
        int open = offer(A, Bag.of(BRICK, 1), Bag.of(ORE, 1), null, null);
        int fromB = offer(B, Bag.of(ORE, 1), Bag.of(BRICK, 2), null, open);
        offer(C, Bag.of(GRAIN, 1), Bag.of(BRICK, 1), null, open);

        respond(A, fromB, true);

        assertEquals(List.of(), openIds());
    }

    @Test
    void confirmingAnOpenOfferClosesItsCounters() {
        int open = offer(A, Bag.of(BRICK, 1), Bag.of(ORE, 1), null, null);
        respond(B, open, true);
        offer(C, Bag.of(GRAIN, 1), Bag.of(BRICK, 2), null, open);

        g.act(A, Map.of("type", "confirm", "id", open, "with", B));

        assertEquals(List.of(), openIds());
    }

    @Test
    void aCounterToACounterSettlesTheWholeChain() {
        int open = offer(A, Bag.of(BRICK, 1), Bag.of(ORE, 1), null, null);
        int fromB = offer(B, Bag.of(ORE, 1), Bag.of(BRICK, 3), null, open);
        int back = offer(A, Bag.of(BRICK, 2), Bag.of(ORE, 1), B, fromB);

        respond(B, back, true);

        assertEquals(List.of(), openIds());
    }

    @Test
    void anOfferEveryoneDeclinedCloses() {
        int open = offer(A, Bag.of(BRICK, 1), Bag.of(ORE, 1), null, null);

        respond(B, open, false);
        assertEquals(List.of(open), openIds(), "C may still answer");
        respond(C, open, false);

        assertEquals(List.of(), openIds());
        assertEquals("offerDeclined", g.log.get(g.log.size() - 1).get("k"));
    }

    @Test
    void aDeclinedOfferToOnePlayerCloses() {
        int toB = offer(A, Bag.of(BRICK, 1), Bag.of(ORE, 1), B, null);
        respond(B, toB, false);
        assertEquals(List.of(), openIds());

        int open = offer(A, Bag.of(WOOL, 1), Bag.of(GRAIN, 1), null, null);
        int fromC = offer(C, Bag.of(GRAIN, 1), Bag.of(WOOL, 2), null, open);
        respond(A, fromC, false);

        assertEquals(List.of(open), openIds());
        assertEquals(C, g.log.get(g.log.size() - 1).get("player"));
        assertEquals(A, g.log.get(g.log.size() - 1).get("to"));
    }

    @Test
    void offTurnPlayersCannotOpenATrade() {
        GameException e = assertThrows(GameException.class, () -> offer(B, Bag.of(ORE, 1), Bag.of(BRICK, 1), null, null));
        assertEquals("not_your_turn", e.getMessage());
        assertEquals(List.of(), openIds());
    }

    @Test
    void offTurnPlayersCanOnlyCounterAnOfferMeantForThem() {
        int toC = offer(A, Bag.of(BRICK, 1), Bag.of(ORE, 1), C, null);

        GameException e = assertThrows(GameException.class, () -> offer(B, Bag.of(ORE, 1), Bag.of(BRICK, 1), null, toC));
        assertEquals("not_your_turn", e.getMessage());

        offer(C, Bag.of(ORE, 1), Bag.of(BRICK, 2), null, toC);
        assertEquals(2, openIds().size());
    }

    @Test
    void anOfferSomeoneAcceptedStaysOpenAfterTheOthersDecline() {
        int open = offer(A, Bag.of(BRICK, 1), Bag.of(ORE, 1), null, null);

        respond(B, open, true);
        respond(C, open, false);

        assertEquals(List.of(open), openIds());
    }

    @Test
    void unrelatedOffersStayOpen() {
        int open = offer(A, Bag.of(BRICK, 1), Bag.of(ORE, 1), null, null);
        int toC = offer(A, Bag.of(WOOL, 1), Bag.of(GRAIN, 1), C, null);
        int counter = offer(B, Bag.of(ORE, 1), Bag.of(BRICK, 2), null, open);

        respond(A, counter, true);

        assertEquals(List.of(toC), openIds());
    }
}
