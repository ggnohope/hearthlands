package com.hearthlands.lobby;

import com.hearthlands.game.GameView;
import com.hearthlands.tutorial.Lesson;
import com.hearthlands.tutorial.TutorialSession;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.*;

/**
 * A private table for one learner and a few bots, running one lesson. Never stored: it disappears
 * when the learner leaves or disconnects.
 */
final class TutorialRoom implements Table {
    private static final Logger log = LoggerFactory.getLogger(TutorialRoom.class);
    private static final List<String> COLORS = List.of("red", "blue", "orange", "green", "purple", "brown");
    private static final List<String> BOTS = List.of("Bramble", "Juniper", "Tumble", "Mossy", "Pip");

    private final Lesson lesson;
    private final String name;
    /** The look the learner picked for this lesson; fixed for the whole lesson. */
    private final String theme;
    private TutorialSession session;
    private Connection conn;

    TutorialRoom(Connection conn, Lesson lesson, String name, String theme) {
        this.conn = conn;
        this.theme = theme;
        this.lesson = lesson;
        this.name = name == null || name.isBlank() ? "Bạn" : name.strip().substring(0, Math.min(18, name.strip().length()));
        this.session = new TutorialSession(lesson);
    }

    synchronized void start() { send(); }

    @Override
    public synchronized void handle(Connection c, Map<String, Object> msg) {
        if (c != conn) return;
        try {
            dispatch(msg);
        } catch (RuntimeException e) {
            // A lesson should never break, but if one does, keep the connection and say so.
            log.warn("Tutorial {} failed: {}", lesson.id, e.toString());
            error("tut_broken");
            send();
        }
    }

    private void dispatch(Map<String, Object> msg) {
        String err;
        switch (String.valueOf(msg.get("t"))) {
            case "act" -> {
                if (!(msg.get("a") instanceof Map<?, ?> a)) { error("bad_param"); return; }
                @SuppressWarnings("unchecked") Map<String, Object> action = (Map<String, Object>) a;
                err = session.act(action);
            }
            case "tut" -> {
                String op = String.valueOf(msg.get("op"));
                err = switch (op) {
                    case "next" -> session.next();
                    case "answer" -> msg.get("index") instanceof Number n ? session.answer(n.intValue()) : "bad_param";
                    case "demo" -> session.demo();
                    case "restart" -> { session = new TutorialSession(lesson); yield null; }
                    default -> "bad_param";
                };
            }
            default -> { return; }
        }
        if (err != null) error(err);
        send();
    }

    @Override
    public synchronized void leave(Connection c) { if (c == conn) conn = null; }

    @Override
    public synchronized void disconnect(Connection c) { if (c == conn) conn = null; }

    private void error(String code) {
        if (conn != null) conn.send(Json.write(Map.of("t", "error", "code", code)));
    }

    private void send() {
        if (conn == null) return;
        int n = session.game.n;
        List<Object> seats = new ArrayList<>();
        for (int i = 0; i < n; i++)
            seats.add(Map.of("name", i == 0 ? name : BOTS.get((i - 1) % BOTS.size()), "color", COLORS.get(i), "online", true));
        Map<String, Object> room = new LinkedHashMap<>();
        room.put("code", "");
        room.put("host", 0);
        room.put("seats", seats);
        Map<String, Object> settings = new LinkedHashMap<>(lesson.settingsJson());
        settings.put("theme", theme);
        room.put("settings", settings);
        room.put("started", true);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("t", "state");
        m.put("you", 0);
        m.put("room", room);
        m.put("chat", List.of());
        m.put("game", GameView.view(session.game, 0));
        m.put("tutorial", session.state());
        conn.send(Json.write(m));
    }
}
