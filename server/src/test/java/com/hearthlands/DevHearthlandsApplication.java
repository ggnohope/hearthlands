package com.hearthlands;

import com.hearthlands.game.Bag;
import com.hearthlands.game.Game;
import com.hearthlands.game.Player;
import com.hearthlands.lobby.Lobby;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.scheduling.annotation.Scheduled;

import java.lang.reflect.Field;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

/**
 * Local dev server that keeps every player's hand stocked (and hands out progress cards), so UI flows
 * can be tried quickly. Run with ./mvnw spring-boot:test-run and pair it with npm run dev in client/.
 */
public class DevHearthlandsApplication {
    public static void main(String[] args) {
        String[] withDefaults = Arrays.copyOf(args, args.length + 1);
        withDefaults[args.length] = "--hearthlands.data-dir=none";
        SpringApplication.from(HearthlandsApplication::main).with(StockHands.class).run(withDefaults);
    }

    @TestConfiguration(proxyBeanMethods = false)
    static class StockHands {
        private final Lobby lobby;

        StockHands(Lobby lobby) {
            this.lobby = lobby;
        }

        @Scheduled(fixedDelay = 700)
        @SuppressWarnings("unchecked")
        void stock() throws ReflectiveOperationException {
            Field roomsF = Lobby.class.getDeclaredField("rooms");
            roomsF.setAccessible(true);
            for (Object room : ((Map<String, Object>) roomsF.get(lobby)).values()) {
                Field gameF = room.getClass().getDeclaredField("game");
                gameF.setAccessible(true);
                synchronized (room) {
                    Game g = (Game) gameF.get(room);
                    if (g == null || g.phase.equals("setup")) continue;
                    for (Player p : g.players) {
                        for (int r = 0; r < (g.ck ? Bag.SIZE : Bag.RESOURCES); r++) if (p.hand.get(r) < 5) p.hand.add(r, 5 - p.hand.get(r));
                        if (g.ck && p.progress.size() < 3) {
                            for (String c : List.of("inventor", "spy", "commercialHarbor", "deserter", "smith", "merchant", "warlord", "diplomat")) {
                                if (p.progress.size() >= 4) break;
                                if (!p.progress.contains(c)) p.progress.add(c);
                            }
                        }
                        if (g.s.fishermen && p.fish.size() < 3) p.fish.add(3);
                    }
                }
            }
        }
    }
}
